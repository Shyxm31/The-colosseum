import * as THREE from 'three';

const std = (color: string, roughness = 0.6, metalness = 0, extra: THREE.MeshStandardMaterialParameters = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });

/** Shared PBR materials for the interior (fabric, wood, brushed metal, ceramic, glass). */
export const M = {
  // fabric
  sofa: std('#7e8c94', 0.96), sofaBase: std('#5f6b72', 0.9), sofaLight: std('#97a4ab', 0.96),
  pillowA: std('#d1a35a', 0.95), pillowB: std('#b5654a', 0.95), pillowC: std('#e9e2d3', 0.95),
  rug: std('#c9bca6', 1), rugB: std('#8f9a8a', 1),
  linen: std('#f1ece2', 0.95), blanket: std('#9a6f55', 0.95), headboard: std('#8d7d6d', 0.92),
  towelA: std('#e8e4da', 0.95), towelB: std('#7b9aa6', 0.95),
  curtain: std('#cbbfae', 0.95, 0, { side: THREE.DoubleSide }),
  sheer: std('#fbf8f1', 0.9, 0, { transparent: true, opacity: 0.38, side: THREE.DoubleSide, depthWrite: false }),
  // wood
  wood: std('#a97a46', 0.5), woodDark: std('#5a3b27', 0.5), oak: std('#c9a574', 0.55), walnut: std('#5e4030', 0.45),
  doorWood: std('#6c4a32', 0.45), skirt: std('#f5f2ea', 0.5),
  // case goods
  wardrobe: std('#e4ddd0', 0.4), wardrobeB: std('#cfc6b6', 0.4),
  cabLow: std('#d9d2c4', 0.38), cabLowFront: std('#ebe5d8', 0.35), cabUp: std('#f1ece1', 0.35),
  // metal / ceramic / glass / stone
  steel: std('#c4c9ce', 0.28, 0.9), steelDark: std('#6d7378', 0.3, 0.85), brass: std('#c9a15a', 0.3, 1),
  black: std('#16181b', 0.4, 0.2), tvBlack: std('#0d0f11', 0.35, 0.3), screen: std('#04060a', 0.12, 0.5),
  ceramic: std('#fbfbfa', 0.1), marble: std('#ecebe6', 0.18), granite: std('#2d3034', 0.22),
  tileWall: std('#e3e8e8', 0.2), white: std('#f4f2ec', 0.6),
  glass: std('#cfe7f0', 0.05, 0, { transparent: true, opacity: 0.16, depthWrite: false }),
  railGlass: std('#d8ecf2', 0.04, 0, { transparent: true, opacity: 0.2, depthWrite: false }),
  showerGlass: std('#d6eaf0', 0.04, 0, { transparent: true, opacity: 0.22, depthWrite: false }),
  mirror: std('#e3eef3', 0.04, 1),
  // plants & misc
  leaf: std('#3f7d3a', 0.9), leaf2: std('#58994a', 0.9), pot: std('#b8704c', 0.85), soil: std('#3b2a20', 1),
  grass: std('#789c52', 0.98), grassDark: std('#5d7f3d', 0.98),
  deck: std('#9c7b58', 0.72), louvre: std('#9a9690', 0.55, 0.35),
  pujaWood: std('#633f28', 0.45), pujaGold: std('#d6ae5e', 0.28, 0.9),
  art1: std('#c98a4b', 0.8), art2: std('#3e6b75', 0.8), art3: std('#e6dccb', 0.8), frame: std('#2b2b2d', 0.5),
  ceiling: std('#f7f5f0', 0.95), concrete: std('#b9b6af', 0.9), chairSeat: std('#8a6a4c', 0.8),
};
