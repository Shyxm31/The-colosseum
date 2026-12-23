import os
import math
import bpy
from mathutils import Vector

ASSETS_DIR = "/Users/shyamyadav/Projects/TheCollosseum/blender_assets"
HDRI_DIR = os.path.join(ASSETS_DIR, "hdri")
TEX_DIR = os.path.join(ASSETS_DIR, "textures")
MODEL_DIR = os.path.join(ASSETS_DIR, "models")
OUTPUT_DIR = "/Users/shyamyadav/Projects/TheCollosseum/blender_output"
RENDER_DIR = "/Users/shyamyadav/Projects/TheCollosseum/public/renders"

os.makedirs(OUTPUT_DIR, exist_ok=True)
os.makedirs(RENDER_DIR, exist_ok=True)


def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def configure_cycles(samples=64, width=1600, height=900, use_denoiser=True):
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.samples = samples
    scene.cycles.use_adaptive_sampling = True
    scene.cycles.adaptive_threshold = 0.025
    scene.cycles.max_bounces = 6
    scene.cycles.diffuse_bounces = 3
    scene.cycles.glossy_bounces = 3
    scene.cycles.transmission_bounces = 4
    scene.cycles.transparent_max_bounces = 8
    scene.cycles.sample_clamp_indirect = 8.0

    # Enable Apple Silicon Metal GPU
    try:
        prefs = bpy.context.preferences.addons["cycles"].preferences
        prefs.compute_device_type = "METAL"
        prefs.get_devices()
        gpu_found = False
        for d in prefs.devices:
            if d.type == "METAL":
                d.use = True
                gpu_found = True
            else:
                d.use = False
        scene.cycles.device = "GPU" if gpu_found else "CPU"
    except Exception as e:
        print("Metal setup warning:", e)
        scene.cycles.device = "CPU"

    if use_denoiser:
        scene.cycles.use_denoising = True
        scene.cycles.denoising_input_passes = "RGB_ALBEDO_NORMAL"

    scene.render.resolution_x = width
    scene.render.resolution_y = height
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"

    # Cinematic AgX color management (safe fallback if unavailable)
    try:
        scene.view_settings.view_transform = "AgX"
        try:
            scene.view_settings.look = "AgX - Medium High Contrast"
        except Exception:
            pass
    except Exception:
        try:
            scene.view_settings.view_transform = "Filmic"
        except Exception:
            pass
    scene.view_settings.exposure = -0.15


def setup_hdri_world(hdri_name="grasslands_sunset_4k.hdr", strength=1.15, rot_z_deg=20.0):
    scene = bpy.context.scene
    world = bpy.data.worlds.new("World")
    scene.world = world
    world.use_nodes = True
    nt = world.node_tree
    nt.nodes.clear()

    out = nt.nodes.new("ShaderNodeOutputWorld")
    bg = nt.nodes.new("ShaderNodeBackground")
    env = nt.nodes.new("ShaderNodeTexEnvironment")
    mapping = nt.nodes.new("ShaderNodeMapping")
    coord = nt.nodes.new("ShaderNodeTexCoord")

    path = os.path.join(HDRI_DIR, hdri_name)
    if os.path.exists(path):
        env.image = bpy.data.images.load(path, check_existing=True)
        bg.inputs["Strength"].default_value = strength
        mapping.inputs["Rotation"].default_value = (0.0, 0.0, math.radians(rot_z_deg))
        nt.links.new(coord.outputs["Generated"], mapping.inputs["Vector"])
        nt.links.new(mapping.outputs["Vector"], env.inputs["Vector"])
        nt.links.new(env.outputs["Color"], bg.inputs["Color"])
    else:
        bg.inputs["Color"].default_value = (0.55, 0.42, 0.35, 1.0)
        bg.inputs["Strength"].default_value = 1.0

    nt.links.new(bg.outputs["Background"], out.inputs["Surface"])
    return world


def make_pbr_material(
    name,
    folder_name,
    scale=1.0,
    tint=None,
    roughness_mult=1.0,
    normal_strength=0.65,
    coat_weight=0.0,
    metallic=0.0,
):
    if name in bpy.data.materials:
        return bpy.data.materials[name]

    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()

    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    if "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = coat_weight
    bsdf.inputs["Metallic"].default_value = metallic

    folder = os.path.join(TEX_DIR, folder_name)
    files = os.listdir(folder) if os.path.isdir(folder) else []

    def find_map(key):
        for f in files:
            low = f.lower()
            if key in low and low.endswith((".jpg", ".jpeg", ".png")):
                return os.path.join(folder, f)
        return None

    coord = nt.nodes.new("ShaderNodeTexCoord")
    mapping = nt.nodes.new("ShaderNodeMapping")
    mapping.inputs["Scale"].default_value = (scale, scale, scale)
    nt.links.new(coord.outputs["Object"], mapping.inputs["Vector"])

    # Color map (box-projected so walls, columns, slabs never stretch!)
    color_path = find_map("_color")
    if color_path:
        tex_c = nt.nodes.new("ShaderNodeTexImage")
        tex_c.image = bpy.data.images.load(color_path, check_existing=True)
        tex_c.projection = "BOX"
        tex_c.projection_blend = 0.25
        nt.links.new(mapping.outputs["Vector"], tex_c.inputs["Vector"])
        if tint:
            mix = nt.nodes.new("ShaderNodeMix")
            mix.data_type = "RGBA"
            mix.blend_type = "MULTIPLY"
            mix.inputs["Factor"].default_value = 0.85
            mix.inputs["B"].default_value = (*tint, 1.0)
            nt.links.new(tex_c.outputs["Color"], mix.inputs["A"])
            nt.links.new(mix.outputs["Result"], bsdf.inputs["Base Color"])
        else:
            nt.links.new(tex_c.outputs["Color"], bsdf.inputs["Base Color"])
    elif tint:
        bsdf.inputs["Base Color"].default_value = (*tint, 1.0)

    # Roughness map
    rough_path = find_map("_roughness")
    if rough_path:
        tex_r = nt.nodes.new("ShaderNodeTexImage")
        tex_r.image = bpy.data.images.load(rough_path, check_existing=True)
        tex_r.image.colorspace_settings.name = "Non-Color"
        tex_r.projection = "BOX"
        tex_r.projection_blend = 0.25
        nt.links.new(mapping.outputs["Vector"], tex_r.inputs["Vector"])
        if abs(roughness_mult - 1.0) > 0.01:
            mul = nt.nodes.new("ShaderNodeMath")
            mul.operation = "MULTIPLY"
            mul.use_clamp = True
            mul.inputs[1].default_value = roughness_mult
            nt.links.new(tex_r.outputs["Color"], mul.inputs[0])
            nt.links.new(mul.outputs["Value"], bsdf.inputs["Roughness"])
        else:
            nt.links.new(tex_r.outputs["Color"], bsdf.inputs["Roughness"])

    # Normal map (NormalGL for Blender)
    norm_path = find_map("_normalgl")
    if norm_path:
        tex_n = nt.nodes.new("ShaderNodeTexImage")
        tex_n.image = bpy.data.images.load(norm_path, check_existing=True)
        tex_n.image.colorspace_settings.name = "Non-Color"
        tex_n.projection = "BOX"
        tex_n.projection_blend = 0.25
        nt.links.new(mapping.outputs["Vector"], tex_n.inputs["Vector"])
        nmap = nt.nodes.new("ShaderNodeNormalMap")
        nmap.inputs["Strength"].default_value = normal_strength
        nt.links.new(tex_n.outputs["Color"], nmap.inputs["Color"])
        nt.links.new(nmap.outputs["Normal"], bsdf.inputs["Normal"])

    return mat


def make_solid_mat(name, color, roughness=0.45, metallic=0.0, emission=None, emission_strength=0.0, transmission=0.0, alpha=1.0, ior=1.45):
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if "IOR" in bsdf.inputs:
        bsdf.inputs["IOR"].default_value = ior
    if "Transmission Weight" in bsdf.inputs and transmission > 0:
        bsdf.inputs["Transmission Weight"].default_value = transmission
    if "Alpha" in bsdf.inputs:
        bsdf.inputs["Alpha"].default_value = alpha
    if emission and emission_strength > 0:
        bsdf.inputs["Emission Color"].default_value = (*emission, 1.0)
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat


def add_box(name, center, size, mat, collection=None, bevel=0.0):
    mesh = bpy.data.meshes.new(name)
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=center)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if bevel > 0:
        mod = obj.modifiers.new("Bevel", "BEVEL")
        mod.width = bevel
        mod.segments = 2
        mod.limit_method = "ANGLE"
    obj.data.materials.append(mat)
    if collection is not None:
        for c in list(obj.users_collection):
            c.objects.unlink(obj)
        collection.objects.link(obj)
    return obj


def add_cylinder(name, center, radius, height, mat, vertices=28, collection=None):
    bpy.ops.mesh.primitive_cylinder_add(vertices=vertices, radius=radius, depth=height, location=center)
    obj = bpy.context.active_object
    obj.name = name
    obj.data.materials.append(mat)
    if collection is not None:
        for c in list(obj.users_collection):
            c.objects.unlink(obj)
        collection.objects.link(obj)
    return obj


def get_or_create_collection(name):
    if name in bpy.data.collections:
        return bpy.data.collections[name]
    col = bpy.data.collections.new(name)
    bpy.context.scene.collection.children.link(col)
    return col


def load_model_prototype(rel_blend_path):
    """Appends all mesh objects from a Poly Haven .blend and returns (list_of_objects, size_vec, bottom_center_vec)."""
    full = os.path.join(MODEL_DIR, rel_blend_path)
    if not os.path.exists(full):
        print("MISSING MODEL:", full)
        return [], Vector((1, 1, 1)), Vector((0, 0, 0))

    with bpy.data.libraries.load(full, link=False) as (data_from, data_to):
        data_to.objects = data_from.objects[:]

    meshes = []
    for obj in data_to.objects:
        if obj is not None and obj.type == "MESH":
            meshes.append(obj)

    if not meshes:
        return [], Vector((1, 1, 1)), Vector((0, 0, 0))

    # Compute combined world bbox
    bpy.context.view_layer.update()
    mins = Vector((1e9, 1e9, 1e9))
    maxs = Vector((-1e9, -1e9, -1e9))
    for obj in meshes:
        for corner in obj.bound_box:
            wc = obj.matrix_world @ Vector(corner)
            mins.x = min(mins.x, wc.x)
            mins.y = min(mins.y, wc.y)
            mins.z = min(mins.z, wc.z)
            maxs.x = max(maxs.x, wc.x)
            maxs.y = max(maxs.y, wc.y)
            maxs.z = max(maxs.z, wc.z)

    size = maxs - mins
    bottom_center = Vector(((mins.x + maxs.x) / 2.0, (mins.y + maxs.y) / 2.0, mins.z))
    return meshes, size, bottom_center


def place_model_instance(proto_info, location, target_height=None, scale=1.0, rot_z_deg=0.0, collection=None, name_prefix="Inst"):
    """Creates a fast linked-mesh instance grounded cleanly at `location` (Z = floor)."""
    meshes, size, bottom_center = proto_info
    if not meshes:
        return None
    if target_height is not None and size.z > 1e-4:
        s = (target_height / size.z) * scale
    else:
        s = scale

    parent = bpy.data.objects.new(name_prefix, None)
    parent.location = location
    parent.rotation_euler = (0.0, 0.0, math.radians(rot_z_deg))
    parent.scale = (s, s, s)
    if collection is not None:
        collection.objects.link(parent)
    else:
        bpy.context.scene.collection.objects.link(parent)

    for i, src in enumerate(meshes):
        inst = bpy.data.objects.new(f"{name_prefix}_{i}", src.data)
        inst.parent = parent
        # Preserve relative transform shifted so bottom-center sits at origin (0,0,0)
        mat = src.matrix_world.copy()
        mat.translation = mat.translation - bottom_center
        inst.matrix_parent_inverse.identity()
        inst.matrix_basis = mat
        if collection is not None:
            collection.objects.link(inst)
        else:
            bpy.context.scene.collection.objects.link(inst)
    return parent


def aim_camera(cam_obj, target_pos):
    direction = Vector(target_pos) - cam_obj.location
    rot_quat = direction.to_track_quat("-Z", "Y")
    cam_obj.rotation_euler = rot_quat.to_euler()


def make_camera(name, location, target, lens=32.0):
    data = bpy.data.cameras.new(name)
    data.lens = lens
    data.clip_start = 0.1
    data.clip_end = 1500.0
    obj = bpy.data.objects.new(name, data)
    obj.location = location
    aim_camera(obj, target)
    bpy.context.scene.collection.objects.link(obj)
    return obj


def render_to(filepath, camera_obj):
    scene = bpy.context.scene
    scene.camera = camera_obj
    scene.render.filepath = filepath
    bpy.ops.render.render(write_still=True)
    print("RENDERED:", filepath)
