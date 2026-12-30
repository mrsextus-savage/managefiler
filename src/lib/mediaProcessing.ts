const THUMB_MAX_EDGE = 512;
const THUMB_JPEG_QUALITY = 0.82;

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  const idx = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  const value = bytes / Math.pow(1024, idx);
  return `${value >= 10 || idx === 0 ? value.toFixed(0) : value.toFixed(1)} ${units[idx]}`;
}

export function formatDuration(seconds: number | null): string {
  if (seconds === null || !Number.isFinite(seconds) || seconds < 0) return "0:00";
  const total = Math.round(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

export function formatShortDate(timestamp: number): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(timestamp));
}

export function formatMatchPercent(score: number): string {
  return `${Math.round(Math.max(0, Math.min(1, score)) * 100)}%`;
}

export function titleFromFileName(fileName: string): string {
  const withoutExt = fileName.replace(/\.[^/.]+$/, "");
  const cleaned = withoutExt.replace(/[_-]+/g, " ").replace(/\s+/g, " ").trim();
  if (!cleaned) return "Untitled Media";
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
}

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") resolve(reader.result);
      else reject(new Error("Could not convert blob to data URL."));
    };
    reader.onerror = () => reject(reader.error ?? new Error("Failed reading blob."));
    reader.readAsDataURL(blob);
  });
}

export async function dataUrlToBlob(dataUrl: string): Promise<Blob> {
  const res = await fetch(dataUrl);
  return res.blob();
}

function drawScaledToJpegBlob(
  source: CanvasImageSource,
  sourceWidth: number,
  sourceHeight: number
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const maxDim = Math.max(sourceWidth, sourceHeight, 1);
    const scale = maxDim > THUMB_MAX_EDGE ? THUMB_MAX_EDGE / maxDim : 1;
    const width = Math.max(1, Math.round(sourceWidth * scale));
    const height = Math.max(1, Math.round(sourceHeight * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      reject(new Error("Canvas 2D context is unavailable."));
      return;
    }
    ctx.fillStyle = "#111214";
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(source, 0, 0, width, height);
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error("Failed to encode thumbnail JPEG."));
      },
      "image/jpeg",
      THUMB_JPEG_QUALITY
    );
  });
}

export interface ProcessedMediaAsset {
  blob: Blob;
  thumbBlob: Blob;
  width: number;
  height: number;
  durationSec: number | null;
  mimeType: string;
}

export async function processImageBlob(blob: Blob): Promise<ProcessedMediaAsset> {
  const objectUrl = URL.createObjectURL(blob);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.decoding = "async";
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Could not decode image file."));
      el.src = objectUrl;
    });

    const width = img.naturalWidth || 1200;
    const height = img.naturalHeight || 900;
    const thumbBlob = await drawScaledToJpegBlob(img, width, height);

    return {
      blob,
      thumbBlob,
      width,
      height,
      durationSec: null,
      mimeType: blob.type || "image/jpeg",
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export async function processVideoBlob(blob: Blob): Promise<ProcessedMediaAsset> {
  const objectUrl = URL.createObjectURL(blob);
  try {
    const video = document.createElement("video");
    video.muted = true;
    video.playsInline = true;
    video.preload = "metadata";
    video.src = objectUrl;

    await new Promise<void>((resolve, reject) => {
      const timer = window.setTimeout(() => reject(new Error("Timed out reading video metadata.")), 10000);
      video.onloadedmetadata = () => {
        window.clearTimeout(timer);
        resolve();
      };
      video.onerror = () => {
        window.clearTimeout(timer);
        reject(new Error("Unsupported or unreadable video format."));
      };
    });

    const durationSec = Number.isFinite(video.duration) ? video.duration : 0;
    const targetTime = durationSec > 0 ? Math.min(Math.max(durationSec * 0.1, 0.2), Math.max(durationSec - 0.1, 0)) : 0;

    await new Promise<void>((resolve) => {
      const timer = window.setTimeout(() => resolve(), 3000);
      const handleSeeked = () => {
        window.clearTimeout(timer);
        video.removeEventListener("seeked", handleSeeked);
        resolve();
      };
      video.addEventListener("seeked", handleSeeked);
      try {
        video.currentTime = targetTime;
      } catch {
        window.clearTimeout(timer);
        resolve();
      }
    });

    const width = video.videoWidth || 1280;
    const height = video.videoHeight || 720;
    const thumbBlob = await drawScaledToJpegBlob(video, width, height);

    return {
      blob,
      thumbBlob,
      width,
      height,
      durationSec,
      mimeType: blob.type || "video/mp4",
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function safeSrc(url?: string | null): string | undefined {
  return url && url.length > 0 ? url : undefined;
}
