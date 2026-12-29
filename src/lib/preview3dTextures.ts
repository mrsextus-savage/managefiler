import * as THREE from "three";

export interface ProceduralSurfaceTextures {
  brushedBump: THREE.CanvasTexture;
  brushedRoughness: THREE.CanvasTexture;
  plinthBump: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  stageRingMap: THREE.CanvasTexture;
  fallbackArtwork: THREE.CanvasTexture;
  dispose: () => void;
}

/**
 * Generates 100% procedural surface bump, roughness, contact-shadow, stage-ring,
 * and fallback artwork textures using HTML5 2D canvas. Zero external URLs / 404s.
 */
export function createProceduralSurfaceTextures(
  maxAnisotropy: number
): ProceduralSurfaceTextures {
  const aniso = Math.max(1, Math.min(maxAnisotropy, 16));

  // 1. Anisotropic brushed metal bump & roughness pair (linear data space)
  const brushedCanvas = document.createElement("canvas");
  brushedCanvas.width = 256;
  brushedCanvas.height = 256;
  const bCtx = brushedCanvas.getContext("2d")!;
  bCtx.fillStyle = "#808080";
  bCtx.fillRect(0, 0, 256, 256);

  // Deterministic pseudo-random streaks for brushed anodized grain
  let seed = 1337;
  const nextRand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let y = 0; y < 256; y++) {
    const tone = Math.floor(110 + nextRand() * 38);
    bCtx.fillStyle = `rgb(${tone},${tone},${tone})`;
    bCtx.fillRect(0, y, 256, 1);
    if (nextRand() > 0.65) {
      const fine = Math.floor(96 + nextRand() * 64);
      bCtx.fillStyle = `rgba(${fine},${fine},${fine},0.35)`;
      bCtx.fillRect(Math.floor(nextRand() * 256), y, Math.floor(30 + nextRand() * 140), 1);
    }
  }

  const brushedBump = new THREE.CanvasTexture(brushedCanvas);
  brushedBump.wrapS = THREE.RepeatWrapping;
  brushedBump.wrapT = THREE.RepeatWrapping;
  brushedBump.repeat.set(3, 3);
  brushedBump.anisotropy = aniso;

  const brushedRoughness = new THREE.CanvasTexture(brushedCanvas);
  brushedRoughness.wrapS = THREE.RepeatWrapping;
  brushedRoughness.wrapT = THREE.RepeatWrapping;
  brushedRoughness.repeat.set(2, 2);
  brushedRoughness.anisotropy = aniso;

  // 2. Matte mineral stone / gallery plinth micro-grain bump
  const plinthCanvas = document.createElement("canvas");
  plinthCanvas.width = 256;
  plinthCanvas.height = 256;
  const pCtx = plinthCanvas.getContext("2d")!;
  const pImg = pCtx.createImageData(256, 256);
  for (let i = 0; i < pImg.data.length; i += 4) {
    const v = Math.floor(112 + nextRand() * 32);
    pImg.data[i] = v;
    pImg.data[i + 1] = v;
    pImg.data[i + 2] = v;
    pImg.data[i + 3] = 255;
  }
  pCtx.putImageData(pImg, 0, 0);

  const plinthBump = new THREE.CanvasTexture(plinthCanvas);
  plinthBump.wrapS = THREE.RepeatWrapping;
  plinthBump.wrapT = THREE.RepeatWrapping;
  plinthBump.repeat.set(4, 4);
  plinthBump.anisotropy = aniso;

  // 3. Soft radial contact shadow disc for grounding
  const shadowCanvas = document.createElement("canvas");
  shadowCanvas.width = 256;
  shadowCanvas.height = 256;
  const sCtx = shadowCanvas.getContext("2d")!;
  const sGrad = sCtx.createRadialGradient(128, 128, 12, 128, 128, 124);
  sGrad.addColorStop(0.0, "rgba(0, 0, 0, 0.85)");
  sGrad.addColorStop(0.38, "rgba(0, 0, 0, 0.55)");
  sGrad.addColorStop(0.72, "rgba(0, 0, 0, 0.16)");
  sGrad.addColorStop(1.0, "rgba(0, 0, 0, 0.0)");
  sCtx.fillStyle = sGrad;
  sCtx.fillRect(0, 0, 256, 256);

  const contactShadow = new THREE.CanvasTexture(shadowCanvas);
  contactShadow.colorSpace = THREE.SRGBColorSpace;
  contactShadow.anisotropy = aniso;

  // 4. Subtle architectural calibration stage ring (sRGB alpha graphic)
  const ringCanvas = document.createElement("canvas");
  ringCanvas.width = 512;
  ringCanvas.height = 512;
  const rCtx = ringCanvas.getContext("2d")!;
  rCtx.clearRect(0, 0, 512, 512);
  rCtx.strokeStyle = "rgba(255, 255, 255, 0.12)";
  rCtx.lineWidth = 1.5;
  rCtx.beginPath();
  rCtx.arc(256, 256, 228, 0, Math.PI * 2);
  rCtx.stroke();

  rCtx.strokeStyle = "rgba(242, 183, 5, 0.24)";
  rCtx.lineWidth = 1.25;
  rCtx.beginPath();
  rCtx.arc(256, 256, 174, 0, Math.PI * 2);
  rCtx.stroke();

  // Subtle compass degree ticks around outer perimeter
  for (let i = 0; i < 72; i++) {
    const angle = (i / 72) * Math.PI * 2;
    const major = i % 6 === 0;
    const rInner = major ? 216 : 222;
    const rOuter = 228;
    rCtx.strokeStyle = major ? "rgba(242, 183, 5, 0.34)" : "rgba(255, 255, 255, 0.12)";
    rCtx.lineWidth = major ? 1.6 : 1;
    rCtx.beginPath();
    rCtx.moveTo(256 + Math.cos(angle) * rInner, 256 + Math.sin(angle) * rInner);
    rCtx.lineTo(256 + Math.cos(angle) * rOuter, 256 + Math.sin(angle) * rOuter);
    rCtx.stroke();
  }

  const stageRingMap = new THREE.CanvasTexture(ringCanvas);
  stageRingMap.colorSpace = THREE.SRGBColorSpace;
  stageRingMap.anisotropy = aniso;

  // 5. Fallback obsidian studio artwork texture (shown immediately while photo loads)
  const artCanvas = document.createElement("canvas");
  artCanvas.width = 512;
  artCanvas.height = 512;
  const aCtx = artCanvas.getContext("2d")!;
  const aGrad = aCtx.createLinearGradient(0, 0, 512, 512);
  aGrad.addColorStop(0, "#1c1f26");
  aGrad.addColorStop(0.5, "#121418");
  aGrad.addColorStop(1, "#2a2d36");
  aCtx.fillStyle = aGrad;
  aCtx.fillRect(0, 0, 512, 512);

  // Subtle sculptural rim arc accent
  const rimGrad = aCtx.createRadialGradient(340, 140, 16, 256, 256, 260);
  rimGrad.addColorStop(0, "rgba(255,255,255,0.22)");
  rimGrad.addColorStop(0.45, "rgba(180,190,210,0.06)");
  rimGrad.addColorStop(1, "rgba(0,0,0,0)");
  aCtx.fillStyle = rimGrad;
  aCtx.fillRect(0, 0, 512, 512);

  const fallbackArtwork = new THREE.CanvasTexture(artCanvas);
  fallbackArtwork.colorSpace = THREE.SRGBColorSpace;
  fallbackArtwork.anisotropy = aniso;

  return {
    brushedBump,
    brushedRoughness,
    plinthBump,
    contactShadow,
    stageRingMap,
    fallbackArtwork,
    dispose: () => {
      brushedBump.dispose();
      brushedRoughness.dispose();
      plinthBump.dispose();
      contactShadow.dispose();
      stageRingMap.dispose();
      fallbackArtwork.dispose();
    },
  };
}

/**
 * Loads an image URL or blob URL into a crisp SRGB Three.js texture with cover-crop
 * canvas framing so any aspect ratio looks clean and unstretched on 3D forms.
 */
export function loadImageToCanvasTexture(
  url: string,
  maxAnisotropy: number,
  targetAspect = 1
): Promise<THREE.CanvasTexture> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      const size = 1024;
      const canvasW = targetAspect >= 1 ? size : Math.round(size * targetAspect);
      const canvasH = targetAspect >= 1 ? Math.round(size / targetAspect) : size;
      const canvas = document.createElement("canvas");
      canvas.width = canvasW;
      canvas.height = canvasH;
      const ctx = canvas.getContext("2d")!;

      ctx.fillStyle = "#111214";
      ctx.fillRect(0, 0, canvasW, canvasH);

      const srcAspect = img.naturalWidth / Math.max(1, img.naturalHeight);
      const dstAspect = canvasW / Math.max(1, canvasH);

      let drawW = canvasW;
      let drawH = canvasH;
      let drawX = 0;
      let drawY = 0;

      if (srcAspect > dstAspect) {
        drawH = canvasH;
        drawW = drawH * srcAspect;
        drawX = (canvasW - drawW) / 2;
      } else {
        drawW = canvasW;
        drawH = drawW / srcAspect;
        drawY = (canvasH - drawH) / 2;
      }

      ctx.drawImage(img, drawX, drawY, drawW, drawH);

      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = Math.max(1, Math.min(maxAnisotropy, 16));
      tex.needsUpdate = true;
      resolve(tex);
    };
    img.onerror = () => reject(new Error(`Failed to load texture image: ${url}`));
    img.src = url;
  });
}
