import os
import sys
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

# Real architectural proportions (metres) — soaring 27-floor landmark
PODIUM_H = 7.6
FLOOR_H = 3.15
TOTAL_FLOORS = 27
REFUGE_FLOORS = {3, 8, 13, 18, 23}
TOWER_W = 36.0
TOWER_D = 19.5


def build_rotunda(cx, cy, z_base, stone_mat, trim_mat, glass_lit_mat, dark_metal, col, name, scale=1.0):
    r_base = 6.2 * scale
    # Stepped circular drum base
    add_cylinder(f"{name}_Base1", (cx, cy, z_base + 0.9 * scale), r_base * 1.05, 1.8 * scale, trim_mat, 36, col)
    add_cylinder(f"{name}_Base2", (cx, cy, z_base + 2.2 * scale), r_base * 0.98, 0.9 * scale, stone_mat, 36, col)
    # Warm lit recessed inner glass drum
    add_cylinder(f"{name}_InnerGlow", (cx, cy, z_base + 5.6 * scale), r_base * 0.72, 6.2 * scale, glass_lit_mat, 32, col)
    # Ring of 16 classical colonnade columns
    col_r = r_base * 0.9
    col_h = 7.2 * scale
    for i in range(16):
        a = (i / 16.0) * math.tau
        px = cx + math.cos(a) * col_r
        py = cy + math.sin(a) * col_r
        add_cylinder(f"{name}_Col_{i}", (px, py, z_base + 2.6 * scale + col_h / 2), 0.28 * scale, col_h, stone_mat, 14, col)
        # Capital & base
        add_cylinder(f"{name}_Cap_{i}", (px, py, z_base + 2.6 * scale + col_h - 0.15 * scale), 0.39 * scale, 0.3 * scale, trim_mat, 14, col)
    # Crown ring cornice + parapet
    add_cylinder(f"{name}_CrownRing", (cx, cy, z_base + 2.6 * scale + col_h + 0.55 * scale), r_base * 1.06, 1.1 * scale, trim_mat, 36, col)
    add_cylinder(f"{name}_CapRing", (cx, cy, z_base + 2.6 * scale + col_h + 1.3 * scale), r_base * 0.96, 0.45 * scale, stone_mat, 36, col)
    # Thin bronze halo accent
    add_cylinder(f"{name}_Halo", (cx, cy, z_base + 2.6 * scale + col_h + 0.08 * scale), r_base * 1.07, 0.14 * scale, dark_metal, 36, col)


def add_window_grid(center_x, center_y, w, d, base_z, floors, floor_h, lit_mats, dark_glass, dark_metal, col, seed=1):
    rng = random.Random(seed)
    # Batch faces into 4 fast meshes (dark glass, frame, warm bright, warm soft) using bmesh
    import bmesh

    def make_batch(name, mat):
        bm = bmesh.new()
        return name, mat, bm

    batches = {
        "frame": make_batch(f"WinFrames_{seed}", dark_metal),
        "dark": make_batch(f"WinDark_{seed}", dark_glass),
        "bright": make_batch(f"WinBright_{seed}", lit_mats[0]),
        "soft": make_batch(f"WinSoft_{seed}", lit_mats[1]),
    }

    def add_quad(bm, center, sx, sy, sz):
        m = bpy.context.scene
        from mathutils import Matrix
        bmesh.ops.create_cube(
            bm,
            size=1.0,
            matrix=Matrix.Translation(center) @ Matrix.Diagonal((sx, sy, sz, 1.0)),
        )

    cols_front = max(4, int(w / 3.6))
    cols_side = max(3, int(d / 3.6))

    for f in range(floors):
        z = base_z + (f + 0.54) * floor_h
        win_h = floor_h * 0.64
        win_w = 2.15
        # Front (-Y) and Back (+Y)
        for c in range(cols_front):
            x = center_x - w / 2 + 2.4 + c * ((w - 4.8) / max(1, cols_front - 1))
            for sign in (-1, 1):
                y = center_y + sign * (d / 2 + 0.06)
                r = rng.random()
                key = "bright" if r > 0.62 else ("soft" if r > 0.36 else "dark")
                add_quad(batches["frame"][2], (x, y - sign * 0.02, z), win_w + 0.32, 0.14, win_h + 0.24)
                add_quad(batches[key][2], (x, y + sign * 0.04, z), win_w, 0.08, win_h)
                # Subtle horizontal balcony slab lip
                add_quad(batches["frame"][2], (x, y + sign * 0.38, z - win_h / 2 - 0.18), win_w + 0.55, 0.85, 0.18)

        # East (+X) and West (-X)
        for c in range(cols_side):
            y = center_y - d / 2 + 2.3 + c * ((d - 4.6) / max(1, cols_side - 1))
            for sign in (-1, 1):
                x = center_x + sign * (w / 2 + 0.06)
                r = rng.random()
                key = "bright" if r > 0.62 else ("soft" if r > 0.36 else "dark")
                add_quad(batches["frame"][2], (x - sign * 0.02, y, z), 0.14, win_w + 0.32, win_h + 0.24)
                add_quad(batches[key][2], (x + sign * 0.04, y, z), 0.08, win_w, win_h)

    for key, (name, mat, bm) in batches.items():
        mesh = bpy.data.meshes.new(name)
        bm.to_mesh(mesh)
        bm.free()
        obj = bpy.data.objects.new(name, mesh)
        obj.data.materials.append(mat)
        col.objects.link(obj)


def build_companion_tower(cx, cy, floors, w, d, stone_mat, trim_mat, lit_mats, dark_glass, dark_metal, col, name, seed):
    fh = 3.0
    h = floors * fh
    base_z = PODIUM_H * 0.8
    add_box(f"{name}_Podium", (cx, cy, base_z / 2), (w + 4.0, d + 4.0, base_z), stone_mat, col, bevel=0.06)
    add_box(f"{name}_Shaft", (cx, cy, base_z + h / 2), (w, d, h), stone_mat, col, bevel=0.08)
    add_box(f"{name}_Cornice", (cx, cy, base_z + h + 0.6), (w + 1.8, d + 1.8, 1.2), trim_mat, col, bevel=0.06)
    add_window_grid(cx, cy, w, d, base_z, floors, fh, lit_mats, dark_glass, dark_metal, col, seed=seed)
    build_rotunda(cx, cy, base_z + h + 1.2, stone_mat, trim_mat, lit_mats[0], dark_metal, col, f"{name}_Rot", scale=0.72)


def hill_z(x, y):
    dist = math.hypot(x, y)
    if dist < 44:
        return 0.0
    t = min(1.0, (dist - 44.0) / 110.0)
    ridge = (
        math.sin(x * 0.028) * 14.0
        + math.cos(y * 0.024 + 0.7) * 12.0
        + math.sin((x + y) * 0.019) * 16.0
    )
    front_clear = 0.0 if (y < -20 and abs(x) < 52) else 1.0
    return max(0.0, (t * t) * (24.0 + ridge) * front_clear)


def build_hills_and_ground(grass_mat, road_mat, plaza_mat, col):
    import bmesh
    # Rolling township terrain mesh (huge smooth undulating hills around North Hinjawadi)
    bm = bmesh.new()
    bmesh.ops.create_grid(bm, x_segments=64, y_segments=64, size=240.0)
    for v in bm.verts:
        v.co.z = hill_z(v.co.x, v.co.y)

    mesh = bpy.data.meshes.new("TownshipHills")
    bm.to_mesh(mesh)
    bm.free()
    for p in mesh.polygons:
        p.use_smooth = True
    hills = bpy.data.objects.new("TownshipHills", mesh)
    hills.data.materials.append(grass_mat)
    col.objects.link(hills)

    # Arrival boulevard asphalt road
    add_box("ArrivalRoad", (0, -56, 0.06), (18, 72, 0.12), road_mat, col)
    # Stone drop-off plaza court
    add_cylinder("DropOffPlaza", (0, -24, 0.12), 18.0, 0.24, plaza_mat, 48, col)


def main():
    reset_scene()
    configure_cycles(samples=48, width=1600, height=900, use_denoiser=True)
    bpy.context.scene.view_settings.exposure = -0.75
    setup_hdri_world("grasslands_sunset_4k.hdr", strength=0.95, rot_z_deg=118.0)

    col_tower = get_or_create_collection("TowerE")
    col_comp = get_or_create_collection("CompanionTowers")
    col_env = get_or_create_collection("Landscape")
    col_trees = get_or_create_collection("Foliage")

    # Real ambientCG 2K-JPG PBR materials — rich dusk-calibrated albedo & scale
    travertine = make_pbr_material("TravertineStone", "Travertine009_2K-JPG", scale=0.18, tint=(0.88, 0.80, 0.69), roughness_mult=0.88, normal_strength=0.65)
    concrete = make_pbr_material("ConcreteTrim", "Concrete046_2K-JPG", scale=0.28, tint=(0.78, 0.72, 0.64), roughness_mult=0.92, normal_strength=0.5)
    plaza_stone = make_pbr_material("PlazaPavers", "PavingStones146_2K-JPG", scale=0.32, tint=(0.72, 0.67, 0.60), roughness_mult=0.85, normal_strength=0.7)
    asphalt = make_pbr_material("RoadAsphalt", "Asphalt010_2K-JPG", scale=0.25, tint=(0.45, 0.46, 0.48), roughness_mult=0.88, normal_strength=0.55)
    grass = make_pbr_material("TownshipGrass", "Grass005_2K-JPG", scale=0.28, tint=(0.24, 0.31, 0.19), roughness_mult=1.0, normal_strength=0.85)

    # Architectural glass, metal, warm twilight glowing interiors (no blown-out white squares!)
    dark_metal = make_solid_mat("DarkBronze", (0.09, 0.08, 0.07), roughness=0.3, metallic=0.88)
    dark_glass = make_solid_mat("ReflectiveGlass", (0.08, 0.12, 0.17), roughness=0.05, metallic=0.55, ior=1.52)
    lit_bright = make_solid_mat("WarmWindowBright", (0.65, 0.42, 0.22), roughness=0.12, metallic=0.2, emission=(1.0, 0.62, 0.28), emission_strength=1.45)
    lit_soft = make_solid_mat("WarmWindowSoft", (0.35, 0.24, 0.15), roughness=0.1, metallic=0.3, emission=(1.0, 0.60, 0.28), emission_strength=0.45)
    retail_glow = make_solid_mat("RetailGlow", (0.55, 0.36, 0.20), roughness=0.14, metallic=0.18, emission=(1.0, 0.66, 0.32), emission_strength=1.25)
    water_mat = make_solid_mat("PoolWater", (0.06, 0.25, 0.32), roughness=0.03, metallic=0.25, transmission=0.65, ior=1.33)
    bollard_glow = make_solid_mat("BollardGlow", (1.0, 0.85, 0.6), roughness=0.2, emission=(1.0, 0.72, 0.35), emission_strength=6.5)

    # 1. Rolling hills & roads
    build_hills_and_ground(grass, asphalt, plaza_stone, col_env)

    # 2. Double-height classical retail boulevard podium (PDF p. 15)
    add_box("PodiumBody", (0, 0, PODIUM_H / 2), (76.0, 36.0, PODIUM_H), travertine, col_tower, bevel=0.08)
    add_box("PodiumSlab", (0, 0, PODIUM_H + 0.45), (78.4, 38.4, 0.9), concrete, col_tower, bevel=0.06)
    add_box("PodiumParapetF", (0, -18.7, PODIUM_H + 1.55), (78.0, 0.75, 1.35), travertine, col_tower, bevel=0.05)
    add_box("PodiumParapetL", (-38.7, 0, PODIUM_H + 1.55), (0.75, 38.0, 1.35), travertine, col_tower, bevel=0.05)
    add_box("PodiumParapetR", (38.7, 0, PODIUM_H + 1.55), (0.75, 38.0, 1.35), travertine, col_tower, bevel=0.05)
    # Glowing double-height retail shopfronts + dark signage frieze + classical colonnade
    add_box("RetailGlassFront", (0, -18.08, 3.2), (71.0, 0.18, 5.4), retail_glow, col_tower)
    add_box("RetailFrieze", (0, -18.3, 6.2), (74.5, 0.6, 0.72), dark_metal, col_tower)
    for px in range(-36, 37, 9):
        add_box(f"PodPil_{px}", (px, -18.4, PODIUM_H / 2), (1.35, 1.3, PODIUM_H - 0.1), concrete, col_tower, bevel=0.05)
    # Retail mullions
    for mx in range(-32, 33, 4):
        if mx % 9 == 0:
            continue
        add_box(f"RetMul_{mx}", (mx, -18.2, 3.2), (0.22, 0.24, 5.5), dark_metal, col_tower)

    # Ceremonial grand entrance portico canopy
    add_box("PorticoCanopy", (0, -22.8, 4.9), (20.0, 9.2, 0.85), concrete, col_tower, bevel=0.05)
    add_box("PorticoGlowStrip", (0, -22.8, 4.44), (18.6, 7.8, 0.08), lit_soft, col_tower)
    for cx in (-8.2, 8.2):
        add_cylinder(f"PorticoCol_{cx}", (cx, -26.4, 2.3), 0.55, 4.6, travertine, 18, col_tower)

    # Reflecting water court (front-left) + Podium lap pool (east terrace)
    add_box("ReflCoping", (-30.0, -26.5, 0.25), (22.0, 12.0, 0.5), concrete, col_env, bevel=0.05)
    add_box("ReflWater", (-30.0, -26.5, 0.42), (20.4, 10.4, 0.22), water_mat, col_env)
    add_box("LapPoolCoping", (28.0, -6.5, PODIUM_H + 1.02), (15.0, 10.0, 0.28), concrete, col_tower, bevel=0.04)
    add_box("LapPoolWater", (28.0, -6.5, PODIUM_H + 1.08), (13.6, 8.6, 0.16), water_mat, col_tower)

    # Warm arrival bollards
    for by in (-30, -39, -48, -57):
        for bx in (-12.5, 12.5):
            add_cylinder(f"BolPost_{bx}_{by}", (bx, by, 0.7), 0.16, 1.4, dark_metal, 12, col_env)
            add_cylinder(f"BolGlow_{bx}_{by}", (bx, by, 1.55), 0.2, 0.32, bollard_glow, 12, col_env)

    # 3. Main 27-floor neoclassical Tower E shaft
    total_h = TOTAL_FLOORS * FLOOR_H
    add_box("TowerE_Shaft", (0, 0, PODIUM_H + total_h / 2), (TOWER_W, TOWER_D, total_h), travertine, col_tower, bevel=0.1)

    # Vertical classical pilasters across front & back facades
    for px in (-17.2, -10.8, -4.6, 4.6, 10.8, 17.2):
        add_box(f"TE_PilF_{px}", (px, -TOWER_D / 2 - 0.55, PODIUM_H + total_h / 2), (1.15, 1.1, total_h + 0.4), concrete, col_tower, bevel=0.06)
        add_box(f"TE_PilB_{px}", (px, TOWER_D / 2 + 0.55, PODIUM_H + total_h / 2), (1.15, 1.1, total_h + 0.4), concrete, col_tower, bevel=0.06)

    # Recessed framed warm-lit windows on ALL 4 facades
    add_window_grid(0, 0, TOWER_W, TOWER_D, PODIUM_H, TOTAL_FLOORS, FLOOR_H, (lit_bright, lit_soft), dark_glass, dark_metal, col_tower, seed=7)

    # Horizontal cornices on refuge floors, crown & every 3rd floor
    for fl in range(1, TOTAL_FLOORS + 1):
        z = PODIUM_H + fl * FLOOR_H
        is_refuge = fl in REFUGE_FLOORS
        is_crown = fl in (24, 27)
        if not (is_refuge or is_crown or fl % 3 == 0):
            continue
        pad = 2.0 if is_crown else (1.5 if is_refuge else 0.85)
        ch = 0.72 if is_crown else (0.55 if is_refuge else 0.32)
        add_box(f"TE_Cornice_{fl}", (0, 0, z), (TOWER_W + pad, TOWER_D + pad, ch), concrete, col_tower, bevel=0.05)

    # Crown parapet + Twin Iconic Circular Colonnaded Rotunda Crowns (PDF p. 16!)
    add_box("TE_CrownParapet", (0, 0, PODIUM_H + total_h + 1.2), (TOWER_W + 2.4, TOWER_D + 2.4, 2.2), concrete, col_tower, bevel=0.08)
    build_rotunda(-10.8, 0, PODIUM_H + total_h + 2.3, travertine, concrete, lit_bright, dark_metal, col_tower, "Rotunda_W", scale=1.0)
    build_rotunda(10.8, 0, PODIUM_H + total_h + 2.3, travertine, concrete, lit_bright, dark_metal, col_tower, "Rotunda_E", scale=1.0)

    # 4. Companion Towers C & D softly flanking Tower E (PDF p. 14)
    build_companion_tower(-60, 44, 24, 24.0, 16.0, travertine, concrete, (lit_bright, lit_soft), dark_glass, dark_metal, col_comp, "TowerC", seed=31)
    build_companion_tower(64, 52, 22, 23.0, 15.5, travertine, concrete, (lit_bright, lit_soft), dark_glass, dark_metal, col_comp, "TowerD", seed=53)

    # 5. Real 4K Poly Haven trees & shrubs (instanced cleanly!)
    print("Loading Poly Haven tree & shrub prototypes...")
    jacaranda = load_model_prototype("jacaranda_tree_4k.blend/jacaranda_tree_4k.blend")
    small_tree = load_model_prototype("tree_small_02_4k.blend/tree_small_02_4k.blend")
    shrub = load_model_prototype("shurb 2/searsia_lucida_4k.blend")

    rng = random.Random(101)
    # Lush deep forest ringing the entire township & hills (leaving front arrival sightline open)
    for i in range(110):
        ang = rng.uniform(0, math.tau)
        dist = rng.uniform(44, 128)
        x = math.cos(ang) * dist
        y = math.sin(ang) * dist
        if y < -24 and abs(x) < 34:
            continue
        proto = jacaranda if (i % 2 == 0 and jacaranda[0]) else small_tree
        th = rng.uniform(12.0, 21.0) if proto is jacaranda else rng.uniform(9.0, 15.0)
        place_model_instance(proto, (x, y, hill_z(x, y) - 0.15), target_height=th, rot_z_deg=rng.uniform(0, 360), collection=col_trees, name_prefix=f"Tree_{i}")

    # Curated podium terrace trees in stone planters
    podium_trees = [(-31, -13), (-21, -13.5), (16, -13.5), (34, -14.5), (-32, 9), (32, 9)]
    for i, (tx, ty) in enumerate(podium_trees):
        add_cylinder(f"Planter_{i}", (tx, ty, PODIUM_H + 1.35), 1.65, 0.9, concrete, 16, col_tower)
        place_model_instance(small_tree, (tx, ty, PODIUM_H + 1.7), target_height=rng.uniform(4.8, 6.2), rot_z_deg=rng.uniform(0, 360), collection=col_trees, name_prefix=f"PodTree_{i}")

    # Lush foreground shrubs along reflecting pool & plaza
    for i, (sx, sy) in enumerate([(-20, -21), (-23, -33), (-38, -21), (-41, -30), (20, -22), (24, -27), (-16, -19), (16, -19)]):
        place_model_instance(shrub, (sx, sy, 0.0), target_height=rng.uniform(1.6, 2.5), rot_z_deg=rng.uniform(0, 360), collection=col_trees, name_prefix=f"Shrub_{i}")

    # Subtle golden sunset sun rim light complementing the 4K HDRI
    sun_data = bpy.data.lights.new("SunsetSun", type="SUN")
    sun_data.energy = 2.6
    sun_data.color = (1.0, 0.78, 0.56)
    sun_data.angle = math.radians(2.2)
    sun = bpy.data.objects.new("SunsetSun", sun_data)
    sun.rotation_euler = (math.radians(74), math.radians(6), math.radians(42))
    bpy.context.scene.collection.objects.link(sun)

    # Save real editable .blend file!
    blend_path = os.path.join(OUTPUT_DIR, "tower_e_exterior.blend")
    bpy.ops.wm.save_as_mainfile(filepath=blend_path)
    print("SAVED BLEND:", blend_path)

    # Render the 4 photorealistic hero views (full podium + all 27 floors + twin rotundas cleanly framed!)
    cam_hero = make_camera("Cam_Hero", (26, -214, 52), (0, 0, 50), lens=26.0)
    cam_ent = make_camera("Cam_Entrance", (8, -88, 15), (0, -10, 14), lens=26.0)
    cam_pod = make_camera("Cam_Podium", (74, -72, 34), (10, -4, 12), lens=28.0)
    cam_lawn = make_camera("Cam_Lawn", (-68, -70, 20), (-12, -8, 12), lens=27.0)

    # Render fast, super crisp Cycles Metal GPU frames!
    render_to(os.path.join(RENDER_DIR, "tower_hero.png"), cam_hero)
    render_to(os.path.join(RENDER_DIR, "arrival_entrance.png"), cam_ent)
    render_to(os.path.join(RENDER_DIR, "arrival_podium.png"), cam_pod)
    render_to(os.path.join(RENDER_DIR, "arrival_lawn.png"), cam_lawn)
    print("ALL TOWER E RENDERS COMPLETE!")


if __name__ == "__main__":
    main()
