export type Shape3DId =
  | "obsidian-loop"
  | "kinetic-monolith"
  | "orbital-prism"
  | "gallery-ribbon"
  | "poly-crystal"
  | "low-poly-statue"
  | "floating-prism";

export type Finish3DId = "obsidian" | "titanium" | "studio-glass" | "warm-brass";

export type Lighting3DId =
  | "darkroom"
  | "gallery"
  | "silver"
  | "sunset"
  | "cyberpunk"
  | "aurora"
  | "studio";

export type CameraPreset3DId = "hero" | "closeup" | "top" | "side";

export interface Shape3DSpec {
  id: Shape3DId;
  partCount: number;
  defaultElevation: number;
  heroCameraPos: [number, number, number];
  heroTarget: [number, number, number];
  aspectHint: string;
}

export interface Finish3DSpec {
  id: Finish3DId;
  swatchHex: string;
  primary: {
    color: number;
    roughness: number;
    metalness: number;
    clearcoat: number;
    clearcoatRoughness: number;
    anisotropy: number;
    envMapIntensity: number;
  };
  secondary: {
    color: number;
    roughness: number;
    metalness: number;
    clearcoat: number;
    anisotropy: number;
  };
  accent: {
    color: number;
    roughness: number;
    metalness: number;
  };
  plinth: {
    color: number;
    roughness: number;
    metalness: number;
  };
}

export interface Lighting3DSpec {
  id: Lighting3DId;
  backgroundHex: number;
  fogDensity: number;
  exposure: number;
  keyColor: number;
  keyIntensity: number;
  keyPos: [number, number, number];
  hemiSkyColor: number;
  hemiGroundColor: number;
  hemiIntensity: number;
  rimColor: number;
  rimIntensity: number;
  rimPos: [number, number, number];
  softboxColor: number;
  softboxIntensity: number;
}

export interface CameraPresetSpec {
  id: CameraPreset3DId;
  position: [number, number, number];
  target: [number, number, number];
  fov: number;
}

export const SHAPE_SPECS: readonly Shape3DSpec[] = [
  {
    id: "obsidian-loop",
    partCount: 6,
    defaultElevation: 1.52,
    heroCameraPos: [0.45, 2.02, 5.15],
    heroTarget: [0, 1.32, 0],
    aspectHint: "Sculptural Loop",
  },
  {
    id: "kinetic-monolith",
    partCount: 8,
    defaultElevation: 1.56,
    heroCameraPos: [0.95, 1.88, 5.1],
    heroTarget: [0, 1.38, 0],
    aspectHint: "Architectural Frame",
  },
  {
    id: "orbital-prism",
    partCount: 7,
    defaultElevation: 1.54,
    heroCameraPos: [0.75, 2.08, 4.95],
    heroTarget: [0, 1.36, 0],
    aspectHint: "Optical Gimbal",
  },
  {
    id: "gallery-ribbon",
    partCount: 9,
    defaultElevation: 1.44,
    heroCameraPos: [0.0, 1.92, 5.45],
    heroTarget: [0, 1.3, 0],
    aspectHint: "Spatial Arc",
  },
  {
    id: "poly-crystal",
    partCount: 7,
    defaultElevation: 1.56,
    heroCameraPos: [0.95, 2.1, 4.95],
    heroTarget: [0, 1.38, 0],
    aspectHint: "Faceted Cage",
  },
  {
    id: "low-poly-statue",
    partCount: 6,
    defaultElevation: 1.55,
    heroCameraPos: [0.6, 2.05, 5.0],
    heroTarget: [0, 1.35, 0],
    aspectHint: "Abstract Statue",
  },
  {
    id: "floating-prism",
    partCount: 8,
    defaultElevation: 1.58,
    heroCameraPos: [0.8, 1.95, 5.1],
    heroTarget: [0, 1.36, 0],
    aspectHint: "Floating Prism",
  },
] as const;

export const FINISH_SPECS: Record<Finish3DId, Finish3DSpec> = {
  obsidian: {
    id: "obsidian",
    swatchHex: "#1c1f24",
    primary: {
      color: 0x17191d,
      roughness: 0.14,
      metalness: 0.42,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      anisotropy: 0.2,
      envMapIntensity: 1.65,
    },
    secondary: {
      color: 0x454b56,
      roughness: 0.44,
      metalness: 0.85,
      clearcoat: 0.15,
      anisotropy: 0.8,
    },
    accent: {
      color: 0xd9a838,
      roughness: 0.26,
      metalness: 0.92,
    },
    plinth: {
      color: 0x16181c,
      roughness: 0.86,
      metalness: 0.06,
    },
  },
  titanium: {
    id: "titanium",
    swatchHex: "#7b8290",
    primary: {
      color: 0x6f7684,
      roughness: 0.24,
      metalness: 0.92,
      clearcoat: 0.35,
      clearcoatRoughness: 0.18,
      anisotropy: 0.85,
      envMapIntensity: 1.45,
    },
    secondary: {
      color: 0x22262e,
      roughness: 0.56,
      metalness: 0.35,
      clearcoat: 0.05,
      anisotropy: 0.2,
    },
    accent: {
      color: 0xe6e9ef,
      roughness: 0.18,
      metalness: 0.96,
    },
    plinth: {
      color: 0x1d2026,
      roughness: 0.84,
      metalness: 0.08,
    },
  },
  "studio-glass": {
    id: "studio-glass",
    swatchHex: "#c9d4e4",
    primary: {
      color: 0x2c3340,
      roughness: 0.08,
      metalness: 0.18,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      anisotropy: 0.1,
      envMapIntensity: 1.85,
    },
    secondary: {
      color: 0x9aa4b4,
      roughness: 0.38,
      metalness: 0.88,
      clearcoat: 0.2,
      anisotropy: 0.75,
    },
    accent: {
      color: 0xf2b705,
      roughness: 0.24,
      metalness: 0.9,
    },
    plinth: {
      color: 0x191c22,
      roughness: 0.82,
      metalness: 0.05,
    },
  },
  "warm-brass": {
    id: "warm-brass",
    swatchHex: "#c29444",
    primary: {
      color: 0x26211c,
      roughness: 0.18,
      metalness: 0.38,
      clearcoat: 0.9,
      clearcoatRoughness: 0.1,
      anisotropy: 0.3,
      envMapIntensity: 1.55,
    },
    secondary: {
      color: 0xb98d44,
      roughness: 0.45,
      metalness: 0.92,
      clearcoat: 0.15,
      anisotropy: 0.82,
    },
    accent: {
      color: 0xf2c968,
      roughness: 0.22,
      metalness: 0.96,
    },
    plinth: {
      color: 0x181614,
      roughness: 0.88,
      metalness: 0.06,
    },
  },
};

export const LIGHTING_SPECS: Record<Lighting3DId, Lighting3DSpec> = {
  darkroom: {
    id: "darkroom",
    backgroundHex: 0x111214,
    fogDensity: 0.088,
    exposure: 1.15,
    keyColor: 0xfff3de,
    keyIntensity: 2.6,
    keyPos: [4.2, 6.5, 4.8],
    hemiSkyColor: 0x9cb4d6,
    hemiGroundColor: 0x161618,
    hemiIntensity: 0.85,
    rimColor: 0xdbe8ff,
    rimIntensity: 2.35,
    rimPos: [-4.8, 3.8, -4.6],
    softboxColor: 0xf7f9fc,
    softboxIntensity: 4.5,
  },
  gallery: {
    id: "gallery",
    backgroundHex: 0x161412,
    fogDensity: 0.082,
    exposure: 1.18,
    keyColor: 0xffe4b8,
    keyIntensity: 2.9,
    keyPos: [5.0, 6.2, 3.6],
    hemiSkyColor: 0xc2c8d4,
    hemiGroundColor: 0x241d15,
    hemiIntensity: 0.95,
    rimColor: 0xffd596,
    rimIntensity: 1.95,
    rimPos: [-4.2, 4.2, -4.0],
    softboxColor: 0xfff0d6,
    softboxIntensity: 4.8,
  },
  silver: {
    id: "silver",
    backgroundHex: 0x13161b,
    fogDensity: 0.082,
    exposure: 1.2,
    keyColor: 0xf0f6ff,
    keyIntensity: 2.5,
    keyPos: [3.8, 6.8, 5.2],
    hemiSkyColor: 0xb5d0f2,
    hemiGroundColor: 0x151920,
    hemiIntensity: 1.0,
    rimColor: 0xffffff,
    rimIntensity: 2.55,
    rimPos: [-5.2, 3.4, -3.8],
    softboxColor: 0xeaf2ff,
    softboxIntensity: 5.0,
  },
  sunset: {
    id: "sunset",
    backgroundHex: 0x1c1410,
    fogDensity: 0.08,
    exposure: 1.25,
    keyColor: 0xffa040,
    keyIntensity: 3.2,
    keyPos: [5.5, 5.0, 4.5],
    hemiSkyColor: 0xffb86c,
    hemiGroundColor: 0x22120a,
    hemiIntensity: 1.1,
    rimColor: 0xff6228,
    rimIntensity: 2.8,
    rimPos: [-5.0, 3.5, -4.0],
    softboxColor: 0xffd188,
    softboxIntensity: 5.5,
  },
  cyberpunk: {
    id: "cyberpunk",
    backgroundHex: 0x0d0d16,
    fogDensity: 0.09,
    exposure: 1.3,
    keyColor: 0x00f0ff,
    keyIntensity: 3.0,
    keyPos: [4.5, 6.0, 4.0],
    hemiSkyColor: 0xff007f,
    hemiGroundColor: 0x080812,
    hemiIntensity: 1.15,
    rimColor: 0xbd00ff,
    rimIntensity: 3.2,
    rimPos: [-5.0, 4.0, -4.5],
    softboxColor: 0x00ffff,
    softboxIntensity: 6.0,
  },
  aurora: {
    id: "aurora",
    backgroundHex: 0x0a1319,
    fogDensity: 0.085,
    exposure: 1.22,
    keyColor: 0x4dfcbb,
    keyIntensity: 2.8,
    keyPos: [4.0, 6.5, 4.5],
    hemiSkyColor: 0x2472b5,
    hemiGroundColor: 0x0b1622,
    hemiIntensity: 1.05,
    rimColor: 0x9be8ff,
    rimIntensity: 2.6,
    rimPos: [-4.5, 3.8, -4.2],
    softboxColor: 0x7afcc0,
    softboxIntensity: 5.2,
  },
  studio: {
    id: "studio",
    backgroundHex: 0x14171d,
    fogDensity: 0.075,
    exposure: 1.2,
    keyColor: 0xffffff,
    keyIntensity: 2.8,
    keyPos: [4.2, 7.0, 5.0],
    hemiSkyColor: 0xd0e0f0,
    hemiGroundColor: 0x181a20,
    hemiIntensity: 1.1,
    rimColor: 0xffffff,
    rimIntensity: 2.4,
    rimPos: [-4.8, 4.2, -4.5],
    softboxColor: 0xffffff,
    softboxIntensity: 5.5,
  },
};

export function getShapeSpec(shapeId: Shape3DId): Shape3DSpec {
  return SHAPE_SPECS.find((s) => s.id === shapeId) ?? SHAPE_SPECS[0];
}

export function getCameraPresetForShape(
  shapeId: Shape3DId,
  presetId: CameraPreset3DId
): CameraPresetSpec {
  const shape = getShapeSpec(shapeId);
  const ty = shape.heroTarget[1];

  switch (presetId) {
    case "hero":
      return {
        id: "hero",
        position: [...shape.heroCameraPos],
        target: [...shape.heroTarget],
        fov: 38,
      };
    case "closeup":
      return {
        id: "closeup",
        position: [0.18, ty + 0.14, 2.75],
        target: [0, ty, 0],
        fov: 34,
      };
    case "top":
      return {
        id: "top",
        position: [0.05, ty + 3.85, 2.25],
        target: [0, ty - 0.15, 0],
        fov: 40,
      };
    case "side":
      return {
        id: "side",
        position: [4.25, ty + 0.28, 1.35],
        target: [0, ty, 0],
        fov: 38,
      };
  }
}

export function clampExplodeAmount(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

export function clampMotionSpeed(value: number): number {
  if (!Number.isFinite(value)) return 1;
  return Math.max(0, Math.min(2.5, value));
}

export function dampValue(current: number, target: number, lambda: number, dt: number): number {
  const clampedDt = Math.max(0, Math.min(dt, 0.1));
  const factor = 1 - Math.exp(-lambda * clampedDt);
  return current + (target - current) * factor;
}

export function stepCircularIndex(currentIndex: number, delta: number, length: number): number {
  if (length <= 0) return -1;
  const safeCurrent = ((currentIndex % length) + length) % length;
  return (((safeCurrent + delta) % length) + length) % length;
}

export function computeExplodedPosition(
  base: readonly [number, number, number],
  offset: readonly [number, number, number],
  explodeAmount: number
): [number, number, number] {
  const t = clampExplodeAmount(explodeAmount);
  return [base[0] + offset[0] * t, base[1] + offset[1] * t, base[2] + offset[2] * t];
}

export function computeSculptureMotion(
  elapsedSec: number,
  speed: number,
  organicMorph: boolean
): {
  yaw: number;
  pitch: number;
  roll: number;
  floatY: number;
  breathScale: number;
  counterArcYaw: number;
} {
  const s = clampMotionSpeed(speed);
  const t = elapsedSec * s;
  return {
    // Graceful front-biased showcase sway (±24°) so visuals never spin edge-on unintentionally
    yaw: Math.sin(t * 0.55) * 0.42,
    pitch: Math.sin(t * 0.72) * 0.055,
    roll: Math.cos(t * 0.48) * 0.035,
    floatY: Math.sin(t * 1.15) * 0.052,
    breathScale: organicMorph ? 1 + Math.sin(t * 1.45) * 0.026 : 1,
    counterArcYaw: -t * 0.42,
  };
}
