import os
import sys
import json
import math
import random
import bpy
from mathutils import Vector

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

from blender_utils import (
    OUTPUT_DIR,
    RENDER_DIR,
    add_box,
    add_cylinder,
    aim_camera,
    configure_cycles,
    get_or_create_collection,
    load_model_prototype,
    make_camera,
    make_pbr_material,
    make_solid_mat,
    place_model_instance,
    render_to,
    reset_scene,
    setup_hdri_world,
)

CEIL = 2.95
WALL_T = 0.14


def cut_intervals(a, b, openings):
    segs = []
    cur = a
    ops = [
        o for o in openings
        if o["kind"] in ("open", "door", "main", "slide")
    ]
    ops.sort(key=lambda o: o["from"])
    for o in ops:
        f = max(a, o["from"])
        t = min(b, o["to"])
        if t - f < 0.06:
            continue
        if f > cur:
            segs.append((cur, f))
        cur = t
    if cur < b:
        segs.append((cur, b))
    return segs


def map_pt(ox, oz, layout_w, layout_d, lx, lz, mirror_x=False):
    # Convert Three.js (x right, z down/south) -> Blender (X right, Y north/up)
    rx = lx - layout_w / 2.0
    rz = lz - layout_d / 2.0
    if mirror_x:
        rx = -rx
    return ox + rx, oz - rz  # flip Z -> +Y north so floor plan reads upright!


def build_apartment(
    flat_id,
    layout,
    ox,
    oy,
    base_z,
    mirror_x,
    mats,
    protos,
    col,
    include_ceiling=False,
):
    w = layout["w"]
    d = layout["d"]
    rooms = layout["rooms"]
    openings = layout["openings"]
    zones = layout["zones"]
    sx_sign = -1.0 if mirror_x else 1.0

    def wx(lx):
        rx = (lx - w / 2.0) * sx_sign
        return ox + rx

    def wy(lz):
        rz = lz - d / 2.0
        return oy - rz

    # 1. Room floors
    for r in rooms:
        cx = wx(r["x"] + r["w"] / 2.0)
        cy = wy(r["z"] + r["d"] / 2.0)
        rw, rd = r["w"], r["d"]
        kind = r["kind"]
        if kind in ("kitchen", "utility"):
            m = mats["tile"]
        elif kind in ("bath", "powder"):
            m = mats["bath_tile"]
        elif kind == "balcony":
            m = mats["deck"]
        elif kind == "landscape":
            m = mats["grass"]
        elif kind == "odu":
            m = mats["concrete"]
        else:
            m = mats["marble"]
        add_box(f"{flat_id}_Flr_{r['id']}", (cx, cy, base_z - 0.05), (rw, rd, 0.1), m, col)

        # Ceiling slab (hidden for cutaway renders, shown for 180° room panoramas!)
        if include_ceiling and kind not in ("balcony", "landscape", "odu"):
            add_box(f"{flat_id}_Ceil_{r['id']}", (cx, cy, base_z + CEIL + 0.05), (rw, rd, 0.1), mats["wall_paint"], col)
            # Warm recessed ceiling downlight disk
            add_cylinder(f"{flat_id}_DownL_{r['id']}", (cx, cy, base_z + CEIL - 0.01), 0.12, 0.02, mats["lamp_glow"], 16, col)

    # 2. Architectural walls with opening gaps
    for r in rooms:
        if r["kind"] in ("balcony", "landscape", "odu"):
            continue
        edges = [
            ("x", r["z"], r["x"], r["x"] + r["w"], 1.0),
            ("x", r["z"] + r["d"], r["x"], r["x"] + r["w"], -1.0),
            ("z", r["x"], r["z"], r["z"] + r["d"], 1.0),
            ("z", r["x"] + r["w"], r["z"], r["z"] + r["d"], -1.0),
        ]
        for ei, (axis, line, a, b, dir_s) in enumerate(edges):
            ops = [o for o in openings if o["axis"] == axis and abs(o["pos"] - line) < 0.04]
            for si, (s0, s1) in enumerate(cut_intervals(a, b, ops)):
                ln = s1 - s0
                if ln < 0.05:
                    continue
                mid = (s0 + s1) / 2.0
                off = line + dir_s * (WALL_T / 2.0)
                if axis == "x":
                    cx, cy = wx(mid), wy(off)
                    sx, sy = ln, WALL_T
                else:
                    cx, cy = wx(off), wy(mid)
                    sx, sy = WALL_T, ln
                add_box(f"{flat_id}_W_{r['id']}_{ei}_{si}", (cx, cy, base_z + CEIL / 2.0), (sx, sy, CEIL), mats["wall_paint"], col, bevel=0.01)

    # 3. Glazed sliding doors & window frames + Balcony glass railings
    for oi, o in enumerate(openings):
        if o["kind"] in ("window", "slide"):
            mid = (o["from"] + o["to"]) / 2.0
            ln = o["to"] - o["from"]
            if o["axis"] == "x":
                cx, cy = wx(mid), wy(o["pos"])
                sx, sy = ln, 0.04
            else:
                cx, cy = wx(o["pos"]), wy(mid)
                sx, sy = 0.04, ln
            zh = CEIL * 0.78 if o["kind"] == "slide" else CEIL * 0.56
            cz = base_z + (zh / 2.0 if o["kind"] == "slide" else 0.9 + zh / 2.0)
            add_box(f"{flat_id}_Glz_{oi}", (cx, cy, cz), (sx, sy, zh), mats["glass"], col)

    for r in rooms:
        if r["kind"] != "balcony":
            continue
        cx, cy = wx(r["x"] + r["w"] / 2.0), wy(r["z"] + r["d"] / 2.0)
        sides = r.get("railSides", [])
        if "n" in sides:
            add_box(f"{flat_id}_RailN_{r['id']}", (cx, wy(r["z"] + 0.05), base_z + 0.55), (r["w"], 0.05, 1.05), mats["glass"], col)
            add_box(f"{flat_id}_CapN_{r['id']}", (cx, wy(r["z"] + 0.05), base_z + 1.09), (r["w"], 0.07, 0.05), mats["dark_metal"], col)
        if "s" in sides:
            add_box(f"{flat_id}_RailS_{r['id']}", (cx, wy(r["z"] + r["d"] - 0.05), base_z + 0.55), (r["w"], 0.05, 1.05), mats["glass"], col)
            add_box(f"{flat_id}_CapS_{r['id']}", (cx, wy(r["z"] + r["d"] - 0.05), base_z + 1.09), (r["w"], 0.07, 0.05), mats["dark_metal"], col)
        if "w" in sides:
            add_box(f"{flat_id}_RailW_{r['id']}", (wx(r["x"] + 0.05), cy, base_z + 0.55), (0.05, r["d"], 1.05), mats["glass"], col)
            add_box(f"{flat_id}_CapW_{r['id']}", (wx(r["x"] + 0.05), cy, base_z + 1.09), (0.07, r["d"], 0.05), mats["dark_metal"], col)
        if "e" in sides:
            add_box(f"{flat_id}_RailE_{r['id']}", (wx(r["x"] + r["w"] - 0.05), cy, base_z + 0.55), (0.05, r["d"], 1.05), mats["glass"], col)
            add_box(f"{flat_id}_CapE_{r['id']}", (wx(r["x"] + r["w"] - 0.05), cy, base_z + 1.09), (0.07, r["d"], 0.05), mats["dark_metal"], col)

    # 4. Rich real 4K Poly Haven furniture + sleek architectural beds/kitchens/wardrobes
    side_to_deg = {"n": 0.0, "s": 180.0, "e": -90.0, "w": 90.0}
    for zi, z in enumerate(zones):
        kind = z["set"]
        cx = wx(z["x"] + z["w"] / 2.0)
        cy = wy(z["z"] + z["d"] / 2.0)
        zw, zd = z["w"], z["d"]
        rot = side_to_deg.get(z.get("side", "n"), 0.0)
        if mirror_x and z.get("side") in ("e", "w"):
            rot = -rot

        if kind == "living":
            # Plush rug
            add_box(f"{flat_id}_Rug_{zi}", (cx, cy, base_z + 0.015), (zw * 0.88, zd * 0.82, 0.025), mats["rug"], col)
            # Real Poly Haven sofa + coffee table + lounge chair + potted plant!
            place_model_instance(protos["sofa"], (cx - 0.35 * sx_sign, cy + 0.35, base_z), target_height=0.84, rot_z_deg=rot, collection=col, name_prefix=f"{flat_id}_Sofa_{zi}")
            place_model_instance(protos["coffee"], (cx, cy - 0.35, base_z), target_height=0.42, rot_z_deg=rot, collection=col, name_prefix=f"{flat_id}_CT_{zi}")
            place_model_instance(protos["chair"], (cx + 0.85 * sx_sign, cy - 0.55, base_z), target_height=0.82, rot_z_deg=rot + 135, collection=col, name_prefix=f"{flat_id}_LC_{zi}")
            place_model_instance(protos["plant"], (cx - 1.15 * sx_sign, cy + 1.35, base_z), target_height=1.15, rot_z_deg=zi * 47, collection=col, name_prefix=f"{flat_id}_Pl_{zi}")
            place_model_instance(protos["vase"], (cx, cy - 0.35, base_z + 0.42), target_height=0.28, rot_z_deg=0, collection=col, name_prefix=f"{flat_id}_Vase_{zi}")

        elif kind == "dining":
            place_model_instance(protos["dining_table"], (cx, cy, base_z), target_height=0.76, rot_z_deg=0.0, collection=col, name_prefix=f"{flat_id}_DT_{zi}")
            # 6 real Poly Haven dining chairs around the table
            for dy in (-0.52, 0.0, 0.52):
                place_model_instance(protos["dining_chair"], (cx - 0.68, cy + dy, base_z), target_height=0.86, rot_z_deg=-90, collection=col, name_prefix=f"{flat_id}_DCL_{zi}_{dy}")
                place_model_instance(protos["dining_chair"], (cx + 0.68, cy + dy, base_z), target_height=0.86, rot_z_deg=90, collection=col, name_prefix=f"{flat_id}_DCR_{zi}_{dy}")

        elif kind == "bed":
            # Sleek luxury upholstered platform bed + mattress + pillows + side tables
            bw = 1.9 if z.get("opts", {}).get("king") else 1.65
            bl = 2.05
            add_box(f"{flat_id}_BedBase_{zi}", (cx, cy, base_z + 0.16), (bw + 0.12, bl, 0.32), mats["walnut"], col, bevel=0.02)
            add_box(f"{flat_id}_Matt_{zi}", (cx, cy, base_z + 0.44), (bw, bl - 0.08, 0.28), mats["linen"], col, bevel=0.04)
            add_box(f"{flat_id}_Head_{zi}", (cx, cy - bl / 2.0 + 0.06, base_z + 0.68), (bw + 0.25, 0.12, 1.15), mats["fabric_warm"], col, bevel=0.03)
            for px in (-bw * 0.24, bw * 0.24):
                add_box(f"{flat_id}_Pil_{zi}_{px}", (cx + px, cy - bl * 0.34, base_z + 0.64), (0.62, 0.38, 0.14), mats["pillow"], col, bevel=0.04)
            place_model_instance(protos["side_table"], (cx - bw * 0.68, cy - bl * 0.34, base_z), target_height=0.52, rot_z_deg=0, collection=col, name_prefix=f"{flat_id}_ST_{zi}")

        elif kind == "wardrobe":
            add_box(f"{flat_id}_Ward_{zi}", (cx, cy, base_z + 1.05), (zw * 0.94, zd * 0.9, 2.1), mats["walnut"], col, bevel=0.02)

        elif kind == "kitchen":
            # Granite kitchen counter + crisp walnut lower cabinets
            add_box(f"{flat_id}_KCab_{zi}", (cx, cy, base_z + 0.42), (zw, zd, 0.84), mats["walnut"], col, bevel=0.015)
            add_box(f"{flat_id}_KTop_{zi}", (cx, cy, base_z + 0.87), (zw + 0.02, zd + 0.02, 0.06), mats["granite"], col, bevel=0.01)

        elif kind == "balcony":
            place_model_instance(protos["chair"], (cx - 0.55 * sx_sign, cy, base_z), target_height=0.78, rot_z_deg=45, collection=col, name_prefix=f"{flat_id}_BC1_{zi}")
            place_model_instance(protos["plant"], (cx + 0.72 * sx_sign, cy, base_z), target_height=1.05, rot_z_deg=20, collection=col, name_prefix=f"{flat_id}_BP_{zi}")

        elif kind == "bath" or kind == "powder":
            add_box(f"{flat_id}_Van_{zi}", (cx, cy, base_z + 0.42), (min(zw, 1.2) * 0.75, 0.5, 0.82), mats["marble"], col, bevel=0.02)


def build_central_core(base_z, mats, col):
    wall_h = CEIL * 0.92
    # Main sculpted limestone slab tying all 4 apartments together
    add_box("CoreSlab_N", (0, 5.2, base_z - 0.25), (48.0, 15.8, 0.4), mats["travertine"], col, bevel=0.04)
    add_box("CoreSlab_S", (0, -9.2, base_z - 0.25), (28.0, 14.0, 0.4), mats["travertine"], col, bevel=0.04)
    # 1.70m wide passage corridor
    add_box("Passage_H", (0, 4.0, base_z + 0.02), (17.5, 2.2, 0.06), mats["marble"], col)
    add_box("Passage_V", (0, -0.5, base_z + 0.02), (6.5, 6.8, 0.06), mats["marble"], col)

    # Twin staircases north core
    add_box("StairCore", (0, 8.2, base_z + wall_h / 2), (15.4, 5.8, wall_h), mats["concrete"], col, bevel=0.04)
    for sx in (-5.2, 5.2):
        for step in range(7):
            add_box(f"Stair_{sx}_{step}", (sx, 6.6 + step * 0.52, base_z + step * 0.28 + 0.14), (3.4, 0.48, 0.18), mats["concrete"], col)
    # Paired 4-lift bank
    for lx in (-4.2, 4.2):
        add_box(f"LiftBank_{lx}", (lx, 0.2, base_z + wall_h / 2), (5.0, 3.4, wall_h), mats["concrete"], col, bevel=0.03)
        for dx in (-1.1, 1.1):
            add_box(f"LiftDoor_{lx}_{dx}", (lx + dx, 0.2, base_z + wall_h / 2), (1.7, 2.1, wall_h + 0.04), mats["dark_metal"], col)


def main():
    with open(os.path.join(SCRIPT_DIR, "interiors_dump.json"), "r") as f:
        interiors = json.load(f)

    reset_scene()
    configure_cycles(samples=48, width=1600, height=900, use_denoiser=True)
    setup_hdri_world("grasslands_sunset_4k.hdr", strength=1.1, rot_z_deg=25.0)

    col_core = get_or_create_collection("Core")
    col_flats = get_or_create_collection("Flats")
    col_shaft = get_or_create_collection("LowerTower")
    col_env = get_or_create_collection("Environment")

    mats = {
        "travertine": make_pbr_material("TravertineStone", "Travertine009_2K-JPG", scale=0.18, tint=(0.98, 0.93, 0.85), normal_strength=0.5),
        "concrete": make_pbr_material("ConcreteTrim", "Concrete046_2K-JPG", scale=0.25, tint=(0.92, 0.89, 0.84), normal_strength=0.45),
        "marble": make_pbr_material("MarbleFloor", "Marble021_2K-JPG", scale=0.45, roughness_mult=0.65, coat_weight=0.35, normal_strength=0.3),
        "deck": make_pbr_material("BalconyDeck", "WoodFloor064_2K-JPG", scale=0.55, roughness_mult=0.95, normal_strength=0.6),
        "walnut": make_pbr_material("WalnutWood", "Wood027_2K-JPG", scale=0.65, roughness_mult=0.85, normal_strength=0.45),
        "granite": make_pbr_material("KitchenGranite", "Granite005B_2K-JPG", scale=0.75, roughness_mult=0.55, coat_weight=0.4, normal_strength=0.4),
        "tile": make_pbr_material("KitchenTile", "Tiles072_2K-JPG", scale=0.55, roughness_mult=0.8, normal_strength=0.35),
        "bath_tile": make_pbr_material("BathTile", "Tiles072_2K-JPG", scale=0.65, tint=(0.82, 0.84, 0.85), roughness_mult=0.75, normal_strength=0.35),
        "grass": make_pbr_material("TownshipGrass", "Grass005_2K-JPG", scale=0.08, tint=(0.72, 0.82, 0.58), normal_strength=0.65),
        "wall_paint": make_solid_mat("WallPaint", (0.94, 0.91, 0.86), roughness=0.72),
        "dark_metal": make_solid_mat("DarkBronze", (0.12, 0.11, 0.10), roughness=0.32, metallic=0.85),
        "glass": make_solid_mat("Glass", (0.78, 0.89, 0.94), roughness=0.04, transmission=0.85, alpha=0.35, ior=1.5),
        "rug": make_solid_mat("Rug", (0.76, 0.70, 0.61), roughness=0.95),
        "linen": make_solid_mat("Linen", (0.96, 0.94, 0.90), roughness=0.9),
        "fabric_warm": make_solid_mat("FabricWarm", (0.58, 0.49, 0.41), roughness=0.92),
        "pillow": make_solid_mat("Pillow", (0.86, 0.78, 0.66), roughness=0.9),
        "lamp_glow": make_solid_mat("LampGlow", (1.0, 0.9, 0.72), roughness=0.2, emission=(1.0, 0.82, 0.54), emission_strength=6.0),
    }

    print("Loading 4K Poly Haven interior furniture & tree prototypes...")
    protos = {
        "sofa": load_model_prototype("sofa_02_4k.blend/sofa_02_4k.blend"),
        "chair": load_model_prototype("lounge chair/mid_century_lounge_chair_4k.blend"),
        "coffee": load_model_prototype("coffee table/modern_coffee_table_02_4k.blend"),
        "dining_table": load_model_prototype("wooden_table_02_4k.blend/wooden_table_02_4k.blend"),
        "dining_chair": load_model_prototype("dining_chair_02_4k.blend/dining_chair_02_4k.blend"),
        "side_table": load_model_prototype("side_table_01_4k.blend/side_table_01_4k.blend"),
        "vase": load_model_prototype("antique_ceramic_vase_01_4k.blend/antique_ceramic_vase_01_4k.blend"),
        "plant": load_model_prototype("potted_plant_04_4k.blend/potted_plant_04_4k.blend"),
    }
    jacaranda = load_model_prototype("jacaranda_tree_4k.blend/jacaranda_tree_4k.blend")
    small_tree = load_model_prototype("tree_small_02_4k.blend/tree_small_02_4k.blend")

    # Lower Tower E floors visible dropping straight into lush misty trees below!
    base_z = 0.0
    for lvl in range(1, 7):
        add_box(f"LowerShaft_{lvl}", (0, 5.2, -lvl * 3.15 + 1.1), (47.2, 15.2, 2.85), mats["travertine"], col_shaft, bevel=0.05)
        add_box(f"LowerBand_{lvl}", (0, 5.2, -lvl * 3.15 + 2.55), (48.0, 16.0, 0.35), mats["concrete"], col_shaft)
        add_box(f"LowerShaftS_{lvl}", (0, -9.2, -lvl * 3.15 + 1.1), (27.4, 13.4, 2.85), mats["travertine"], col_shaft, bevel=0.05)

    # Misty forest canopy below
    add_box("ValleyFloor", (0, 0, -24.0), (260, 260, 1.0), mats["grass"], col_env)
    rng = random.Random(77)
    for i in range(28):
        ang = rng.uniform(0, math.tau)
        dist = rng.uniform(34, 72)
        tx, ty = math.cos(ang) * dist, math.sin(ang) * dist
        proto = jacaranda if (i % 2 == 0 and jacaranda[0]) else small_tree
        place_model_instance(proto, (tx, ty, -23.5), target_height=rng.uniform(12.0, 19.0), rot_z_deg=rng.uniform(0, 360), collection=col_env, name_prefix=f"EnvTree_{i}")

    # Build official Tower E central core + ALL 4 apartments on Floor 27!
    build_central_core(base_z, mats, col_core)

    four_std = interiors["4bhk-std"]
    three_t3 = interiors["3bhk-l-t3"]

    flat_specs = [
        ("2701", four_std, -15.4, 5.0, False),
        ("2702", four_std, 15.4, 5.0, True),
        ("2703", three_t3, -6.9, -9.0, False),
        ("2704", three_t3, 6.9, -9.0, True),
    ]
    for fid, lay, ox, oy, mir in flat_specs:
        build_apartment(fid, lay, ox, oy, base_z, mir, mats, protos, col_flats, include_ceiling=False)

    # Warm golden sun angled softly across all 4 apartments
    sun_d = bpy.data.lights.new("SunCut", type="SUN")
    sun_d.energy = 2.5
    sun_d.color = (1.0, 0.84, 0.64)
    sun_d.angle = math.radians(2.5)
    sun = bpy.data.objects.new("SunCut", sun_d)
    sun.rotation_euler = (math.radians(52), math.radians(10), math.radians(38))
    bpy.context.scene.collection.objects.link(sun)

    blend_path = os.path.join(OUTPUT_DIR, "floor_27_cutaway.blend")
    bpy.ops.wm.save_as_mainfile(filepath=blend_path)
    print("SAVED BLEND:", blend_path)

    # 1. Full 4-apartment Floor 27 isometric overview render!
    cam_all = make_camera("Cam_Floor27All", (4.0, -44.0, 42.0), (0.0, -1.2, 0.5), lens=34.0)
    render_to(os.path.join(RENDER_DIR, "floor_27_overview.png"), cam_all)

    # 2. Close-up cutaway of Flat 2701 inside Tower E!
    cam_2701 = make_camera("Cam_Flat2701", (-11.0, -16.5, 22.0), (-15.2, 5.0, 0.8), lens=35.0)
    render_to(os.path.join(RENDER_DIR, "flat_2701_cutaway.png"), cam_2701)

    # 3. True Equirectangular 180°/360° Cycles Room Panoramas inside Flat 2701!
    # Toggle ceilings ON so interiors look like real enclosed luxury rooms!
    flat_ox, flat_oy = -15.4, 5.0
    for r in four_std["rooms"]:
        if r["kind"] not in ("balcony", "landscape", "odu"):
            cx = flat_ox + (r["x"] + r["w"] / 2.0 - four_std["w"] / 2.0)
            cy = flat_oy - (r["z"] + r["d"] / 2.0 - four_std["d"] / 2.0)
            add_box(f"PanoCeil_{r['id']}", (cx, cy, base_z + CEIL + 0.05), (r["w"], r["d"], 0.1), mats["wall_paint"], col_flats)
            # Soft warm area light inside key rooms
            if r["id"] in ("living", "dining", "kitchen", "master", "bedroom_nw"):
                al_d = bpy.data.lights.new(f"AL_{r['id']}", type="AREA")
                al_d.energy = 85.0
                al_d.color = (1.0, 0.86, 0.68)
                al_d.size = min(r["w"], r["d"]) * 0.55
                al = bpy.data.objects.new(f"AL_{r['id']}", al_d)
                al.location = (cx, cy, base_z + CEIL - 0.18)
                bpy.context.scene.collection.objects.link(al)

    bpy.context.scene.cycles.samples = 36
    bpy.context.scene.render.resolution_x = 2048
    bpy.context.scene.render.resolution_y = 1024

    def room_center(rid):
        r = next(x for x in four_std["rooms"] if x["id"] == rid)
        cx = flat_ox + (r["x"] + r["w"] / 2.0 - four_std["w"] / 2.0)
        cy = flat_oy - (r["z"] + r["d"] / 2.0 - four_std["d"] / 2.0)
        return (cx, cy, base_z + 1.52)

    pano_jobs = [
        ("pano_living.png", "living"),
        ("pano_balcony.png", "balcony_n"),
        ("pano_dining.png", "dining"),
        ("pano_kitchen.png", "kitchen"),
        ("pano_master.png", "master"),
        ("pano_bedroom2.png", "bedroom_nw"),
    ]
    for fname, rid in pano_jobs:
        cdata = bpy.data.cameras.new(f"Cam_{fname}")
        cdata.type = "PANO"
        cdata.panorama_type = "EQUIRECTANGULAR"
        cdata.clip_start = 0.08
        cdata.clip_end = 500.0
        cobj = bpy.data.objects.new(f"Cam_{fname}", cdata)
        cobj.location = room_center(rid)
        # Level horizontal horizon looking north (+Y)
        cobj.rotation_euler = (math.radians(90), 0.0, 0.0)
        bpy.context.scene.collection.objects.link(cobj)
        render_to(os.path.join(RENDER_DIR, fname), cobj)

    print("ALL FLOOR 27 CUTAWAY & 180° PANORAMAS COMPLETE!")


if __name__ == "__main__":
    main()
