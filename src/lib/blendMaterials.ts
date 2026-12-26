import * as THREE from 'three';
import type { Light } from '@/data/units';

interface MatPreset {
  color: string;
  roughness: number;
  metalness?: number;
  opacity?: number;
  transparent?: boolean;
  emissive?: string;
  emissiveDay?: number;
  emissiveGolden?: number;
  emissiveNight?: number;
  tex?: 'travertine' | 'grass' | 'pavers' | 'concrete';
  doubleSide?: boolean;
}

/**
 * Curated, architect-grade realistic PBR palette covering all 66 materials
 * inside colosseum_tower_e.blend (many procedural Blender node shaders export
 * without baseColorFactor in glTF, leaving them pale white by default).
 */
const BLEND_PALETTE: Record<string, MatPreset> = {
  // === Exterior Tower Facade (exact sRGB match to Colosseum Tower E concept (1).html tower.glb!) ===
  Mat_Facade_Sandstone: { color: '#d9c7a8', roughness: 0.7 },
  Mat_Facade_Pilaster: { color: '#b59e7c', roughness: 0.7 },
  Mat_Facade_DarkAccent: { color: '#4a2f21', roughness: 0.35, metalness: 0.12 },
  Mat_Crown_Gold: { color: '#c69b5a', roughness: 0.28, metalness: 0.82, emissive: '#ffbf6e', emissiveDay: 0.05, emissiveGolden: 0.18, emissiveNight: 0.65 },
  Mat_Balustrade: { color: '#d9c7a8', roughness: 0.7 },
  Mat_Glass_Railing: { color: '#7ea8b8', roughness: 0.08, metalness: 0.35, transparent: true, opacity: 0.48 },
  Mat_Glass_Clear: { color: '#9fc4cc', roughness: 0.06, metalness: 0.45, transparent: true, opacity: 0.32 },
  Mat_Retail_Glass: { color: '#263039', roughness: 0.08, metalness: 0.65, emissive: '#ffd28e', emissiveDay: 0.1, emissiveGolden: 0.48, emissiveNight: 1.9 },
  Mat_Window_Lit: { color: '#ffe3b3', roughness: 0.07, metalness: 0.35, emissive: '#ffc477', emissiveDay: 0.03, emissiveGolden: 0.18, emissiveNight: 1.85 },
  Mat_Window_Dim: { color: '#202b36', roughness: 0.06, metalness: 0.75 },
  Mat_LED_Uplight: { color: '#e8c68b', roughness: 0.45, emissive: '#ffbf6e', emissiveDay: 0.15, emissiveGolden: 0.55, emissiveNight: 2.35 },
  Mat_LED_Warm: { color: '#fff0d0', roughness: 0.35, emissive: '#ffd29a', emissiveDay: 0.3, emissiveGolden: 0.85, emissiveNight: 2.2 },
  Mat_Lift_Steel: { color: '#7e848c', roughness: 0.32, metalness: 0.82 },
  Mat_Label_Plaque: { color: '#231f1b', roughness: 0.45, metalness: 0.25 },

  // === Township Landscape, Water & Amenities (warm olive golden-hour harmony!) ===
  Mat_Site_Grass: { color: '#454e28', roughness: 0.94, tex: 'grass' },
  Mat_Hill_Green: { color: '#3b422a', roughness: 0.96, tex: 'grass' },
  Mat_Arena_Turf: { color: '#44582c', roughness: 0.9, tex: 'grass' },
  Mat_Forest_Dark: { color: '#222d14', roughness: 0.92 },
  Mat_Forest_Mid: { color: '#3d4c1f', roughness: 0.9 },
  Mat_Blossom_Pink: { color: '#cf748c', roughness: 0.84 },
  Mat_Tree_Bark: { color: '#3e2919', roughness: 0.92 },
  Mat_Paving: { color: '#b59e7c', roughness: 0.74, tex: 'pavers' },
  Mat_Road_Asphalt: { color: '#242322', roughness: 0.92 },
  Mat_Track_Terracotta: { color: '#9c4b35', roughness: 0.88 },
  Mat_Court_Blue: { color: '#2a587a', roughness: 0.72 },
  Mat_Court_Green: { color: '#2e5d3a', roughness: 0.74 },
  Mat_Water_Pool: { color: '#1e8ea8', roughness: 0.06, metalness: 0.38, emissive: '#1e788e', emissiveDay: 0.12, emissiveGolden: 0.18, emissiveNight: 0.55 },
  Mat_Water_Lake: { color: '#17485c', roughness: 0.08, metalness: 0.45, emissive: '#113344', emissiveDay: 0.06, emissiveGolden: 0.08, emissiveNight: 0.28 },
  Mat_Umbrella: { color: '#1c5468', roughness: 0.8 },
  Mat_Villa_Wall: { color: '#d9c7a8', roughness: 0.74 },
  Mat_Villa_Roof: { color: '#4a2f21', roughness: 0.72 },

  // === Vehicles ===
  Mat_Car_Dark: { color: '#1c232e', roughness: 0.22, metalness: 0.75 },
  Mat_Car_Silver: { color: '#b4bcc6', roughness: 0.2, metalness: 0.85 },
  Mat_Car_White: { color: '#ece9e3', roughness: 0.24, metalness: 0.35 },
  Mat_Headlight: { color: '#fff4d4', roughness: 0.2, emissive: '#ffe4a6', emissiveDay: 0.2, emissiveGolden: 1.0, emissiveNight: 2.5 },
  Mat_Taillight: { color: '#e03628', roughness: 0.25, emissive: '#ff2b1c', emissiveDay: 0.15, emissiveGolden: 0.7, emissiveNight: 2.0 },

  // === Apartment Interior Architecture (seamless match to elevation sandstone #d9c7a8 & walnut #4a2f21!) ===
  Mat_Wall_Interior: { color: '#eee6da', roughness: 0.82 },
  Mat_Wall_Exterior: { color: '#d9c7a8', roughness: 0.7 },
  Mat_Wall_CutTop: { color: '#d9c7a8', roughness: 0.7 },
  Mat_Ceiling: { color: '#d9c7a8', roughness: 0.75, doubleSide: true },
  Mat_Floor_Marble: { color: '#e6ddd0', roughness: 0.22, metalness: 0.08 },
  Mat_Floor_Kitchen: { color: '#d6cdc0', roughness: 0.36 },
  Mat_Floor_Bath: { color: '#c8cfd1', roughness: 0.34 },
  Mat_Floor_Balcony: { color: '#b59e7c', roughness: 0.7 },
  Mat_Floor_Garden: { color: '#454e28', roughness: 0.92, tex: 'grass' },
  Mat_Floor_Corridor: { color: '#d9c7a8', roughness: 0.42 },
  Mat_Floor_Refuge: { color: '#5c6648', roughness: 0.86, tex: 'concrete' },
  Mat_Granite_Dark: { color: '#26282c', roughness: 0.18, metalness: 0.15 },
  Mat_Aluminum_Frame: { color: '#222428', roughness: 0.42, metalness: 0.72 },
  Mat_Door_Frame: { color: '#3b2416', roughness: 0.56 },
  Mat_Door_Wood: { color: '#6b442a', roughness: 0.52 },
  Mat_Wood_Oak: { color: '#a3754a', roughness: 0.5 },
  Mat_Wood_Walnut: { color: '#523421', roughness: 0.46 },
  Mat_Cabinet_White: { color: '#f2eee7', roughness: 0.32 },
  Mat_Ceramic_White: { color: '#f6f5f2', roughness: 0.16 },
  Mat_Chrome: { color: '#e2e5e8', roughness: 0.15, metalness: 0.95 },
  Mat_Appliance_Steel: { color: '#9ca3ab', roughness: 0.28, metalness: 0.88 },
  Mat_Brass: { color: '#d8ab54', roughness: 0.26, metalness: 0.86 },

  // === Soft Furnishings & Plants ===
  Mat_Fabric_Beige: { color: '#ded4c4', roughness: 0.92 },
  Mat_Fabric_Cream: { color: '#f0eae0', roughness: 0.92 },
  Mat_Fabric_Taupe: { color: '#9e8d7b', roughness: 0.9 },
  Mat_Fabric_Accent: { color: '#a35636', roughness: 0.88 },
  Mat_Rug: { color: '#bfb2a0', roughness: 0.96 },
  Mat_TV_Screen: { color: '#0b0f14', roughness: 0.08, metalness: 0.4 },
  Mat_Plant_Leaf: { color: '#335e2e', roughness: 0.74 },
  Mat_Plant_Pot: { color: '#9c5a3c', roughness: 0.82 },
};

let _texCache: Partial<Record<'travertine' | 'grass' | 'pavers' | 'concrete', THREE.Texture>> | null = null;

function getSharedTex(kind: 'travertine' | 'grass' | 'pavers' | 'concrete'): THREE.Texture | null {
  if (typeof window === 'undefined') return null;
  if (!_texCache) {
    const loader = new THREE.TextureLoader();
    const isCoarse = window.matchMedia?.('(pointer: coarse)').matches ?? false;
    const aniso = isCoarse ? 2 : 4;
    const load = (url: string, rx: number, ry: number) => {
      const t = loader.load(url);
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(rx, ry);
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = aniso;
      return t;
    };
    _texCache = {
      travertine: load('/textures/travertine.jpg', 2, 4),
      grass: load('/textures/grass.jpg', 12, 12),
      pavers: load('/textures/pavers.jpg', 8, 8),
      concrete: load('/textures/concrete.jpg', 3, 3),
    };
  }
  return _texCache[kind] ?? null;
}

/**
 * Applies realistic architectural colors, roughness, metalness, lighting-mode emissive,
 * optional textures, and optional slice clipping plane to any Blender-exported GLB scene.
 * Avoids unnecessary mat.needsUpdate = true calls that trigger expensive mobile GLSL recompiles.
 */
export function applyRealisticBlendMaterials(
  root: THREE.Object3D,
  light: Light,
  clipPlane: THREE.Plane | null = null,
) {
  const seen = new Set<THREE.Material>();

  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    const mat = obj.material as THREE.MeshStandardMaterial;
    if (!mat || seen.has(mat)) return;
    seen.add(mat);

    const rawName = (mat.name || '').split('.')[0];
    const preset = BLEND_PALETTE[rawName];
    let needsShaderUpdate = false;

    if (preset) {
      mat.color.set(preset.color);
      mat.roughness = preset.roughness;
      mat.metalness = preset.metalness ?? 0;
      if (preset.transparent) {
        if (!mat.transparent) {
          mat.transparent = true;
          needsShaderUpdate = true;
        }
        mat.opacity = preset.opacity ?? 0.5;
        mat.depthWrite = false;
      }
      if (preset.doubleSide && mat.side !== THREE.DoubleSide) {
        mat.side = THREE.DoubleSide;
        needsShaderUpdate = true;
      }
      if (preset.tex) {
        const tex = getSharedTex(preset.tex);
        if (tex && mat.map !== tex) {
          mat.map = tex;
          needsShaderUpdate = true;
        }
      }
      if (preset.emissive) {
        mat.emissive.set(preset.emissive);
        mat.emissiveIntensity =
          light === 'night'
            ? (preset.emissiveNight ?? 1)
            : light === 'golden'
              ? (preset.emissiveGolden ?? 0.25)
              : (preset.emissiveDay ?? 0.05);
      } else {
        mat.emissive.set('#000000');
        mat.emissiveIntensity = 0;
      }
    }

    const hadClip = Boolean(mat.clippingPlanes && mat.clippingPlanes.length > 0);
    const hasClip = Boolean(clipPlane);
    if (hasClip && clipPlane) {
      mat.clippingPlanes = [clipPlane];
      if (!hadClip) needsShaderUpdate = true;
    } else if (hadClip) {
      mat.clippingPlanes = null;
      needsShaderUpdate = true;
    }

    if (needsShaderUpdate) {
      mat.needsUpdate = true;
    }
  });
}
