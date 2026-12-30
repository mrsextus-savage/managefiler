export type CropAspectPreset = "original" | "1:1" | "4:3" | "16:9" | "9:16" | "3:2" | "4:5";
export type WatermarkPosition = "br" | "bl" | "tr" | "tl" | "center";
export type ImageExportFormat = "image/jpeg" | "image/webp" | "image/png";

export interface EditorParams {
  brightness: number; // 50 - 150 (100 default)
  contrast: number;   // 50 - 150 (100 default)
  saturation: number; // 0 - 200 (100 default)
  warmth: number;     // -50 - 50 (0 default)
  exposure: number;   // -50 - 50 (0 default)
  fade: number;       // 0 - 50 (0 default)
  sharpen: number;    // 0 - 100 (0 default)
  clarity: number;    // 0 - 100 (0 default)
  depthTexture: number; // 0 - 100 (0 default)
  blur: number;       // 0 - 12 (0 default)
  vignette: number;   // 0 - 100 (0 default)
  grain: number;      // 0 - 50 (0 default)
  grayscale: number;  // 0 - 100 (0 default)
  sepia: number;      // 0 - 100 (0 default)
  rotateDeg: 0 | 90 | 180 | 270;
  flipH: boolean;
  flipV: boolean;
  cropAspect: CropAspectPreset;
  borderWidth: number; // 0 - 80 px (scaled proportionally to output)
  borderColor: string;
  watermarkText: string;
  watermarkPosition: WatermarkPosition;
  watermarkSize: number;    // 14 - 72
  watermarkOpacity: number; // 10 - 100
  watermarkColor: string;
}

export const DEFAULT_EDITOR_PARAMS: EditorParams = {
  brightness: 100,
  contrast: 100,
  saturation: 100,
  warmth: 0,
  exposure: 0,
  fade: 0,
  sharpen: 0,
  clarity: 0,
  depthTexture: 0,
  blur: 0,
  vignette: 0,
  grain: 0,
  grayscale: 0,
  sepia: 0,
  rotateDeg: 0,
  flipH: false,
  flipV: false,
  cropAspect: "original",
  borderWidth: 0,
  borderColor: "#111214",
  watermarkText: "",
  watermarkPosition: "br",
  watermarkSize: 28,
  watermarkOpacity: 75,
  watermarkColor: "#FFFFFF",
};

export interface EditorPreset {
  id: string;
  patch: Partial<EditorParams>;
}

export const EDITOR_PRESETS: EditorPreset[] = [
  {
    id: "original",
    patch: {
      brightness: 100,
      contrast: 100,
      saturation: 100,
      warmth: 0,
      exposure: 0,
      fade: 0,
      sharpen: 0,
      clarity: 0,
      depthTexture: 0,
      blur: 0,
      vignette: 0,
      grain: 0,
      grayscale: 0,
      sepia: 0,
    },
  },
  {
    id: "auto",
    patch: {
      brightness: 104,
      contrast: 112,
      saturation: 112,
      warmth: 4,
      exposure: 6,
      fade: 0,
      sharpen: 22,
      clarity: 10,
      depthTexture: 0,
      blur: 0,
      vignette: 8,
      grain: 0,
      grayscale: 0,
      sepia: 0,
    },
  },
  {
    id: "vivid",
    patch: {
      brightness: 103,
      contrast: 118,
      saturation: 138,
      warmth: 6,
      exposure: 4,
      fade: 0,
      sharpen: 20,
      clarity: 15,
      depthTexture: 0,
      blur: 0,
      vignette: 12,
      grain: 0,
      grayscale: 0,
      sepia: 0,
    },
  },
  {
    id: "moody",
    patch: {
      brightness: 90,
      contrast: 124,
      saturation: 82,
      warmth: -10,
      exposure: -8,
      fade: 10,
      sharpen: 16,
      clarity: 20,
      depthTexture: 10,
      blur: 0,
      vignette: 42,
      grain: 8,
      grayscale: 0,
      sepia: 0,
    },
  },
  {
    id: "golden",
    patch: {
      brightness: 105,
      contrast: 108,
      saturation: 122,
      warmth: 28,
      exposure: 8,
      fade: 6,
      sharpen: 10,
      clarity: 12,
      depthTexture: 8,
      blur: 0,
      vignette: 18,
      grain: 4,
      grayscale: 0,
      sepia: 14,
    },
  },
  {
    id: "film",
    patch: {
      brightness: 102,
      contrast: 94,
      saturation: 90,
      warmth: 10,
      exposure: 4,
      fade: 24,
      sharpen: 0,
      clarity: 5,
      depthTexture: 12,
      blur: 0,
      vignette: 22,
      grain: 22,
      grayscale: 0,
      sepia: 10,
    },
  },
  {
    id: "bw",
    patch: {
      brightness: 102,
      contrast: 126,
      saturation: 0,
      warmth: 0,
      exposure: 2,
      fade: 4,
      sharpen: 24,
      clarity: 25,
      depthTexture: 15,
      blur: 0,
      vignette: 28,
      grain: 12,
      grayscale: 100,
      sepia: 0,
    },
  },
  {
    id: "crisp",
    patch: {
      brightness: 102,
      contrast: 118,
      saturation: 106,
      warmth: -2,
      exposure: 4,
      fade: 0,
      sharpen: 60,
      clarity: 35,
      depthTexture: 0,
      blur: 0,
      vignette: 10,
      grain: 0,
      grayscale: 0,
      sepia: 0,
    },
  },
  {
    id: "clarendon",
    patch: {
      brightness: 106,
      contrast: 135,
      saturation: 128,
      warmth: 4,
      exposure: 8,
      fade: 6,
      sharpen: 25,
      clarity: 30,
      depthTexture: 10,
      blur: 0,
      vignette: 20,
      grain: 4,
      grayscale: 0,
      sepia: 0,
    },
  },
  {
    id: "gingham",
    patch: {
      brightness: 104,
      contrast: 92,
      saturation: 85,
      warmth: 15,
      exposure: 6,
      fade: 28,
      sharpen: 10,
      clarity: 5,
      depthTexture: 18,
      blur: 0,
      vignette: 18,
      grain: 12,
      grayscale: 0,
      sepia: 12,
    },
  },
  {
    id: "moon",
    patch: {
      brightness: 102,
      contrast: 140,
      saturation: 0,
      warmth: 0,
      exposure: 4,
      fade: 12,
      sharpen: 30,
      clarity: 35,
      depthTexture: 20,
      blur: 0,
      vignette: 35,
      grain: 24,
      grayscale: 100,
      sepia: 0,
    },
  },
  {
    id: "lark",
    patch: {
      brightness: 110,
      contrast: 105,
      saturation: 115,
      warmth: -8,
      exposure: 12,
      fade: 4,
      sharpen: 15,
      clarity: 15,
      depthTexture: 10,
      blur: 0,
      vignette: 8,
      grain: 0,
      grayscale: 0,
      sepia: 0,
    },
  },
  {
    id: "juno",
    patch: {
      brightness: 104,
      contrast: 125,
      saturation: 130,
      warmth: 18,
      exposure: 6,
      fade: 8,
      sharpen: 22,
      clarity: 25,
      depthTexture: 14,
      blur: 0,
      vignette: 22,
      grain: 6,
      grayscale: 0,
      sepia: 0,
    },
  },
  {
    id: "aden",
    patch: {
      brightness: 108,
      contrast: 96,
      saturation: 90,
      warmth: 22,
      exposure: 10,
      fade: 20,
      sharpen: 8,
      clarity: 10,
      depthTexture: 25,
      blur: 0,
      vignette: 12,
      grain: 8,
      grayscale: 0,
      sepia: 15,
    },
  },
  {
    id: "valencia",
    patch: {
      brightness: 106,
      contrast: 112,
      saturation: 110,
      warmth: 32,
      exposure: 8,
      fade: 10,
      sharpen: 14,
      clarity: 12,
      depthTexture: 15,
      blur: 0,
      vignette: 18,
      grain: 4,
      grayscale: 0,
      sepia: 18,
    },
  },
  {
    id: "cinematic-teal-orange",
    patch: {
      brightness: 104,
      contrast: 130,
      saturation: 120,
      warmth: -18,
      exposure: 6,
      fade: 14,
      sharpen: 24,
      clarity: 30,
      depthTexture: 15,
      blur: 0,
      vignette: 30,
      grain: 8,
      grayscale: 0,
      sepia: 0,
    },
  },
  {
    id: "technicolor",
    patch: {
      brightness: 106,
      contrast: 128,
      saturation: 155,
      warmth: 12,
      exposure: 8,
      fade: 4,
      sharpen: 20,
      clarity: 25,
      depthTexture: 8,
      blur: 0,
      vignette: 15,
      grain: 2,
      grayscale: 0,
      sepia: 0,
    },
  },
  {
    id: "polaroid",
    patch: {
      brightness: 110,
      contrast: 95,
      saturation: 88,
      warmth: 24,
      exposure: 12,
      fade: 26,
      sharpen: 6,
      clarity: 8,
      depthTexture: 20,
      blur: 0,
      vignette: 22,
      grain: 16,
      grayscale: 0,
      sepia: 14,
    },
  },
  {
    id: "cyberpunk",
    patch: {
      brightness: 98,
      contrast: 145,
      saturation: 160,
      warmth: -30,
      exposure: -2,
      fade: 8,
      sharpen: 35,
      clarity: 40,
      depthTexture: 18,
      blur: 0,
      vignette: 38,
      grain: 10,
      grayscale: 0,
      sepia: 0,
    },
  },
  {
    id: "noir-velvet",
    patch: {
      brightness: 95,
      contrast: 150,
      saturation: 0,
      warmth: 0,
      exposure: -4,
      fade: 16,
      sharpen: 32,
      clarity: 42,
      depthTexture: 22,
      blur: 0,
      vignette: 45,
      grain: 20,
      grayscale: 100,
      sepia: 0,
    },
  },
  {
    id: "kodachrome",
    patch: {
      brightness: 105,
      contrast: 132,
      saturation: 140,
      warmth: 20,
      exposure: 6,
      fade: 6,
      sharpen: 22,
      clarity: 28,
      depthTexture: 12,
      blur: 0,
      vignette: 24,
      grain: 5,
      grayscale: 0,
      sepia: 0,
    },
  },
  {
    id: "super8",
    patch: {
      brightness: 108,
      contrast: 105,
      saturation: 92,
      warmth: 38,
      exposure: 10,
      fade: 32,
      sharpen: 4,
      clarity: 5,
      depthTexture: 25,
      blur: 0,
      vignette: 32,
      grain: 35,
      grayscale: 0,
      sepia: 24,
    },
  },
];

export const BORDER_COLOR_SWATCHES = [
  "#111214",
  "#FFFFFF",
  "#F4EFE6",
  "#262930",
  "#F2B705",
];

export const WATERMARK_COLOR_SWATCHES = ["#FFFFFF", "#111214", "#F2B705"];

export interface SupportedVideoFormat {
  mimeType: string;
  label: string;
  ext: string;
}

export function getSupportedVideoFormats(): SupportedVideoFormat[] {
  if (typeof MediaRecorder === "undefined" || typeof MediaRecorder.isTypeSupported !== "function") {
    return [];
  }
  const candidates: SupportedVideoFormat[] = [
    { mimeType: "video/webm;codecs=vp9,opus", label: "WebM (VP9)", ext: "webm" },
    { mimeType: "video/webm;codecs=vp8,opus", label: "WebM (VP8)", ext: "webm" },
    { mimeType: "video/webm", label: "WebM", ext: "webm" },
    { mimeType: "video/mp4;codecs=avc1.42E01E,mp4a.40.2", label: "MP4 (H.264)", ext: "mp4" },
    { mimeType: "video/mp4", label: "MP4", ext: "mp4" },
  ];
  const supported = candidates.filter((c) => {
    try {
      return MediaRecorder.isTypeSupported(c.mimeType);
    } catch {
      return false;
    }
  });
  // Keep one clean WebM and one clean MP4 option if multiple codecs match
  const seenExt = new Set<string>();
  return supported.filter((c) => {
    if (seenExt.has(c.ext)) return false;
    seenExt.add(c.ext);
    return true;
  });
}

export function getAspectRatioNumeric(preset: CropAspectPreset): number | null {
  switch (preset) {
    case "1:1":
      return 1;
    case "4:3":
      return 4 / 3;
    case "16:9":
      return 16 / 9;
    case "9:16":
      return 9 / 16;
    case "3:2":
      return 3 / 2;
    case "4:5":
      return 4 / 5;
    case "original":
    default:
      return null;
  }
}

export function computeEffectiveSourceSize(
  srcW: number,
  srcH: number,
  rotateDeg: 0 | 90 | 180 | 270,
  cropAspect: CropAspectPreset
): { cropX: number; cropY: number; cropW: number; cropH: number; rotatedW: number; rotatedH: number } {
  const isQuarter = rotateDeg === 90 || rotateDeg === 270;
  const rotatedW = isQuarter ? srcH : srcW;
  const rotatedH = isQuarter ? srcW : srcH;

  const targetAspect = getAspectRatioNumeric(cropAspect);
  if (!targetAspect || rotatedW <= 0 || rotatedH <= 0) {
    return { cropX: 0, cropY: 0, cropW: rotatedW, cropH: rotatedH, rotatedW, rotatedH };
  }

  const currentAspect = rotatedW / rotatedH;
  if (Math.abs(currentAspect - targetAspect) < 0.005) {
    return { cropX: 0, cropY: 0, cropW: rotatedW, cropH: rotatedH, rotatedW, rotatedH };
  }

  let cropW = rotatedW;
  let cropH = rotatedH;
  if (currentAspect > targetAspect) {
    cropW = Math.round(rotatedH * targetAspect);
  } else {
    cropH = Math.round(rotatedW / targetAspect);
  }
  const cropX = Math.floor((rotatedW - cropW) / 2);
  const cropY = Math.floor((rotatedH - cropH) / 2);
  return { cropX, cropY, cropW, cropH, rotatedW, rotatedH };
}

export function makeEvenDimension(val: number): number {
  const rounded = Math.max(2, Math.round(val));
  return rounded % 2 === 0 ? rounded : rounded + 1;
}

export function computeScaledDimensions(
  baseW: number,
  baseH: number,
  maxEdge: number | null,
  forceEven = false
): { width: number; height: number } {
  if (!baseW || !baseH) return { width: 1280, height: 720 };
  if (!maxEdge || Math.max(baseW, baseH) <= maxEdge) {
    return {
      width: forceEven ? makeEvenDimension(baseW) : Math.round(baseW),
      height: forceEven ? makeEvenDimension(baseH) : Math.round(baseH),
    };
  }
  const scale = maxEdge / Math.max(baseW, baseH);
  const w = baseW * scale;
  const h = baseH * scale;
  return {
    width: forceEven ? makeEvenDimension(w) : Math.max(1, Math.round(w)),
    height: forceEven ? makeEvenDimension(h) : Math.max(1, Math.round(h)),
  };
}

export function buildCssFilterString(params: EditorParams): string {
  const effectiveBrightness = Math.max(20, params.brightness + params.exposure * 0.75);
  const parts = [
    `brightness(${effectiveBrightness.toFixed(1)}%)`,
    `contrast(${params.contrast}%)`,
    `saturate(${params.saturation}%)`,
  ];
  if (params.grayscale > 0) parts.push(`grayscale(${params.grayscale}%)`);
  if (params.sepia > 0) parts.push(`sepia(${params.sepia}%)`);
  if (params.blur > 0) parts.push(`blur(${params.blur.toFixed(1)}px)`);
  return parts.join(" ");
}

function applySharpenConvolution(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  amount: number
): void {
  if (amount <= 0 || w < 3 || h < 3) return;
  // Cap pixel count so very large images remain responsive
  if (w * h > 4096 * 4096) return;
  const strength = (amount / 100) * 0.85;
  const src = ctx.getImageData(x, y, w, h);
  const dst = ctx.createImageData(w, h);
  const s = src.data;
  const d = dst.data;
  const center = 1 + 4 * strength;
  const neighbor = -strength;

  for (let row = 0; row < h; row += 1) {
    for (let col = 0; col < w; col += 1) {
      const idx = (row * w + col) * 4;
      if (row === 0 || row === h - 1 || col === 0 || col === w - 1) {
        d[idx] = s[idx];
        d[idx + 1] = s[idx + 1];
        d[idx + 2] = s[idx + 2];
        d[idx + 3] = s[idx + 3];
        continue;
      }
      const up = idx - w * 4;
      const down = idx + w * 4;
      const left = idx - 4;
      const right = idx + 4;
      for (let c = 0; c < 3; c += 1) {
        const val =
          s[idx + c] * center +
          (s[up + c] + s[down + c] + s[left + c] + s[right + c]) * neighbor;
        d[idx + c] = val < 0 ? 0 : val > 255 ? 255 : val;
      }
      d[idx + 3] = s[idx + 3];
    }
  }
  ctx.putImageData(dst, x, y);
}

function applyFilmGrain(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  amount: number
): void {
  if (amount <= 0 || w < 2 || h < 2) return;
  const img = ctx.getImageData(x, y, w, h);
  const data = img.data;
  const amp = (amount / 50) * 28;
  // Deterministic lightweight LCG noise so slider drags don't strobe wildly
  let seed = 1337;
  for (let i = 0; i < data.length; i += 4) {
    seed = (seed * 16807) % 2147483647;
    const n = ((seed / 2147483647) - 0.5) * 2 * amp;
    data[i] = Math.min(255, Math.max(0, data[i] + n));
    data[i + 1] = Math.min(255, Math.max(0, data[i + 1] + n));
    data[i + 2] = Math.min(255, Math.max(0, data[i + 2] + n));
  }
  ctx.putImageData(img, x, y);
}

export interface RenderFrameOptions {
  allowExpensiveEffects: boolean; // sharpen + grain (enabled for images, skipped during real-time video)
  bypassFilters?: boolean;        // used for Before/After original comparison
}

export function renderEditedFrame(
  ctx: CanvasRenderingContext2D,
  source: CanvasImageSource,
  srcW: number,
  srcH: number,
  params: EditorParams,
  outW: number,
  outH: number,
  options: RenderFrameOptions
): void {
  ctx.save();
  ctx.clearRect(0, 0, outW, outH);

  const bypass = Boolean(options.bypassFilters);
  const { cropX, cropY, cropW, cropH, rotatedW, rotatedH } = computeEffectiveSourceSize(
    srcW,
    srcH,
    bypass ? 0 : params.rotateDeg,
    bypass ? "original" : params.cropAspect
  );

  // Border framing scaled cleanly to output dimensions
  const borderRatio = bypass ? 0 : params.borderWidth / 1000;
  const borderPx = Math.round(Math.min(outW, outH) * borderRatio);
  if (borderPx > 0) {
    ctx.fillStyle = params.borderColor;
    ctx.fillRect(0, 0, outW, outH);
  }

  const innerX = borderPx;
  const innerY = borderPx;
  const innerW = Math.max(1, outW - borderPx * 2);
  const innerH = Math.max(1, outH - borderPx * 2);

  // Clip inner frame
  ctx.save();
  ctx.beginPath();
  ctx.rect(innerX, innerY, innerW, innerH);
  ctx.clip();

  // Compute source-rotated canvas coordinates so rotation, flip, and crop compose identically
  const rotCanvas = document.createElement("canvas");
  rotCanvas.width = Math.max(1, Math.round(rotatedW));
  rotCanvas.height = Math.max(1, Math.round(rotatedH));
  const rCtx = rotCanvas.getContext("2d");
  if (rCtx) {
    rCtx.save();
    rCtx.translate(rotCanvas.width / 2, rotCanvas.height / 2);
    if (!bypass) {
      rCtx.rotate((params.rotateDeg * Math.PI) / 180);
      rCtx.scale(params.flipH ? -1 : 1, params.flipV ? -1 : 1);
    }
    rCtx.drawImage(source, -srcW / 2, -srcH / 2, srcW, srcH);
    rCtx.restore();

    ctx.filter = bypass ? "none" : buildCssFilterString(params);
    ctx.drawImage(rotCanvas, cropX, cropY, cropW, cropH, innerX, innerY, innerW, innerH);
    ctx.filter = "none";
  }

  if (!bypass) {
    // Expensive per-pixel effects (sharpen + grain)
    if (options.allowExpensiveEffects && params.sharpen > 0) {
      applySharpenConvolution(ctx, innerX, innerY, innerW, innerH, params.sharpen);
    }
    if (options.allowExpensiveEffects && params.grain > 0) {
      applyFilmGrain(ctx, innerX, innerY, innerW, innerH, params.grain);
    }

    // Warmth / temperature tint
    if (params.warmth !== 0) {
      const alpha = Math.min(0.28, (Math.abs(params.warmth) / 50) * 0.24);
      ctx.fillStyle =
        params.warmth > 0
          ? `rgba(255, 166, 64, ${alpha.toFixed(3)})`
          : `rgba(74, 152, 255, ${alpha.toFixed(3)})`;
      ctx.globalCompositeOperation = "soft-light";
      ctx.fillRect(innerX, innerY, innerW, innerH);
      ctx.globalCompositeOperation = "source-over";
    }

    // Matte fade
    if (params.fade > 0) {
      const fadeAlpha = (params.fade / 50) * 0.26;
      ctx.fillStyle = `rgba(38, 40, 48, ${fadeAlpha.toFixed(3)})`;
      ctx.globalCompositeOperation = "lighten";
      ctx.fillRect(innerX, innerY, innerW, innerH);
      ctx.globalCompositeOperation = "source-over";
    }

    // Vignette radial gradient
    if (params.vignette > 0) {
      const cx = innerX + innerW / 2;
      const cy = innerY + innerH / 2;
      const outerR = Math.hypot(innerW, innerH) * 0.62;
      const innerR = outerR * 0.42;
      const grad = ctx.createRadialGradient(cx, cy, innerR, cx, cy, outerR);
      grad.addColorStop(0, "rgba(0,0,0,0)");
      grad.addColorStop(1, `rgba(0,0,0,${((params.vignette / 100) * 0.78).toFixed(3)})`);
      ctx.fillStyle = grad;
      ctx.fillRect(innerX, innerY, innerW, innerH);
    }

    // Watermark / caption text
    const trimmedText = params.watermarkText.trim();
    if (trimmedText) {
      const scaleFactor = Math.max(innerW, innerH) / 1000;
      const fontSize = Math.max(12, Math.round(params.watermarkSize * scaleFactor));
      const padding = Math.max(12, Math.round(fontSize * 0.85));
      ctx.save();
      ctx.font = `600 ${fontSize}px "Plus Jakarta Sans", "DM Sans", sans-serif`;
      ctx.globalAlpha = Math.max(0.05, Math.min(1, params.watermarkOpacity / 100));
      ctx.fillStyle = params.watermarkColor;
      ctx.shadowColor =
        params.watermarkColor === "#111214" ? "rgba(255,255,255,0.45)" : "rgba(0,0,0,0.65)";
      ctx.shadowBlur = Math.max(2, fontSize * 0.25);
      ctx.shadowOffsetY = Math.max(1, fontSize * 0.06);

      let tx = innerX + innerW - padding;
      let ty = innerY + innerH - padding;
      ctx.textAlign = "right";
      ctx.textBaseline = "bottom";

      if (params.watermarkPosition === "bl") {
        tx = innerX + padding;
        ctx.textAlign = "left";
      } else if (params.watermarkPosition === "tr") {
        ty = innerY + padding;
        ctx.textBaseline = "top";
      } else if (params.watermarkPosition === "tl") {
        tx = innerX + padding;
        ty = innerY + padding;
        ctx.textAlign = "left";
        ctx.textBaseline = "top";
      } else if (params.watermarkPosition === "center") {
        tx = innerX + innerW / 2;
        ty = innerY + innerH / 2;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
      }

      ctx.fillText(trimmedText, tx, ty, innerW - padding * 2);
      ctx.restore();
    }
  }

  ctx.restore();
  ctx.restore();
}

export function buildOutputFileName(baseName: string, suffix: string, mimeType: string): string {
  const cleanedBase = baseName
    .replace(/^.*[\\/]/, "")
    .replace(/\.[^.]+$/, "")
    .replace(/[^a-zA-Z0-9._-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 64) || "folio-media";

  const ext = mimeType.includes("png")
    ? "png"
    : mimeType.includes("webp")
      ? "webp"
      : mimeType.includes("mp4")
        ? "mp4"
        : mimeType.includes("webm")
          ? "webm"
          : "jpg";

  return `${cleanedBase}-${suffix}.${ext}`;
}

export async function exportEditedImage(
  image: HTMLImageElement,
  params: EditorParams,
  format: ImageExportFormat,
  quality: number,
  outW: number,
  outH: number,
  baseFileName: string
): Promise<{ blob: Blob; fileName: string; width: number; height: number }> {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(outW));
  canvas.height = Math.max(1, Math.round(outH));
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas context unavailable.");

  renderEditedFrame(ctx, image, image.naturalWidth, image.naturalHeight, params, canvas.width, canvas.height, {
    allowExpensiveEffects: true,
  });

  const q = format === "image/png" ? undefined : Math.max(0.1, Math.min(1, quality / 100));
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => {
        if (b) resolve(b);
        else reject(new Error("Could not encode output image."));
      },
      format,
      q
    );
  });

  return {
    blob,
    fileName: buildOutputFileName(baseFileName, "edited", format),
    width: canvas.width,
    height: canvas.height,
  };
}

export interface VideoConversionOptions {
  mimeType: string;
  outW: number;
  outH: number;
  fps: number;
  bitrateBps: number;
  trimStartSec: number;
  trimEndSec: number;
  keepAudio: boolean;
  baseFileName: string;
  onProgress: (ratio: number) => void;
  signal: AbortSignal;
}

export async function convertEditedVideo(
  videoUrl: string,
  params: EditorParams,
  options: VideoConversionOptions
): Promise<{ blob: Blob; fileName: string; width: number; height: number; durationSec: number }> {
  if (typeof MediaRecorder === "undefined") {
    throw new Error("MediaRecorder is not supported in this browser.");
  }

  const video = document.createElement("video");
  video.src = videoUrl;
  video.playsInline = true;
  video.muted = !options.keepAudio;
  video.crossOrigin = "anonymous";

  await new Promise<void>((resolve, reject) => {
    video.onloadedmetadata = () => resolve();
    video.onerror = () => reject(new Error("Could not load video for conversion."));
  });

  const duration = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 0;
  const startSec = Math.max(0, Math.min(options.trimStartSec, Math.max(0, duration - 0.1)));
  const endSec =
    duration > 0
      ? Math.max(startSec + 0.1, Math.min(options.trimEndSec, duration))
      : options.trimEndSec;
  const span = Math.max(0.1, endSec - startSec);

  const canvas = document.createElement("canvas");
  canvas.width = makeEvenDimension(options.outW);
  canvas.height = makeEvenDimension(options.outH);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas context unavailable.");

  const canvasStream = canvas.captureStream(options.fps);
  const combinedTracks: MediaStreamTrack[] = [...canvasStream.getVideoTracks()];

  if (options.keepAudio) {
    const captureFn =
      (video as HTMLVideoElement & { captureStream?: () => MediaStream; mozCaptureStream?: () => MediaStream })
        .captureStream ??
      (video as HTMLVideoElement & { mozCaptureStream?: () => MediaStream }).mozCaptureStream;
    if (typeof captureFn === "function") {
      try {
        const audioStream = captureFn.call(video);
        for (const track of audioStream.getAudioTracks()) {
          combinedTracks.push(track);
        }
      } catch {
        // Proceed without audio track if browser disallows capture
      }
    }
  }

  const combinedStream = new MediaStream(combinedTracks);
  const recorder = new MediaRecorder(combinedStream, {
    mimeType: options.mimeType,
    videoBitsPerSecond: options.bitrateBps,
  });

  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) chunks.push(ev.data);
  };

  video.currentTime = startSec;
  await new Promise<void>((resolve) => {
    video.onseeked = () => resolve();
    window.setTimeout(resolve, 250);
  });

  let rafId = 0;
  let stopped = false;

  const drawLoop = () => {
    if (stopped) return;
    renderEditedFrame(ctx, video, video.videoWidth, video.videoHeight, params, canvas.width, canvas.height, {
      allowExpensiveEffects: false,
    });
    const progress = Math.max(0, Math.min(1, (video.currentTime - startSec) / span));
    options.onProgress(progress);

    if (video.currentTime >= endSec || video.ended) {
      stopped = true;
      video.pause();
      if (recorder.state !== "inactive") recorder.stop();
      return;
    }
    rafId = requestAnimationFrame(drawLoop);
  };

  return new Promise((resolve, reject) => {
    const onAbort = () => {
      stopped = true;
      cancelAnimationFrame(rafId);
      video.pause();
      if (recorder.state !== "inactive") {
        recorder.stop();
      }
      reject(new DOMException("Conversion cancelled", "AbortError"));
    };

    options.signal.addEventListener("abort", onAbort, { once: true });

    recorder.onerror = () => {
      stopped = true;
      cancelAnimationFrame(rafId);
      options.signal.removeEventListener("abort", onAbort);
      reject(new Error("Video encoding failed."));
    };

    recorder.onstop = () => {
      stopped = true;
      cancelAnimationFrame(rafId);
      options.signal.removeEventListener("abort", onAbort);
      for (const track of canvasStream.getTracks()) track.stop();
      if (options.signal.aborted) return;
      options.onProgress(1);
      const blob = new Blob(chunks, { type: options.mimeType.split(";")[0] });
      resolve({
        blob,
        fileName: buildOutputFileName(options.baseFileName, "converted", options.mimeType),
        width: canvas.width,
        height: canvas.height,
        durationSec: Number(span.toFixed(1)),
      });
    };

    recorder.start(150);
    video
      .play()
      .then(() => {
        rafId = requestAnimationFrame(drawLoop);
      })
      .catch((err) => {
        stopped = true;
        cancelAnimationFrame(rafId);
        options.signal.removeEventListener("abort", onAbort);
        if (recorder.state !== "inactive") recorder.stop();
        reject(err instanceof Error ? err : new Error("Could not start video playback."));
      });
  });
}
