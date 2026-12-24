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
CUT_WALL_H = 1.72
WALL_T = 0.14


def cut_intervals(a, b, openings):
    segs = []
    cur = a
    ops = [o for o in openings if o["kind"] in ("open", "door", "main", "slide")]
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


def add_sphere(name, center, radius, mat, col):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=20, ring_count=12, radius=radius, location=center)
    obj = bpy.context.active_object
    obj.name = name
    for p in obj.data.polygons:
        p.use_smooth = True
    obj.data.materials.append(mat)
    for c in list(obj.users_collection):
        c.objects.unlink(obj)
    col.objects.link(obj)
    return obj


def add_framed_art(name, center, size_w, size_h, axis, mats, col, accent="art_warm"):
    """Adds a crisp modern framed canvas artwork flush against a wall."""
    fw, fd = (size_w, 0.04) if axis == "x" else (0.04, size_w)
    add_box(f"{name}_Frame", center, (fw, fd, size_h), mats["brass"], col, bevel=0.004)
    iw, id_ = (size_w - 0.08, 0.045) if axis == "x" else (0.045, size_w - 0.08)
    add_box(f"{name}_Mat", center, (iw, id_, size_h - 0.08), mats["linen"], col)
    aw, ad_ = (size_w - 0.22, 0.05) if axis == "x" else (0.05, size_w - 0.22)
    add_box(f"{name}_Art", center, (aw, ad_, size_h - 0.22), mats[accent], col)


def add_curtain_pair(name, center_x, center_y, span, base_z, axis, mats, col):
    """Floor-to-ceiling sheer linen + warm drape panels framing a window/balcony door."""
    h = CEIL - 0.16
    cz = base_z + h / 2.0 + 0.06
    for side in (-1, 1):
        off = side * (span / 2.0 - 0.22)
        if axis == "x":
            pos = (center_x + off, center_y, cz)
            # Soft pleated folds (3 slender draped columns)
            for k in (-0.09, 0.0, 0.09):
                add_cylinder(f"{name}_{side}_{k}", (pos[0] + k, pos[1], pos[2]), 0.075, h, mats["curtain"], 14, col)
        else:
            pos = (center_x, center_y + off, cz)
            for k in (-0.09, 0.0, 0.09):
                add_cylinder(f"{name}_{side}_{k}", (pos[0], pos[1] + k, pos[2]), 0.075, h, mats["curtain"], 14, col)


def add_bedside_lamp(name, x, y, top_z, mats, col):
    add_cylinder(f"{name}_Base", (x, y, top_z + 0.09), 0.065, 0.18, mats["brass"], 16, col)
    add_cylinder(f"{name}_Stem", (x, y, top_z + 0.22), 0.015, 0.12, mats["brass"], 12, col)
    add_cylinder(f"{name}_Shade", (x, y, top_z + 0.34), 0.11, 0.19, mats["shade_glow"], 20, col)


def add_dining_chandelier(name, x, y, ceil_z, mats, col):
    drop_z = ceil_z - 0.85
    # Brass canopy + rod
    add_cylinder(f"{name}_Canopy", (x, y, ceil_z - 0.02), 0.14, 0.04, mats["brass"], 20, col)
    add_cylinder(f"{name}_Stem", (x, y, ceil_z - 0.44), 0.015, 0.84, mats["brass"], 12, col)
    # Horizontal brushed-brass bar
    add_box(f"{name}_Bar", (x, y, drop_z), (0.04, 1.32, 0.04), mats["brass"], col)
    # 5 warm opal glowing glass globes
    for dy in (-0.58, -0.29, 0.0, 0.29, 0.58):
        add_sphere(f"{name}_Globe_{dy}", (x, y + dy, drop_z - 0.08), 0.095, mats["shade_glow"], col)


def add_wall_sconce(name, x, y, z, mats, col):
    add_box(f"{name}_Back", (x, y, z), (0.12, 0.06, 0.22), mats["brass"], col, bevel=0.008)
    add_cylinder(f"{name}_Tube", (x, y - 0.04, z), 0.038, 0.32, mats["shade_glow"], 14, col)


def build_apartment(
    flat_id,
    layout,
    ox,
    oy,
    base_z,
    mirror_x,
    mats,
    protos,
    col_shell,
    col_cut_walls,
    col_upper_walls,
    col_ceil,
    col_decor,
    is_hero_flat=False,
):
    w = layout["w"]
    d = layout["d"]
    rooms = layout["rooms"]
    openings = layout["openings"]
    zones = layout["zones"]
    sx_sign = -1.0 if mirror_x else 1.0

    def wx(lx):
        return ox + (lx - w / 2.0) * sx_sign

    def wy(lz):
        return oy - (lz - d / 2.0)

    # 1. Room floors + recessed ceiling panels (hidden during cutaway, shown for 360° panoramas!)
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
        add_box(f"{flat_id}_Flr_{r['id']}", (cx, cy, base_z - 0.05), (rw, rd, 0.1), m, col_shell)

        if kind == "balcony" and is_hero_flat:
            # Slatted warm teak wood balcony ceiling soffit (visible in 360° balcony panorama!)
            add_box(f"{flat_id}_BalcCeil_{r['id']}", (cx, cy, base_z + CEIL + 0.05), (rw, rd, 0.1), mats["walnut"], col_ceil)
            for si in range(int(rw / 0.24)):
                sx_ = wx(r["x"] + 0.12 + si * 0.24)
                add_box(f"{flat_id}_Slat_{r['id']}_{si}", (sx_, cy, base_z + CEIL - 0.03), (0.09, rd - 0.08, 0.045), mats["deck"], col_ceil)
        elif kind not in ("balcony", "landscape", "odu"):
            add_box(f"{flat_id}_Ceil_{r['id']}", (cx, cy, base_z + CEIL + 0.05), (rw, rd, 0.1), mats["ceil_paint"], col_ceil)
            # Subtle perimeter cove warm glow molding inside hero rooms
            if is_hero_flat and kind in ("living", "dining", "bedroom"):
                add_box(f"{flat_id}_Cove_{r['id']}", (cx, cy, base_z + CEIL - 0.04), (rw - 0.45, rd - 0.45, 0.035), mats["cove_glow"], col_ceil)
                add_box(f"{flat_id}_CoveDrop_{r['id']}", (cx, cy, base_z + CEIL - 0.065), (rw - 0.56, rd - 0.56, 0.05), mats["ceil_paint"], col_ceil)
            add_cylinder(f"{flat_id}_DownL_{r['id']}", (cx, cy, base_z + CEIL - 0.015), 0.09, 0.02, mats["shade_glow"], 16, col_ceil)

    # 2. Split architectural walls: lower `CUT_WALL_H` (always visible!) + upper extension (hidden during cutaway!)
    upper_h = CEIL - CUT_WALL_H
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
                    sk_sx, sk_sy = ln, WALL_T + 0.025
                else:
                    cx, cy = wx(off), wy(mid)
                    sx, sy = WALL_T, ln
                    sk_sx, sk_sy = WALL_T + 0.025, ln
                add_box(f"{flat_id}_WL_{r['id']}_{ei}_{si}", (cx, cy, base_z + CUT_WALL_H / 2.0), (sx, sy, CUT_WALL_H), mats["wall_paint"], col_cut_walls, bevel=0.008)
                add_box(f"{flat_id}_WU_{r['id']}_{ei}_{si}", (cx, cy, base_z + CUT_WALL_H + upper_h / 2.0), (sx, sy, upper_h), mats["wall_paint"], col_upper_walls)
                # Walnut baseboard skirting for authentic luxury finish
                if r["kind"] not in ("bath", "powder"):
                    add_box(f"{flat_id}_Sk_{r['id']}_{ei}_{si}", (cx, cy, base_z + 0.055), (sk_sx, sk_sy, 0.11), mats["walnut"], col_shell)

    # 3. Glazed sliding doors, dark-bronze window frames, sheer curtains & glass balcony railings
    for oi, o in enumerate(openings):
        if o["kind"] in ("window", "slide"):
            mid = (o["from"] + o["to"]) / 2.0
            ln = o["to"] - o["from"]
            if o["axis"] == "x":
                cx, cy = wx(mid), wy(o["pos"])
                sx, sy = ln, 0.04
                fsx, fsy = ln, 0.12
            else:
                cx, cy = wx(o["pos"]), wy(mid)
                sx, sy = 0.04, ln
                fsx, fsy = 0.12, ln
            zh = CEIL * 0.80 if o["kind"] == "slide" else CEIL * 0.56
            cz = base_z + (zh / 2.0 if o["kind"] == "slide" else 0.9 + zh / 2.0)
            add_box(f"{flat_id}_Glz_{oi}", (cx, cy, cz), (sx, sy, zh), mats["glass"], col_shell)
            # Crisp bronze frame top/bottom
            add_box(f"{flat_id}_FrT_{oi}", (cx, cy, cz + zh / 2.0), (fsx, fsy, 0.06), mats["dark_metal"], col_upper_walls if o["kind"] == "slide" else col_shell)
            add_box(f"{flat_id}_FrB_{oi}", (cx, cy, cz - zh / 2.0), (fsx, fsy, 0.05), mats["dark_metal"], col_shell)
            # Center sliding mullion
            add_box(f"{flat_id}_Mul_{oi}", (cx, cy, cz), (0.04, 0.06, zh), mats["dark_metal"], col_shell)
            # Sheer linen curtains inside the hero flat!
            if is_hero_flat and o.get("curtain"):
                c_off = 0.18 if o["axis"] == "x" else 0.18
                add_curtain_pair(f"{flat_id}_Curt_{oi}", cx, cy - (c_off if o["axis"] == "x" else 0), ln, base_z, o["axis"], mats, col_decor)

    for r in rooms:
        if r["kind"] != "balcony":
            continue
        cx, cy = wx(r["x"] + r["w"] / 2.0), wy(r["z"] + r["d"] / 2.0)
        sides = r.get("railSides", [])
        if "n" in sides:
            add_box(f"{flat_id}_RailN_{r['id']}", (cx, wy(r["z"] + 0.05), base_z + 0.55), (r["w"], 0.045, 1.05), mats["glass"], col_shell)
            add_box(f"{flat_id}_CapN_{r['id']}", (cx, wy(r["z"] + 0.05), base_z + 1.09), (r["w"], 0.075, 0.05), mats["dark_metal"], col_shell)
        if "s" in sides:
            add_box(f"{flat_id}_RailS_{r['id']}", (cx, wy(r["z"] + r["d"] - 0.05), base_z + 0.55), (r["w"], 0.045, 1.05), mats["glass"], col_shell)
            add_box(f"{flat_id}_CapS_{r['id']}", (cx, wy(r["z"] + r["d"] - 0.05), base_z + 1.09), (r["w"], 0.075, 0.05), mats["dark_metal"], col_shell)
        if "w" in sides:
            add_box(f"{flat_id}_RailW_{r['id']}", (wx(r["x"] + 0.05), cy, base_z + 0.55), (0.045, r["d"], 1.05), mats["glass"], col_shell)
            add_box(f"{flat_id}_CapW_{r['id']}", (wx(r["x"] + 0.05), cy, base_z + 1.09), (0.075, r["d"], 0.05), mats["dark_metal"], col_shell)
        if "e" in sides:
            add_box(f"{flat_id}_RailE_{r['id']}", (wx(r["x"] + r["w"] - 0.05), cy, base_z + 0.55), (0.045, r["d"], 1.05), mats["glass"], col_shell)
            add_box(f"{flat_id}_CapE_{r['id']}", (wx(r["x"] + r["w"] - 0.05), cy, base_z + 1.09), (0.075, r["d"], 0.05), mats["dark_metal"], col_shell)

    # 4. Rich real 4K Poly Haven furniture + luxury custom designer millwork!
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
            add_box(f"{flat_id}_Rug_{zi}", (cx, cy, base_z + 0.015), (zw * 0.92, zd * 0.86, 0.025), mats["rug"], col_shell)
            # Clean open sofa grouping leaving center aisle wide open for the 360° camera!
            place_model_instance(protos["sofa"], (cx - 0.85 * sx_sign, cy - 0.35, base_z), target_height=0.84, rot_z_deg=90.0 * sx_sign, collection=col_shell, name_prefix=f"{flat_id}_Sofa_{zi}")
            place_model_instance(protos["coffee"], (cx + 0.05 * sx_sign, cy - 0.35, base_z), target_height=0.42, rot_z_deg=0.0, collection=col_shell, name_prefix=f"{flat_id}_CT_{zi}")
            place_model_instance(protos["vase"], (cx + 0.05 * sx_sign, cy - 0.35, base_z + 0.42), target_height=0.28, rot_z_deg=0.0, collection=col_shell, name_prefix=f"{flat_id}_Vase_{zi}")
            place_model_instance(protos["chair"], (cx + 0.65 * sx_sign, cy + 0.72, base_z), target_height=0.82, rot_z_deg=145.0 * sx_sign, collection=col_shell, name_prefix=f"{flat_id}_LC_{zi}")
            place_model_instance(protos["plant"], (cx - 1.15 * sx_sign, cy + 1.55, base_z), target_height=1.25, rot_z_deg=zi * 47, collection=col_shell, name_prefix=f"{flat_id}_Pl_{zi}")

            # Designer walnut slatted TV feature wall + slim OLED screen + backlit cove + framed art (hero flat!)
            if is_hero_flat:
                tv_x = wx(z["x"] + z["w"] - 0.08)
                add_box(f"{flat_id}_TVBack", (tv_x, cy - 0.35, base_z + 1.38), (0.06, 2.35, 2.65), mats["walnut"], col_decor, bevel=0.01)
                for si in range(-7, 8):
                    add_box(f"{flat_id}_TVSlat_{si}", (tv_x - 0.045 * sx_sign, cy - 0.35 + si * 0.145, base_z + 1.38), (0.035, 0.055, 2.65), mats["walnut_dark"], col_decor)
                # Floating walnut TV console
                add_box(f"{flat_id}_TVCred", (tv_x - 0.2 * sx_sign, cy - 0.35, base_z + 0.36), (0.34, 2.15, 0.28), mats["walnut_dark"], col_decor, bevel=0.015)
                # Sleek 65" black TV screen
                add_box(f"{flat_id}_TVScreen", (tv_x - 0.095 * sx_sign, cy - 0.35, base_z + 1.28), (0.03, 1.48, 0.86), mats["tv_black"], col_decor)
                # Subtle warm backlight glow strips
                add_box(f"{flat_id}_TVLed", (tv_x - 0.055 * sx_sign, cy - 0.35, base_z + 0.52), (0.02, 2.1, 0.03), mats["cove_glow"], col_decor)
                # Framed abstract canvas art on opposite west wall behind sofa
                art_x = wx(z["x"] + 0.05)
                add_framed_art(f"{flat_id}_LivArt", (art_x, cy - 0.35, base_z + 1.62), 1.45, 0.92, "z", mats, col_decor, accent="art_warm")

        elif kind == "dining":
            place_model_instance(protos["dining_table"], (cx, cy, base_z), target_height=0.76, rot_z_deg=0.0, collection=col_shell, name_prefix=f"{flat_id}_DT_{zi}")
            for dy in (-0.54, 0.0, 0.54):
                place_model_instance(protos["dining_chair"], (cx - 0.72, cy + dy, base_z), target_height=0.86, rot_z_deg=-90, collection=col_shell, name_prefix=f"{flat_id}_DCL_{zi}_{dy}")
                place_model_instance(protos["dining_chair"], (cx + 0.72, cy + dy, base_z), target_height=0.86, rot_z_deg=90, collection=col_shell, name_prefix=f"{flat_id}_DCR_{zi}_{dy}")
            place_model_instance(protos["vase"], (cx, cy, base_z + 0.76), target_height=0.26, rot_z_deg=0, collection=col_shell, name_prefix=f"{flat_id}_DVase_{zi}")
            if is_hero_flat:
                add_dining_chandelier(f"{flat_id}_Chand", cx, cy, base_z + CEIL, mats, col_ceil)
                add_framed_art(f"{flat_id}_DinArt", (wx(z["x"] - 0.06), cy, base_z + 1.55), 1.15, 0.78, "z", mats, col_decor, accent="art_sage")

        elif kind == "bed":
            bw = 1.92 if z.get("opts", {}).get("king") else 1.65
            bl = 2.08
            # Walnut base + crisp white mattress + terracotta throw blanket + layered plush pillows
            add_box(f"{flat_id}_BedBase_{zi}", (cx, cy, base_z + 0.16), (bw + 0.14, bl, 0.32), mats["walnut"], col_shell, bevel=0.02)
            add_box(f"{flat_id}_Matt_{zi}", (cx, cy, base_z + 0.44), (bw, bl - 0.08, 0.28), mats["linen"], col_shell, bevel=0.04)
            add_box(f"{flat_id}_Throw_{zi}", (cx, cy + bl * 0.24, base_z + 0.52), (bw + 0.02, bl * 0.44, 0.18), mats["terracotta"], col_shell, bevel=0.03)
            add_box(f"{flat_id}_Head_{zi}", (cx, cy - bl / 2.0 + 0.06, base_z + 0.72), (bw + 0.32, 0.12, 1.24), mats["fabric_warm"], col_shell, bevel=0.03)
            for px in (-bw * 0.24, bw * 0.24):
                add_box(f"{flat_id}_Pil_{zi}_{px}", (cx + px, cy - bl * 0.34, base_z + 0.64), (0.64, 0.38, 0.14), mats["pillow"], col_shell, bevel=0.04)
                add_box(f"{flat_id}_AccPil_{zi}_{px}", (cx + px, cy - bl * 0.22, base_z + 0.66), (0.42, 0.26, 0.12), mats["terracotta"], col_shell, bevel=0.03)
            # Soft rug under bed
            add_box(f"{flat_id}_BRug_{zi}", (cx, cy + 0.15, base_z + 0.015), (bw + 0.95, bl + 0.35, 0.025), mats["rug"], col_shell)
            # Two nightstands + warm glowing bedside lamps
            for s_dir in (-1, 1):
                nt_x = cx + s_dir * (bw * 0.68)
                nt_y = cy - bl * 0.36
                place_model_instance(protos["side_table"], (nt_x, nt_y, base_z), target_height=0.52, rot_z_deg=0, collection=col_shell, name_prefix=f"{flat_id}_ST_{zi}_{s_dir}")
                if is_hero_flat:
                    add_bedside_lamp(f"{flat_id}_BL_{zi}_{s_dir}", nt_x, nt_y, base_z + 0.52, mats, col_decor)

            # Designer walnut slatted accent panel behind bed headboard + framed artwork!
            if is_hero_flat:
                hb_y = cy - bl / 2.0 - 0.02
                add_box(f"{flat_id}_BedPanel_{zi}", (cx, hb_y, base_z + 1.48), (bw + 1.05, 0.05, 2.75), mats["walnut"], col_decor, bevel=0.01)
                for si in range(-8, 9):
                    add_box(f"{flat_id}_BSlat_{zi}_{si}", (cx + si * 0.16, hb_y + 0.035, base_z + 1.48), (0.05, 0.03, 2.75), mats["walnut_dark"], col_decor)
                add_framed_art(f"{flat_id}_BArt_{zi}", (cx, hb_y + 0.07, base_z + 1.85), 1.15, 0.72, "x", mats, col_decor, accent="art_warm")

        elif kind == "wardrobe":
            add_box(f"{flat_id}_Ward_{zi}", (cx, cy, base_z + 1.08), (zw * 0.94, zd * 0.9, 2.16), mats["walnut"], col_shell, bevel=0.02)
            # Slender brushed-brass handles
            for h_off in (-0.18, 0.18):
                add_box(f"{flat_id}_WHand_{zi}_{h_off}", (cx + h_off, cy - zd * 0.46, base_z + 1.15), (0.02, 0.04, 0.55), mats["brass"], col_decor)

        elif kind == "kitchen":
            # Lower walnut cabinets + dark granite countertop + sleek backsplash + upper cabinets + appliances!
            add_box(f"{flat_id}_KCab_{zi}", (cx, cy, base_z + 0.42), (zw, zd, 0.84), mats["walnut"], col_shell, bevel=0.015)
            add_box(f"{flat_id}_KTop_{zi}", (cx, cy, base_z + 0.87), (zw + 0.02, zd + 0.02, 0.06), mats["granite"], col_shell, bevel=0.01)
            if is_hero_flat:
                # Upper glossy cream/walnut cabinets + under-cabinet warm LED strip
                add_box(f"{flat_id}_KUp_{zi}", (cx, cy, base_z + 2.02), (zw, zd * 0.62, 0.74), mats["wall_paint"], col_upper_walls, bevel=0.01)
                add_box(f"{flat_id}_KLed_{zi}", (cx, cy, base_z + 1.63), (zw * 0.92, zd * 0.48, 0.025), mats["cove_glow"], col_upper_walls)
                # Cooktop on east wing & sink on north wing
                if zd > zw:
                    add_box(f"{flat_id}_Hob_{zi}", (cx, cy + 0.55, base_z + 0.91), (0.48, 0.68, 0.02), mats["tv_black"], col_decor)
                    add_box(f"{flat_id}_Chim_{zi}", (cx, cy + 0.55, base_z + 1.98), (0.46, 0.72, 0.65), mats["steel"], col_upper_walls, bevel=0.02)
                    add_box(f"{flat_id}_Sink_{zi}", (cx, cy - 0.55, base_z + 0.91), (0.44, 0.56, 0.02), mats["steel"], col_decor)
                    add_cylinder(f"{flat_id}_Fauc_{zi}", (cx + 0.16, cy - 0.55, base_z + 1.06), 0.018, 0.3, mats["brass"], 12, col_decor)
                else:
                    # Tall stainless steel refrigerator at end of north counter
                    add_box(f"{flat_id}_Fridge_{zi}", (cx - zw * 0.34, cy, base_z + 0.98), (0.76, zd + 0.06, 1.94), mats["steel"], col_shell, bevel=0.02)

        elif kind == "balcony":
            place_model_instance(protos["chair"], (cx - 0.55 * sx_sign, cy, base_z), target_height=0.78, rot_z_deg=38, collection=col_shell, name_prefix=f"{flat_id}_BC1_{zi}")
            if zw > 2.2:
                place_model_instance(protos["chair"], (cx + 0.55 * sx_sign, cy, base_z), target_height=0.78, rot_z_deg=-38, collection=col_shell, name_prefix=f"{flat_id}_BC2_{zi}")
                place_model_instance(protos["side_table"], (cx, cy - 0.12, base_z), target_height=0.48, rot_z_deg=0, collection=col_shell, name_prefix=f"{flat_id}_BT_{zi}")
            place_model_instance(protos["plant"], (cx + (1.4 if zw > 2.2 else 0.7) * sx_sign, cy, base_z), target_height=1.18, rot_z_deg=20, collection=col_shell, name_prefix=f"{flat_id}_BP_{zi}")
            if is_hero_flat and zw > 2.2:
                add_wall_sconce(f"{flat_id}_BS1_{zi}", cx - 1.3, cy - zd / 2.0 + 0.04, base_z + 1.65, mats, col_decor)
                add_wall_sconce(f"{flat_id}_BS2_{zi}", cx + 1.3, cy - zd / 2.0 + 0.04, base_z + 1.65, mats, col_decor)

        elif kind in ("bath", "powder"):
            add_box(f"{flat_id}_Van_{zi}", (cx, cy, base_z + 0.42), (min(zw, 1.2) * 0.75, 0.5, 0.82), mats["marble"], col_shell, bevel=0.02)
            add_box(f"{flat_id}_Mir_{zi}", (cx, cy - 0.22, base_z + 1.48), (min(zw, 1.1) * 0.7, 0.03, 0.92), mats["mirror"], col_decor)


def build_central_core(base_z, mats, col):
    wall_h = CUT_WALL_H * 0.96
    add_box("CoreSlab_N", (0, 5.2, base_z - 0.25), (48.0, 15.8, 0.4), mats["travertine"], col, bevel=0.04)
    add_box("CoreSlab_S", (0, -9.2, base_z - 0.25), (28.0, 14.0, 0.4), mats["travertine"], col, bevel=0.04)
    add_box("Passage_H", (0, 4.0, base_z + 0.02), (17.5, 2.2, 0.06), mats["marble"], col)
    add_box("Passage_V", (0, -0.5, base_z + 0.02), (6.5, 6.8, 0.06), mats["marble"], col)

    add_box("StairCore", (0, 8.2, base_z + wall_h / 2), (15.4, 5.8, wall_h), mats["concrete"], col, bevel=0.04)
    for sx in (-5.2, 5.2):
        for step in range(7):
            add_box(f"Stair_{sx}_{step}", (sx, 6.6 + step * 0.52, base_z + step * 0.24 + 0.12), (3.4, 0.48, 0.16), mats["concrete"], col)
    for lx in (-4.2, 4.2):
        add_box(f"LiftBank_{lx}", (lx, 0.2, base_z + wall_h / 2), (5.0, 3.4, wall_h), mats["concrete"], col, bevel=0.03)
        for dx in (-1.1, 1.1):
            add_box(f"LiftDoor_{lx}_{dx}", (lx + dx, 0.2, base_z + wall_h / 2), (1.7, 2.1, wall_h + 0.04), mats["dark_metal"], col)


def main():
    with open(os.path.join(SCRIPT_DIR, "interiors_dump.json"), "r") as f:
        interiors = json.load(f)

    reset_scene()
    configure_cycles(samples=48, width=1600, height=900, use_denoiser=True)
    bpy.context.scene.view_settings.exposure = -0.35
    setup_hdri_world("grasslands_sunset_4k.hdr", strength=1.05, rot_z_deg=95.0)

    col_core = get_or_create_collection("Core")
    col_shell = get_or_create_collection("Flats_Shell")
    col_cut = get_or_create_collection("Flats_CutWalls")
    col_upper = get_or_create_collection("Flats_UpperWalls")
    col_ceil = get_or_create_collection("Flats_Ceilings")
    col_decor = get_or_create_collection("Flats_Decor")
    col_shaft = get_or_create_collection("LowerTower")
    col_env = get_or_create_collection("Environment")

    mats = {
        "travertine": make_pbr_material("TravertineStone", "Travertine009_2K-JPG", scale=0.18, tint=(0.94, 0.88, 0.78), normal_strength=0.55),
        "concrete": make_pbr_material("ConcreteTrim", "Concrete046_2K-JPG", scale=0.25, tint=(0.88, 0.84, 0.78), normal_strength=0.45),
        "marble": make_pbr_material("MarbleFloor", "Marble021_2K-JPG", scale=0.45, roughness_mult=0.58, coat_weight=0.45, normal_strength=0.3),
        "deck": make_pbr_material("BalconyDeck", "WoodFloor064_2K-JPG", scale=0.55, roughness_mult=0.92, normal_strength=0.6),
        "walnut": make_pbr_material("WalnutWood", "Wood027_2K-JPG", scale=0.7, tint=(0.72, 0.56, 0.44), roughness_mult=0.78, normal_strength=0.5),
        "walnut_dark": make_pbr_material("WalnutDark", "Wood027_2K-JPG", scale=0.85, tint=(0.42, 0.31, 0.24), roughness_mult=0.72, normal_strength=0.55),
        "granite": make_pbr_material("KitchenGranite", "Granite005B_2K-JPG", scale=0.75, tint=(0.5, 0.5, 0.52), roughness_mult=0.48, coat_weight=0.5, normal_strength=0.4),
        "tile": make_pbr_material("KitchenTile", "Tiles072_2K-JPG", scale=0.55, roughness_mult=0.75, normal_strength=0.35),
        "bath_tile": make_pbr_material("BathTile", "Tiles072_2K-JPG", scale=0.65, tint=(0.82, 0.84, 0.85), roughness_mult=0.72, normal_strength=0.35),
        "grass": make_pbr_material("TownshipGrass", "Grass005_2K-JPG", scale=0.22, tint=(0.30, 0.38, 0.24), normal_strength=0.75),
        "wall_paint": make_solid_mat("WallPaint", (0.91, 0.87, 0.81), roughness=0.78),
        "ceil_paint": make_solid_mat("CeilPaint", (0.94, 0.91, 0.86), roughness=0.82),
        "dark_metal": make_solid_mat("DarkBronze", (0.10, 0.09, 0.08), roughness=0.3, metallic=0.88),
        "brass": make_solid_mat("BrushedBrass", (0.76, 0.59, 0.32), roughness=0.28, metallic=0.92),
        "steel": make_solid_mat("BrushedSteel", (0.72, 0.74, 0.76), roughness=0.24, metallic=0.92),
        "tv_black": make_solid_mat("TVBlack", (0.02, 0.02, 0.025), roughness=0.06, metallic=0.25),
        "mirror": make_solid_mat("Mirror", (0.94, 0.95, 0.96), roughness=0.02, metallic=1.0),
        "glass": make_solid_mat("Glass", (0.76, 0.88, 0.94), roughness=0.04, transmission=0.86, alpha=0.28, ior=1.5),
        "curtain": make_solid_mat("SheerCurtain", (0.93, 0.89, 0.82), roughness=0.94),
        "rug": make_solid_mat("Rug", (0.78, 0.72, 0.64), roughness=0.96),
        "linen": make_solid_mat("Linen", (0.95, 0.93, 0.89), roughness=0.9),
        "fabric_warm": make_solid_mat("FabricWarm", (0.48, 0.41, 0.34), roughness=0.92),
        "terracotta": make_solid_mat("Terracotta", (0.64, 0.36, 0.25), roughness=0.92),
        "pillow": make_solid_mat("Pillow", (0.87, 0.81, 0.71), roughness=0.92),
        "art_warm": make_solid_mat("ArtWarm", (0.72, 0.44, 0.27), roughness=0.65),
        "art_sage": make_solid_mat("ArtSage", (0.34, 0.44, 0.36), roughness=0.65),
        "shade_glow": make_solid_mat("ShadeGlow", (1.0, 0.88, 0.68), roughness=0.35, emission=(1.0, 0.76, 0.44), emission_strength=4.5),
        "cove_glow": make_solid_mat("CoveGlow", (1.0, 0.86, 0.62), roughness=0.2, emission=(1.0, 0.75, 0.40), emission_strength=3.2),
    }

    print("Loading 4K Poly Haven prototypes...")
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

    # Lower Tower E floors visible dropping straight into lush misty Jacaranda forest below!
    base_z = 0.0
    for lvl in range(1, 7):
        add_box(f"LowerShaft_{lvl}", (0, 5.2, -lvl * 3.15 + 1.1), (47.2, 15.2, 2.85), mats["travertine"], col_shaft, bevel=0.05)
        add_box(f"LowerBand_{lvl}", (0, 5.2, -lvl * 3.15 + 2.55), (48.0, 16.0, 0.35), mats["concrete"], col_shaft)
        add_box(f"LowerShaftS_{lvl}", (0, -9.2, -lvl * 3.15 + 1.1), (27.4, 13.4, 2.85), mats["travertine"], col_shaft, bevel=0.05)

    add_box("ValleyFloor", (0, 0, -24.0), (280, 280, 1.0), mats["grass"], col_env)
    rng = random.Random(77)
    for i in range(44):
        ang = rng.uniform(0, math.tau)
        dist = rng.uniform(32, 76)
        tx, ty = math.cos(ang) * dist, math.sin(ang) * dist
        proto = jacaranda if (i % 2 == 0 and jacaranda[0]) else small_tree
        place_model_instance(proto, (tx, ty, -23.5), target_height=rng.uniform(12.0, 19.5), rot_z_deg=rng.uniform(0, 360), collection=col_env, name_prefix=f"EnvTree_{i}")

    build_central_core(base_z, mats, col_core)

    four_std = interiors["4bhk-std"]
    three_t3 = interiors["3bhk-l-t3"]
    flat_specs = [
        ("2701", four_std, -15.4, 5.0, False, True),
        ("2702", four_std, 15.4, 5.0, True, False),
        ("2703", three_t3, -6.9, -9.0, False, False),
        ("2704", three_t3, 6.9, -9.0, True, False),
    ]
    for fid, lay, ox, oy, mir, hero in flat_specs:
        build_apartment(fid, lay, ox, oy, base_z, mir, mats, protos, col_shell, col_cut, col_upper, col_ceil, col_decor, is_hero_flat=hero)

    # Golden sunset sun angled gently across the open cutaway
    sun_d = bpy.data.lights.new("SunCut", type="SUN")
    sun_d.energy = 2.4
    sun_d.color = (1.0, 0.80, 0.56)
    sun_d.angle = math.radians(2.8)
    sun = bpy.data.objects.new("SunCut", sun_d)
    sun.rotation_euler = (math.radians(52), math.radians(10), math.radians(40))
    bpy.context.scene.collection.objects.link(sun)

    # === PHASE A: Open-top 1.72m CUTAWAY shots (hide upper walls & ceilings so interiors open wide up!) ===
    col_upper.hide_render = True
    col_ceil.hide_render = True

    blend_path = os.path.join(OUTPUT_DIR, "floor_27_cutaway.blend")
    bpy.ops.wm.save_as_mainfile(filepath=blend_path)
    print("SAVED BLEND:", blend_path)

    cam_all = make_camera("Cam_Floor27All", (3.5, -42.0, 41.0), (0.0, -1.2, 0.2), lens=34.0)
    render_to(os.path.join(RENDER_DIR, "floor_27_overview.png"), cam_all)

    cam_2701 = make_camera("Cam_Flat2701", (-10.8, -14.8, 21.0), (-15.2, 5.2, 0.4), lens=34.0)
    render_to(os.path.join(RENDER_DIR, "flat_2701_cutaway.png"), cam_2701)

    # === PHASE B: Full-height ENCLOSED 360° Designer Room Panoramas inside Flat 2701! ===
    col_upper.hide_render = False
    col_ceil.hide_render = False
    col_decor.hide_render = False

    flat_ox, flat_oy = -15.4, 5.0

    def room_pt(rid, dx=0.0, dy=0.0, z=1.48):
        r = next(x for x in four_std["rooms"] if x["id"] == rid)
        cx = flat_ox + (r["x"] + r["w"] / 2.0 - four_std["w"] / 2.0) + dx
        cy = flat_oy - (r["z"] + r["d"] / 2.0 - four_std["d"] / 2.0) + dy
        return (cx, cy, base_z + z)

    # Soft warm architectural interior fill lights inside hero rooms
    for rid, energy, sz in [("living", 110.0, 2.2), ("dining", 95.0, 1.6), ("kitchen", 85.0, 1.4), ("master", 85.0, 1.8), ("bedroom_nw", 78.0, 1.6)]:
        al_d = bpy.data.lights.new(f"AL_{rid}", type="AREA")
        al_d.energy = energy
        al_d.color = (1.0, 0.84, 0.64)
        al_d.size = sz
        al = bpy.data.objects.new(f"AL_{rid}", al_d)
        al.location = room_pt(rid, z=CEIL - 0.16)
        bpy.context.scene.collection.objects.link(al)

    bpy.context.scene.cycles.samples = 42
    bpy.context.scene.render.resolution_x = 2048
    bpy.context.scene.render.resolution_y = 1024

    # Carefully placed OPEN-AISLE 360° eye-level camera positions (zero clipping inside sofas/beds/tables!)
    pano_jobs = [
        ("pano_living.png", "living", 0.35, -1.65, 1.45),
        ("pano_balcony.png", "balcony_n", 0.0, 0.15, 1.45),
        ("pano_dining.png", "dining", 0.0, 1.25, 1.50),
        ("pano_kitchen.png", "kitchen", -0.2, 0.15, 1.48),
        ("pano_master.png", "master", -1.15, 0.95, 1.48),
        ("pano_bedroom2.png", "bedroom_nw", 0.95, 1.05, 1.48),
    ]
    for fname, rid, dx, dy, cz in pano_jobs:
        cdata = bpy.data.cameras.new(f"Cam_{fname}")
        cdata.type = "PANO"
        cdata.panorama_type = "EQUIRECTANGULAR"
        cdata.clip_start = 0.08
        cdata.clip_end = 500.0
        cobj = bpy.data.objects.new(f"Cam_{fname}", cdata)
        cobj.location = room_pt(rid, dx=dx, dy=dy, z=cz)
        cobj.rotation_euler = (math.radians(90), 0.0, 0.0)
        bpy.context.scene.collection.objects.link(cobj)
        render_to(os.path.join(RENDER_DIR, fname), cobj)

    print("ALL DESIGNER FLOOR 27 & 360° ROOM PANORAMAS COMPLETE!")


if __name__ == "__main__":
    main()
