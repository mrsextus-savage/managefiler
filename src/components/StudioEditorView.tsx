import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent } from "react";
import {
  AlertCircle,
  Check,
  Columns2,
  Download,
  Film,
  FlipHorizontal2,
  FlipVertical2,
  FolderPlus,
  Image as ImageIcon,
  Link2,
  Loader2,
  Palette,
  RotateCcw,
  RotateCw,
  SlidersHorizontal,
  Sparkles,
  Unlink2,
  Upload,
  Wand2,
} from "lucide-react";
import { useI18n } from "../lib/i18n";
import { safeSrc } from "../lib/mediaProcessing";
import {
  BORDER_COLOR_SWATCHES,
  buildCssFilterString,
  computeEffectiveSourceSize,
  computeScaledDimensions,
  convertEditedVideo,
  DEFAULT_EDITOR_PARAMS,
  EDITOR_PRESETS,
  exportEditedImage,
  getSupportedVideoFormats,
  makeEvenDimension,
  renderEditedFrame,
  WATERMARK_COLOR_SWATCHES,
  type CropAspectPreset,
  type EditorParams,
  type ImageExportFormat,
  type WatermarkPosition,
} from "../lib/mediaEditor";
import { formatBytes, formatDuration } from "../lib/mediaProcessing";
import type { MediaItem } from "../types/media";
import { AnimatePhotoPanel } from "./AnimatePhotoPanel";

interface StudioEditorViewProps {
  items: MediaItem[];
  activeId: string | null;
  thumbnailUrls: Map<string, string>;
  loadSourceBlob: (item: MediaItem) => Promise<Blob | null>;
  onSelectActiveId: (id: string) => void;
  onSaveEditedCopy: (payload: {
    blob: Blob;
    fileName: string;
    title: string;
    mediaType: "image" | "video";
    mimeType: string;
    width: number;
    height: number;
    durationSec: number | null;
    sourceTags: string[];
  }) => Promise<void>;
}

type StudioTab = "enhance" | "design" | "convert" | "animate";
type ResolutionPreset = "original" | "4k" | "1080p" | "hd" | "square1080" | "web800" | "480p" | "custom";

interface LocalMediaState {
  url: string;
  fileName: string;
  title: string;
  mediaType: "image" | "video";
  mimeType: string;
  width: number;
  height: number;
  sizeBytes: number;
  durationSec: number | null;
}

const CROP_OPTIONS: Array<{ id: CropAspectPreset; label: string }> = [
  { id: "original", label: "orig" },
  { id: "1:1", label: "1:1" },
  { id: "4:5", label: "4:5" },
  { id: "4:3", label: "4:3" },
  { id: "3:2", label: "3:2" },
  { id: "16:9", label: "16:9" },
  { id: "9:16", label: "9:16" },
];

function SliderRow({
  label,
  value,
  min,
  max,
  step = 1,
  defaultValue,
  unit = "",
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  defaultValue: number;
  unit?: string;
  onChange: (next: number) => void;
}) {
  const modified = Math.abs(value - defaultValue) > 0.001;
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center justify-between text-[11px]">
        <button
          type="button"
          onClick={() => onChange(defaultValue)}
          title={modified ? `${defaultValue}${unit}` : undefined}
          className={`font-medium transition-colors cursor-pointer ${
            modified ? "text-[#F2F3F5] hover:text-[#F2B705]" : "text-[#9499A3]"
          }`}
        >
          {label}
        </button>
        <span
          className={`font-mono tabular-nums ${
            modified ? "text-[#F2B705]" : "text-[#9499A3]"
          }`}
        >
          {step < 1 ? value.toFixed(1) : value}
          {unit}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="darkroom-range w-full"
      />
    </div>
  );
}

export function StudioEditorView({
  items,
  activeId,
  thumbnailUrls,
  loadSourceBlob,
  onSelectActiveId,
  onSaveEditedCopy,
}: StudioEditorViewProps) {
  const { t } = useI18n();
  const [tab, setTab] = useState<StudioTab>("enhance");
  const [params, setParams] = useState<EditorParams>(DEFAULT_EDITOR_PARAMS);
  const [activePresetId, setActivePresetId] = useState<string>("original");
  const [compareMode, setCompareMode] = useState(false);
  const [splitPct, setSplitPct] = useState(50);

  // Local ad-hoc file override (when user opens file directly from disk)
  const [localMedia, setLocalMedia] = useState<LocalMediaState | null>(null);
  const [sourceUrl, setSourceUrl] = useState<string | null>(null);
  const [loadingSource, setLoadingSource] = useState(false);
  const [sourceDims, setSourceDims] = useState<{ w: number; h: number }>({ w: 0, h: 0 });
  const [videoDuration, setVideoDuration] = useState<number>(0);

  // Image conversion settings
  const [imageFormat, setImageFormat] = useState<ImageExportFormat>("image/jpeg");
  const [imageQuality, setImageQuality] = useState(90);

  // Video conversion settings
  const supportedVideoFormats = useMemo(() => getSupportedVideoFormats(), []);
  const [videoMimeType, setVideoMimeType] = useState<string>(
    () => supportedVideoFormats[0]?.mimeType ?? "video/webm"
  );
  const [videoFps, setVideoFps] = useState<number>(30);
  const [videoBitrate, setVideoBitrate] = useState<number>(4_000_000);
  const [trimStart, setTrimStart] = useState<number>(0);
  const [trimEnd, setTrimEnd] = useState<number>(0);
  const [keepAudio, setKeepAudio] = useState<boolean>(true);

  // Resolution controls (shared)
  const [resPreset, setResPreset] = useState<ResolutionPreset>("original");
  const [lockAspect, setLockAspect] = useState(true);
  const [customW, setCustomW] = useState<number>(1920);
  const [customH, setCustomH] = useState<number>(1080);

  // Export status
  const [exporting, setExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [exportStatus, setExportStatus] = useState<{ kind: "ok" | "err"; text: string } | null>(
    null
  );
  const [lastEstimateBytes, setLastEstimateBytes] = useState<number | null>(null);

  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const originalCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const imageObjRef = useRef<HTMLImageElement | null>(null);
  const localInputRef = useRef<HTMLInputElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const lastLocalUrlRef = useRef<string | null>(null);

  const activeLibraryItem = useMemo(() => {
    if (localMedia) return null;
    if (activeId) return items.find((i) => i.id === activeId) ?? items[0] ?? null;
    return items[0] ?? null;
  }, [activeId, items, localMedia]);

  const effectiveMedia = useMemo(() => {
    if (localMedia) return localMedia;
    if (!activeLibraryItem) return null;
    return {
      url: sourceUrl ?? "",
      fileName: activeLibraryItem.fileName,
      title: activeLibraryItem.title,
      mediaType: activeLibraryItem.mediaType,
      mimeType: activeLibraryItem.mimeType,
      width: sourceDims.w || activeLibraryItem.width,
      height: sourceDims.h || activeLibraryItem.height,
      sizeBytes: activeLibraryItem.sizeBytes,
      durationSec: videoDuration || activeLibraryItem.durationSec,
    };
  }, [activeLibraryItem, localMedia, sourceDims, sourceUrl, videoDuration]);

  // Load source blob URL when switching library item
  useEffect(() => {
    if (localMedia) return;
    if (!activeLibraryItem) {
      setSourceUrl(null);
      return;
    }

    let cancelled = false;
    let createdUrl: string | null = null;
    setLoadingSource(true);
    setExportStatus(null);
    setLastEstimateBytes(null);
    setCompareMode(false);
    imageObjRef.current = null;

    loadSourceBlob(activeLibraryItem)
      .then((blob) => {
        if (cancelled) return;
        if (blob) {
          createdUrl = URL.createObjectURL(blob);
          setSourceUrl(createdUrl);
        } else if (activeLibraryItem.sampleUrl) {
          setSourceUrl(activeLibraryItem.sampleUrl);
        } else {
          setSourceUrl(null);
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingSource(false);
      });

    return () => {
      cancelled = true;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [activeLibraryItem?.id, loadSourceBlob, localMedia]);

  // Cleanup local file object URL on unmount
  useEffect(() => {
    return () => {
      if (lastLocalUrlRef.current) URL.revokeObjectURL(lastLocalUrlRef.current);
      abortRef.current?.abort();
    };
  }, []);

  // Load HTMLImageElement when editing an image
  const [imageReadySeq, setImageReadySeq] = useState(0);
  useEffect(() => {
    if (!effectiveMedia || effectiveMedia.mediaType !== "image" || !effectiveMedia.url) return;
    let cancelled = false;
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      if (cancelled) return;
      imageObjRef.current = img;
      setSourceDims({ w: img.naturalWidth, h: img.naturalHeight });
      setImageReadySeq((s) => s + 1);
    };
    img.src = effectiveMedia.url;
    return () => {
      cancelled = true;
    };
  }, [effectiveMedia?.url, effectiveMedia?.mediaType]);

  // Reset trim bounds when duration updates
  useEffect(() => {
    if (videoDuration > 0) {
      setTrimStart(0);
      setTrimEnd(Number(videoDuration.toFixed(1)));
    }
  }, [videoDuration]);

  // Compute crop-adjusted base aspect & dimensions
  const baseGeometry = useMemo(() => {
    const w = effectiveMedia?.width || 1280;
    const h = effectiveMedia?.height || 720;
    return computeEffectiveSourceSize(w, h, params.rotateDeg, params.cropAspect);
  }, [effectiveMedia?.width, effectiveMedia?.height, params.rotateDeg, params.cropAspect]);

  // Sync custom W/H when switching preset or base geometry changes (unless user chose custom)
  useEffect(() => {
    if (resPreset === "custom") return;
    const isVideo = effectiveMedia?.mediaType === "video";
    let nextDims = { width: baseGeometry.cropW, height: baseGeometry.cropH };
    if (resPreset === "4k") {
      nextDims = computeScaledDimensions(baseGeometry.cropW, baseGeometry.cropH, 3840, isVideo);
    } else if (resPreset === "1080p") {
      nextDims = computeScaledDimensions(baseGeometry.cropW, baseGeometry.cropH, 1920, isVideo);
    } else if (resPreset === "hd") {
      nextDims = computeScaledDimensions(baseGeometry.cropW, baseGeometry.cropH, 1280, isVideo);
    } else if (resPreset === "square1080") {
      nextDims = { width: 1080, height: 1080 };
    } else if (resPreset === "web800") {
      nextDims = computeScaledDimensions(baseGeometry.cropW, baseGeometry.cropH, 800, isVideo);
    } else if (resPreset === "480p") {
      nextDims = computeScaledDimensions(baseGeometry.cropW, baseGeometry.cropH, 854, isVideo);
    } else if (isVideo) {
      nextDims = {
        width: makeEvenDimension(baseGeometry.cropW),
        height: makeEvenDimension(baseGeometry.cropH),
      };
    }
    setCustomW(nextDims.width);
    setCustomH(nextDims.height);
  }, [resPreset, baseGeometry.cropW, baseGeometry.cropH, effectiveMedia?.mediaType]);

  const outputDims = useMemo(() => {
    const isVideo = effectiveMedia?.mediaType === "video";
    const w = Math.max(16, Math.min(8192, Math.round(customW || baseGeometry.cropW || 1280)));
    const h = Math.max(16, Math.min(8192, Math.round(customH || baseGeometry.cropH || 720)));
    return isVideo ? { width: makeEvenDimension(w), height: makeEvenDimension(h) } : { width: w, height: h };
  }, [customW, customH, baseGeometry.cropW, baseGeometry.cropH, effectiveMedia?.mediaType]);

  // Render live preview canvas for images (capped at 1280px max edge for responsive slider drag)
  useEffect(() => {
    if (!effectiveMedia || effectiveMedia.mediaType !== "image") return;
    const img = imageObjRef.current;
    const canvas = previewCanvasRef.current;
    if (!img || !canvas || !img.naturalWidth) return;

    const previewSize = computeScaledDimensions(baseGeometry.cropW, baseGeometry.cropH, 1280, false);
    canvas.width = previewSize.width;
    canvas.height = previewSize.height;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      renderEditedFrame(ctx, img, img.naturalWidth, img.naturalHeight, params, canvas.width, canvas.height, {
        allowExpensiveEffects: true,
      });
    }

    if (compareMode && originalCanvasRef.current) {
      const oCanvas = originalCanvasRef.current;
      const oSize = computeScaledDimensions(img.naturalWidth, img.naturalHeight, 1280, false);
      oCanvas.width = oSize.width;
      oCanvas.height = oSize.height;
      const oCtx = oCanvas.getContext("2d");
      if (oCtx) {
        renderEditedFrame(oCtx, img, img.naturalWidth, img.naturalHeight, params, oCanvas.width, oCanvas.height, {
          allowExpensiveEffects: false,
          bypassFilters: true,
        });
      }
    }
  }, [effectiveMedia?.mediaType, imageReadySeq, params, baseGeometry.cropW, baseGeometry.cropH, compareMode]);

  // Quick size estimate for image conversion tab
  useEffect(() => {
    if (tab !== "convert" || !effectiveMedia || effectiveMedia.mediaType !== "image") return;
    const img = imageObjRef.current;
    if (!img || !img.naturalWidth) return;

    const timer = window.setTimeout(() => {
      const canvas = previewCanvasRef.current;
      if (!canvas) return;
      const q = imageFormat === "image/png" ? undefined : Math.max(0.1, Math.min(1, imageQuality / 100));
      canvas.toBlob(
        (b) => {
          if (!b) return;
          // Scale preview blob size proportionally to actual target resolution
          const previewArea = Math.max(1, canvas.width * canvas.height);
          const targetArea = Math.max(1, outputDims.width * outputDims.height);
          const scale = targetArea / previewArea;
          setLastEstimateBytes(Math.round(b.size * (scale > 1 ? Math.pow(scale, 0.85) : scale)));
        },
        imageFormat,
        q
      );
    }, 180);

    return () => window.clearTimeout(timer);
  }, [tab, effectiveMedia?.mediaType, imageFormat, imageQuality, outputDims.width, outputDims.height, params, imageReadySeq]);

  const updateParam = useCallback(<K extends keyof EditorParams>(key: K, value: EditorParams[K]) => {
    setParams((prev) => ({ ...prev, [key]: value }));
    if (
      key === "brightness" ||
      key === "contrast" ||
      key === "saturation" ||
      key === "warmth" ||
      key === "exposure" ||
      key === "fade" ||
      key === "sharpen" ||
      key === "blur" ||
      key === "vignette" ||
      key === "grain" ||
      key === "grayscale" ||
      key === "sepia"
    ) {
      setActivePresetId("");
    }
  }, []);

  const applyPreset = (presetId: string) => {
    const preset = EDITOR_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setParams((prev) => ({ ...prev, ...preset.patch }));
    setActivePresetId(presetId);
  };

  const resetAll = () => {
    setParams(DEFAULT_EDITOR_PARAMS);
    setActivePresetId("original");
    setResPreset("original");
    setExportStatus(null);
  };

  const handleOpenLocalFile = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    const isVideo = file.type.startsWith("video/");
    const isImage = file.type.startsWith("image/");
    if (!isImage && !isVideo) return;

    if (lastLocalUrlRef.current) URL.revokeObjectURL(lastLocalUrlRef.current);
    const url = URL.createObjectURL(file);
    lastLocalUrlRef.current = url;
    setLocalMedia({
      url,
      fileName: file.name,
      title: file.name.replace(/\.[^.]+$/, ""),
      mediaType: isVideo ? "video" : "image",
      mimeType: file.type,
      width: 0,
      height: 0,
      sizeBytes: file.size,
      durationSec: null,
    });
    setSourceDims({ w: 0, h: 0 });
    setVideoDuration(0);
    setExportStatus(null);
    setLastEstimateBytes(null);
  };

  const handleCustomWidthChange = (raw: number) => {
    const nextW = Math.max(16, Math.min(8192, Math.round(raw || 16)));
    setResPreset("custom");
    setCustomW(nextW);
    if (lockAspect && baseGeometry.cropW > 0 && baseGeometry.cropH > 0) {
      const ratio = baseGeometry.cropH / baseGeometry.cropW;
      setCustomH(Math.max(16, Math.round(nextW * ratio)));
    }
  };

  const handleCustomHeightChange = (raw: number) => {
    const nextH = Math.max(16, Math.min(8192, Math.round(raw || 16)));
    setResPreset("custom");
    setCustomH(nextH);
    if (lockAspect && baseGeometry.cropW > 0 && baseGeometry.cropH > 0) {
      const ratio = baseGeometry.cropW / baseGeometry.cropH;
      setCustomW(Math.max(16, Math.round(nextH * ratio)));
    }
  };

  const triggerDownload = (blob: Blob, fileName: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  };

  const runExport = async (mode: "download" | "library") => {
    if (!effectiveMedia) return;
    setExporting(true);
    setExportProgress(0);
    setExportStatus(null);

    try {
      if (effectiveMedia.mediaType === "image") {
        const img = imageObjRef.current;
        if (!img) throw new Error(t.studioRenderFailed);
        const result = await exportEditedImage(
          img,
          params,
          imageFormat,
          imageQuality,
          outputDims.width,
          outputDims.height,
          effectiveMedia.fileName
        );
        if (mode === "download") {
          triggerDownload(result.blob, result.fileName);
          setExportStatus({ kind: "ok", text: t.studioExportSuccess(result.fileName) });
        } else {
          await onSaveEditedCopy({
            blob: result.blob,
            fileName: result.fileName,
            title: `${effectiveMedia.title} (Edit)`,
            mediaType: "image",
            mimeType: imageFormat,
            width: result.width,
            height: result.height,
            durationSec: null,
            sourceTags: activeLibraryItem?.tags ?? [],
          });
          setExportStatus({ kind: "ok", text: t.studioSavedToLibrary(`${effectiveMedia.title} (Edit)`) });
        }
        setLastEstimateBytes(result.blob.size);
      } else {
        if (supportedVideoFormats.length === 0) {
          throw new Error(t.studioVideoUnsupported);
        }
        const controller = new AbortController();
        abortRef.current = controller;
        const result = await convertEditedVideo(effectiveMedia.url, params, {
          mimeType: videoMimeType,
          outW: outputDims.width,
          outH: outputDims.height,
          fps: videoFps,
          bitrateBps: videoBitrate,
          trimStartSec: trimStart,
          trimEndSec: trimEnd > trimStart ? trimEnd : videoDuration || 30,
          keepAudio,
          baseFileName: effectiveMedia.fileName,
          onProgress: (ratio) => setExportProgress(ratio),
          signal: controller.signal,
        });
        if (mode === "download") {
          triggerDownload(result.blob, result.fileName);
          setExportStatus({ kind: "ok", text: t.studioExportSuccess(result.fileName) });
        } else {
          await onSaveEditedCopy({
            blob: result.blob,
            fileName: result.fileName,
            title: `${effectiveMedia.title} (Edit)`,
            mediaType: "video",
            mimeType: result.blob.type || videoMimeType.split(";")[0],
            width: result.width,
            height: result.height,
            durationSec: result.durationSec,
            sourceTags: activeLibraryItem?.tags ?? [],
          });
          setExportStatus({ kind: "ok", text: t.studioSavedToLibrary(`${effectiveMedia.title} (Edit)`) });
        }
        setLastEstimateBytes(result.blob.size);
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        setExportStatus(null);
      } else {
        setExportStatus({
          kind: "err",
          text: err instanceof Error ? err.message : t.studioRenderFailed,
        });
      }
    } finally {
      abortRef.current = null;
      setExporting(false);
    }
  };

  const presetLabels: Record<string, string> = {
    original: t.studioPresetOriginal,
    auto: t.studioPresetAuto,
    vivid: t.studioPresetVivid,
    moody: t.studioPresetMoody,
    golden: t.studioPresetGolden,
    film: t.studioPresetFilm,
    bw: t.studioPresetBw,
    crisp: t.studioPresetCrisp,
    clarendon: t.studioPresetClarendon,
    gingham: t.studioPresetGingham,
    moon: t.studioPresetMoon,
    lark: t.studioPresetLark,
    juno: t.studioPresetJuno,
    aden: t.studioPresetAden,
    valencia: t.studioPresetValencia,
    "cinematic-teal-orange": t.studioPresetTealOrange,
    technicolor: t.studioPresetTechnicolor,
    polaroid: t.studioPresetPolaroid,
    cyberpunk: t.studioPresetCyberpunk,
    "noir-velvet": t.studioPresetNoir,
    kodachrome: t.studioPresetKodachrome,
    super8: t.studioPresetSuper8,
  };

  const videoCssFilter = useMemo(() => buildCssFilterString(params), [params]);

  const watermarkStylePos = useMemo(() => {
    switch (params.watermarkPosition) {
      case "bl":
        return "bottom-4 left-4 text-left";
      case "tr":
        return "top-4 right-4 text-right";
      case "tl":
        return "top-4 left-4 text-left";
      case "center":
        return "top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-center";
      case "br":
      default:
        return "bottom-4 right-4 text-right";
    }
  }, [params.watermarkPosition]);

  const imageResPresets: Array<{ id: ResolutionPreset; label: string }> = [
    { id: "original", label: t.studioResOriginal },
    { id: "4k", label: "4K" },
    { id: "1080p", label: "1920px" },
    { id: "hd", label: "1280px" },
    { id: "square1080", label: "1080²" },
    { id: "web800", label: "800px" },
  ];

  const videoResPresets: Array<{ id: ResolutionPreset; label: string }> = [
    { id: "original", label: t.studioResOriginal },
    { id: "1080p", label: "1080p" },
    { id: "hd", label: "720p" },
    { id: "480p", label: "480p" },
  ];

  return (
    <div className="flex min-w-0 flex-1 flex-col overflow-hidden bg-[#0C0D0F] lg:flex-row">
      <input
        ref={localInputRef}
        type="file"
        accept="image/*,video/*"
        className="hidden"
        onChange={handleOpenLocalFile}
      />

      {/* Left Main Stage */}
      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        {/* Stage Top Bar */}
        <div className="flex h-12 shrink-0 items-center justify-between gap-3 border-b border-[#22252C] bg-[#141518] px-4">
          <div className="flex min-w-0 items-center gap-3">
            {effectiveMedia ? (
              <>
                <span className="truncate font-display text-sm font-semibold text-[#F2F3F5]">
                  {effectiveMedia.title}
                </span>
                <span className="hidden sm:inline font-mono text-[11px] text-[#9499A3] tabular-nums whitespace-nowrap shrink-0">
                  {effectiveMedia.width}×{effectiveMedia.height}
                  {" → "}
                  <span className="text-[#F2B705]">
                    {outputDims.width}×{outputDims.height}
                  </span>
                </span>
              </>
            ) : (
              <span className="font-display text-sm font-semibold text-[#F2F3F5]">
                {t.navEditor}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {effectiveMedia?.mediaType === "image" && (
              <button
                type="button"
                onClick={() => setCompareMode((prev) => !prev)}
                className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  compareMode
                    ? "border-[#F2B705]/70 bg-[#252831] text-[#F2B705]"
                    : "border-[#2F333E] bg-[#1F2229] text-[#E4E6EB] hover:bg-[#252831]"
                }`}
              >
                <Columns2 className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{t.studioBeforeAfter}</span>
              </button>
            )}
            {effectiveMedia && (
              <button
                type="button"
                onClick={resetAll}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#2F333E] bg-[#1F2229] px-2.5 py-1.5 text-xs font-medium text-[#C5C9D1] hover:bg-[#252831] hover:text-[#F2F3F5] cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{t.studioResetAll}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => localInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#2F333E] bg-[#1F2229] px-2.5 py-1.5 text-xs font-medium text-[#F2F3F5] hover:bg-[#252831] cursor-pointer whitespace-nowrap"
            >
              <Upload className="h-3.5 w-3.5 text-[#F2B705]" />
              <span className="hidden md:inline">{t.studioOpenLocal}</span>
            </button>
          </div>
        </div>

        {/* Canvas Viewport */}
        <div className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden p-4 md:p-6">
          {!effectiveMedia ? (
            <div className="flex max-w-md flex-col items-center rounded-2xl border border-dashed border-[#2C303A] bg-[#141518] px-8 py-10 text-center">
              <Wand2 className="mb-3 h-8 w-8 text-[#F2B705]" />
              <h2 className="font-display text-base font-semibold text-[#F2F3F5]">
                {t.studioEmptyTitle}
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed text-[#9499A3]">
                {t.studioEmptyBody}
              </p>
              <button
                type="button"
                onClick={() => localInputRef.current?.click()}
                className="mt-5 inline-flex items-center gap-2 rounded-lg bg-[#F2B705] px-4 py-2 text-xs font-semibold text-[#111214] hover:bg-[#F5C533] cursor-pointer"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>{t.studioOpenLocal}</span>
              </button>
            </div>
          ) : loadingSource ? (
            <div className="flex items-center gap-2 text-xs text-[#9499A3]">
              <Loader2 className="h-4 w-4 animate-spin text-[#F2B705]" />
              <span>{t.loadingPreview}</span>
            </div>
          ) : effectiveMedia.mediaType === "image" ? (
            <div className="relative flex max-h-full max-w-full items-center justify-center">
              <div className="relative overflow-hidden rounded-lg shadow-2xl">
                <canvas
                  ref={previewCanvasRef}
                  className="block max-h-[calc(100vh-14rem)] max-w-full object-contain"
                />
                {compareMode && (
                  <>
                    <div
                      className="pointer-events-none absolute inset-0 overflow-hidden"
                      style={{ clipPath: `inset(0 ${100 - splitPct}% 0 0)` }}
                    >
                      <canvas
                        ref={originalCanvasRef}
                        className="block h-full w-full object-contain"
                      />
                    </div>
                    <div
                      className="pointer-events-none absolute bottom-0 top-0 w-[2px] bg-[#F2B705]"
                      style={{ left: `${splitPct}%` }}
                    />
                    <span className="pointer-events-none absolute left-3 top-3 rounded bg-[#111214]/80 px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-[#F2F3F5]">
                      {t.studioOriginalLabel}
                    </span>
                    <span className="pointer-events-none absolute right-3 top-3 rounded bg-[#111214]/80 px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-[#F2B705]">
                      {t.studioEnhancedLabel}
                    </span>
                    <input
                      type="range"
                      aria-label={t.studioBeforeAfter}
                      min={0}
                      max={100}
                      value={splitPct}
                      onChange={(e) => setSplitPct(Number(e.target.value))}
                      className="absolute inset-0 h-full w-full cursor-ew-resize opacity-0"
                    />
                  </>
                )}
              </div>
            </div>
          ) : (
            <div
              className="relative flex max-h-full max-w-full items-center justify-center overflow-hidden rounded-lg shadow-2xl"
              style={{
                borderWidth: params.borderWidth > 0 ? Math.min(28, Math.round(params.borderWidth * 0.45)) : 0,
                borderStyle: "solid",
                borderColor: params.borderColor,
              }}
            >
              <video
                src={safeSrc(effectiveMedia.url)}
                controls
                playsInline
                onLoadedMetadata={(e) => {
                  const v = e.currentTarget;
                  setSourceDims({ w: v.videoWidth, h: v.videoHeight });
                  if (Number.isFinite(v.duration)) setVideoDuration(v.duration);
                }}
                style={{
                  filter: videoCssFilter,
                  transform: `rotate(${params.rotateDeg}deg) scaleX(${params.flipH ? -1 : 1}) scaleY(${params.flipV ? -1 : 1})`,
                }}
                className="block max-h-[calc(100vh-14rem)] max-w-full bg-black object-contain transition-[filter,transform] duration-150"
              />
              {params.vignette > 0 && (
                <div
                  className="pointer-events-none absolute inset-0"
                  style={{
                    background: `radial-gradient(circle, rgba(0,0,0,0) 42%, rgba(0,0,0,${((params.vignette / 100) * 0.72).toFixed(2)}) 100%)`,
                  }}
                />
              )}
              {params.watermarkText.trim() && (
                <div
                  className={`pointer-events-none absolute font-display font-semibold drop-shadow ${watermarkStylePos}`}
                  style={{
                    color: params.watermarkColor,
                    opacity: params.watermarkOpacity / 100,
                    fontSize: `${Math.max(12, Math.round(params.watermarkSize * 0.65))}px`,
                  }}
                >
                  {params.watermarkText}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Bottom Library Strip */}
        {items.length > 0 && (
          <div className="flex h-[76px] shrink-0 items-center gap-2 overflow-x-auto border-t border-[#22252C] bg-[#141518] px-4">
            <span className="mr-1 hidden sm:inline shrink-0 text-[11px] font-medium uppercase tracking-wider text-[#7D828D]">
              {t.studioSwitchMedia}
            </span>
            {items.map((item) => {
              const isSelected = !localMedia && activeLibraryItem?.id === item.id;
              const thumb = thumbnailUrls.get(item.id) ?? item.sampleUrl;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setLocalMedia(null);
                    onSelectActiveId(item.id);
                  }}
                  title={item.title}
                  className={`relative h-12 w-12 shrink-0 overflow-hidden rounded-md border transition-colors cursor-pointer ${
                    isSelected
                      ? "border-[#F2B705] ring-1 ring-[#F2B705]/40"
                      : "border-[#262930] opacity-75 hover:opacity-100"
                  }`}
                >
                  {thumb ? (
                    <img
                      src={safeSrc(thumb)}
                      alt={item.title}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center bg-[#1B1D23] text-[#9499A3]">
                      {item.mediaType === "video" ? (
                        <Film className="h-4 w-4" />
                      ) : (
                        <ImageIcon className="h-4 w-4" />
                      )}
                    </div>
                  )}
                  {item.mediaType === "video" && (
                    <Film className="absolute bottom-0.5 right-0.5 h-3 w-3 text-white drop-shadow" />
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Right Control Inspector */}
      <aside className="flex w-full shrink-0 flex-col border-t border-[#262930] bg-[#141518] lg:w-[340px] lg:border-l lg:border-t-0 xl:w-[360px]">
        {/* Tabs */}
        <div className="grid h-12 shrink-0 grid-cols-4 border-b border-[#262930]">
          {[
            { id: "enhance" as StudioTab, label: t.studioTabEnhance, icon: SlidersHorizontal },
            { id: "design" as StudioTab, label: t.studioTabDesign, icon: Palette },
            { id: "convert" as StudioTab, label: t.studioTabConvert, icon: Sparkles },
            { id: "animate" as StudioTab, label: t.studioTabAnimate, icon: Film },
          ].map(({ id, label, icon: Icon }) => {
            const active = tab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={`relative flex items-center justify-center gap-1 px-1 text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  active ? "text-[#F2F3F5]" : "text-[#9499A3] hover:text-[#F2F3F5]"
                }`}
              >
                <Icon className={`h-3.5 w-3.5 shrink-0 ${active ? "text-[#F2B705]" : ""}`} />
                <span className="truncate">{label}</span>
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#F2B705]"
                  />
                )}
              </button>
            );
          })}
        </div>

        {/* Scrollable Panel Body */}
        <div className="flex-1 overflow-y-auto p-4">
          {tab === "enhance" && (
            <div className="flex flex-col gap-5">
              {/* Presets */}
              <div>
                <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-[#9499A3]">
                  {t.studioPresets}
                </h3>
                <div className="grid grid-cols-2 gap-1.5">
                  {EDITOR_PRESETS.map((preset) => {
                    const active = activePresetId === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => applyPreset(preset.id)}
                        className={`rounded-lg border px-2.5 py-2 text-left text-xs font-medium transition-colors cursor-pointer ${
                          active
                            ? "border-[#F2B705]/70 bg-[#252831] text-[#F2B705]"
                            : "border-[#262930] bg-[#111214] text-[#C5C9D1] hover:border-[#3A3F4B] hover:text-[#F2F3F5]"
                        }`}
                      >
                        {presetLabels[preset.id] ?? preset.id}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Adjustments */}
              <div className="flex flex-col gap-3.5 border-t border-[#262930] pt-4">
                <SliderRow
                  label={t.studioExposure}
                  value={params.exposure}
                  min={-50}
                  max={50}
                  defaultValue={0}
                  onChange={(v) => updateParam("exposure", v)}
                />
                <SliderRow
                  label={t.studioBrightness}
                  value={params.brightness}
                  min={50}
                  max={150}
                  defaultValue={100}
                  unit="%"
                  onChange={(v) => updateParam("brightness", v)}
                />
                <SliderRow
                  label={t.studioContrast}
                  value={params.contrast}
                  min={50}
                  max={150}
                  defaultValue={100}
                  unit="%"
                  onChange={(v) => updateParam("contrast", v)}
                />
                <SliderRow
                  label={t.studioSaturation}
                  value={params.saturation}
                  min={0}
                  max={200}
                  defaultValue={100}
                  unit="%"
                  onChange={(v) => updateParam("saturation", v)}
                />
                <SliderRow
                  label={t.studioWarmth}
                  value={params.warmth}
                  min={-50}
                  max={50}
                  defaultValue={0}
                  onChange={(v) => updateParam("warmth", v)}
                />
                <SliderRow
                  label={t.studioFade}
                  value={params.fade}
                  min={0}
                  max={50}
                  defaultValue={0}
                  unit="%"
                  onChange={(v) => updateParam("fade", v)}
                />
              </div>

              {/* Detail & FX */}
              <div className="flex flex-col gap-3.5 border-t border-[#262930] pt-4">
                <SliderRow
                  label={t.studioSharpen}
                  value={params.sharpen}
                  min={0}
                  max={100}
                  defaultValue={0}
                  unit="%"
                  onChange={(v) => updateParam("sharpen", v)}
                />
                <SliderRow
                  label={t.studioClarity}
                  value={params.clarity}
                  min={0}
                  max={100}
                  defaultValue={0}
                  unit="%"
                  onChange={(v) => updateParam("clarity", v)}
                />
                <SliderRow
                  label={t.studioDepthTexture}
                  value={params.depthTexture}
                  min={0}
                  max={100}
                  defaultValue={0}
                  unit="%"
                  onChange={(v) => updateParam("depthTexture", v)}
                />
                <SliderRow
                  label={t.studioBlur}
                  value={params.blur}
                  min={0}
                  max={12}
                  step={0.5}
                  defaultValue={0}
                  unit="px"
                  onChange={(v) => updateParam("blur", v)}
                />
                <SliderRow
                  label={t.studioVignette}
                  value={params.vignette}
                  min={0}
                  max={100}
                  defaultValue={0}
                  unit="%"
                  onChange={(v) => updateParam("vignette", v)}
                />
                <SliderRow
                  label={t.studioGrain}
                  value={params.grain}
                  min={0}
                  max={50}
                  defaultValue={0}
                  unit="%"
                  onChange={(v) => updateParam("grain", v)}
                />
                <SliderRow
                  label={t.studioGrayscale}
                  value={params.grayscale}
                  min={0}
                  max={100}
                  defaultValue={0}
                  unit="%"
                  onChange={(v) => updateParam("grayscale", v)}
                />
                <SliderRow
                  label={t.studioSepia}
                  value={params.sepia}
                  min={0}
                  max={100}
                  defaultValue={0}
                  unit="%"
                  onChange={(v) => updateParam("sepia", v)}
                />
                {effectiveMedia?.mediaType === "video" && (
                  <p className="text-[11px] leading-relaxed text-[#9499A3]">
                    {t.studioImageOnlyWarning}
                  </p>
                )}
              </div>
            </div>
          )}

          {tab === "design" && (
            <div className="flex flex-col gap-5">
              {/* Rotate & Flip */}
              <div>
                <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-[#9499A3]">
                  {t.studioTransform}
                </h3>
                <div className="grid grid-cols-4 gap-1.5">
                  <button
                    type="button"
                    title={t.studioRotateLeft}
                    onClick={() =>
                      updateParam("rotateDeg", (((params.rotateDeg + 270) % 360) as 0 | 90 | 180 | 270))
                    }
                    className="flex h-9 items-center justify-center rounded-lg border border-[#262930] bg-[#111214] text-[#C5C9D1] hover:border-[#3A3F4B] hover:text-[#F2F3F5] cursor-pointer"
                  >
                    <RotateCcw className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    title={t.studioRotateRight}
                    onClick={() =>
                      updateParam("rotateDeg", (((params.rotateDeg + 90) % 360) as 0 | 90 | 180 | 270))
                    }
                    className="flex h-9 items-center justify-center rounded-lg border border-[#262930] bg-[#111214] text-[#C5C9D1] hover:border-[#3A3F4B] hover:text-[#F2F3F5] cursor-pointer"
                  >
                    <RotateCw className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    title={t.studioFlipH}
                    onClick={() => updateParam("flipH", !params.flipH)}
                    className={`flex h-9 items-center justify-center rounded-lg border cursor-pointer ${
                      params.flipH
                        ? "border-[#F2B705]/70 bg-[#252831] text-[#F2B705]"
                        : "border-[#262930] bg-[#111214] text-[#C5C9D1] hover:border-[#3A3F4B] hover:text-[#F2F3F5]"
                    }`}
                  >
                    <FlipHorizontal2 className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    title={t.studioFlipV}
                    onClick={() => updateParam("flipV", !params.flipV)}
                    className={`flex h-9 items-center justify-center rounded-lg border cursor-pointer ${
                      params.flipV
                        ? "border-[#F2B705]/70 bg-[#252831] text-[#F2B705]"
                        : "border-[#262930] bg-[#111214] text-[#C5C9D1] hover:border-[#3A3F4B] hover:text-[#F2F3F5]"
                    }`}
                  >
                    <FlipVertical2 className="h-4 w-4" />
                  </button>
                </div>

                {/* Aspect crop */}
                <span className="mb-1.5 mt-4 block text-[11px] font-medium text-[#9499A3]">
                  {t.studioCropAspect}
                </span>
                <div className="grid grid-cols-4 gap-1.5">
                  {CROP_OPTIONS.map((opt) => {
                    const active = params.cropAspect === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => updateParam("cropAspect", opt.id)}
                        className={`rounded-lg border px-2 py-1.5 font-mono text-[11px] font-medium transition-colors cursor-pointer ${
                          active
                            ? "border-[#F2B705]/70 bg-[#252831] text-[#F2B705]"
                            : "border-[#262930] bg-[#111214] text-[#C5C9D1] hover:border-[#3A3F4B]"
                        }`}
                      >
                        {opt.id === "original" ? t.studioAspectOriginal : opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Frame / Border */}
              <div className="flex flex-col gap-3 border-t border-[#262930] pt-4">
                <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[#9499A3]">
                  {t.studioFrameBorder}
                </h3>
                <SliderRow
                  label={t.studioBorderWidth}
                  value={params.borderWidth}
                  min={0}
                  max={80}
                  defaultValue={0}
                  unit="px"
                  onChange={(v) => updateParam("borderWidth", v)}
                />
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-medium text-[#9499A3]">
                    {t.studioBorderColor}
                  </span>
                  <div className="flex items-center gap-1.5">
                    {BORDER_COLOR_SWATCHES.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        onClick={() => updateParam("borderColor", hex)}
                        aria-label={hex}
                        className={`h-5 w-5 rounded-full border cursor-pointer ${
                          params.borderColor === hex
                            ? "border-[#F2B705] ring-2 ring-[#F2B705]/40"
                            : "border-[#3A3F4B]"
                        }`}
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                  </div>
                </div>
              </div>

              {/* Watermark / Caption */}
              <div className="flex flex-col gap-3 border-t border-[#262930] pt-4">
                <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[#9499A3]">
                  {t.studioWatermark}
                </h3>
                <input
                  type="text"
                  value={params.watermarkText}
                  onChange={(e) => updateParam("watermarkText", e.target.value)}
                  placeholder={t.studioWatermarkPlaceholder}
                  maxLength={80}
                  className="rounded-lg border border-[#2A2D36] bg-[#111214] px-3 py-2 text-xs text-[#F2F3F5] placeholder:text-[#7D828D] focus:border-[#F2B705] focus:outline-none"
                />
                <label className="flex flex-col gap-1">
                  <span className="text-[11px] font-medium text-[#9499A3]">
                    {t.studioWatermarkPos}
                  </span>
                  <select
                    value={params.watermarkPosition}
                    onChange={(e) =>
                      updateParam("watermarkPosition", e.target.value as WatermarkPosition)
                    }
                    className="rounded-lg border border-[#2A2D36] bg-[#111214] px-2.5 py-1.5 text-xs text-[#F2F3F5] focus:border-[#F2B705] focus:outline-none cursor-pointer"
                  >
                    <option value="br">{t.studioPosBR}</option>
                    <option value="bl">{t.studioPosBL}</option>
                    <option value="tr">{t.studioPosTR}</option>
                    <option value="tl">{t.studioPosTL}</option>
                    <option value="center">{t.studioPosCenter}</option>
                  </select>
                </label>
                <SliderRow
                  label={t.studioWatermarkSize}
                  value={params.watermarkSize}
                  min={14}
                  max={72}
                  defaultValue={28}
                  unit="px"
                  onChange={(v) => updateParam("watermarkSize", v)}
                />
                <SliderRow
                  label={t.studioWatermarkOpacity}
                  value={params.watermarkOpacity}
                  min={10}
                  max={100}
                  defaultValue={75}
                  unit="%"
                  onChange={(v) => updateParam("watermarkOpacity", v)}
                />
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-medium text-[#9499A3]">
                    {t.studioWatermarkColor}
                  </span>
                  <div className="flex items-center gap-1.5">
                    {WATERMARK_COLOR_SWATCHES.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        onClick={() => updateParam("watermarkColor", hex)}
                        aria-label={hex}
                        className={`h-5 w-5 rounded-full border cursor-pointer ${
                          params.watermarkColor === hex
                            ? "border-[#F2B705] ring-2 ring-[#F2B705]/40"
                            : "border-[#3A3F4B]"
                        }`}
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {tab === "convert" && (
            <div className="flex flex-col gap-5">
              <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[#9499A3]">
                {effectiveMedia?.mediaType === "video"
                  ? t.studioConvertVideoTitle
                  : t.studioConvertImageTitle}
              </h3>

              {/* Format */}
              {effectiveMedia?.mediaType === "video" ? (
                <div className="flex flex-col gap-2">
                  <span className="text-[11px] font-medium text-[#9499A3]">
                    {t.studioOutputFormat}
                  </span>
                  {supportedVideoFormats.length > 0 ? (
                    <div className="grid grid-cols-2 gap-1.5">
                      {supportedVideoFormats.map((fmt) => (
                        <button
                          key={fmt.mimeType}
                          type="button"
                          onClick={() => setVideoMimeType(fmt.mimeType)}
                          className={`rounded-lg border px-2.5 py-2 text-xs font-medium transition-colors cursor-pointer ${
                            videoMimeType === fmt.mimeType
                              ? "border-[#F2B705]/70 bg-[#252831] text-[#F2B705]"
                              : "border-[#262930] bg-[#111214] text-[#C5C9D1] hover:border-[#3A3F4B]"
                          }`}
                        >
                          {fmt.label}
                        </button>
                      ))}
                    </div>
                  ) : (
                    <p className="rounded-lg border border-[#EF4444]/35 bg-[#EF4444]/10 p-2.5 text-xs text-[#FCA5A5]">
                      {t.studioVideoUnsupported}
                    </p>
                  )}
                </div>
              ) : (
                <div className="flex flex-col gap-3">
                  <div className="flex flex-col gap-1.5">
                    <span className="text-[11px] font-medium text-[#9499A3]">
                      {t.studioOutputFormat}
                    </span>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(
                        [
                          { id: "image/jpeg", label: "JPEG" },
                          { id: "image/webp", label: "WebP" },
                          { id: "image/png", label: "PNG" },
                        ] as Array<{ id: ImageExportFormat; label: string }>
                      ).map((fmt) => (
                        <button
                          key={fmt.id}
                          type="button"
                          onClick={() => setImageFormat(fmt.id)}
                          className={`rounded-lg border px-2.5 py-2 font-mono text-xs font-medium transition-colors cursor-pointer ${
                            imageFormat === fmt.id
                              ? "border-[#F2B705]/70 bg-[#252831] text-[#F2B705]"
                              : "border-[#262930] bg-[#111214] text-[#C5C9D1] hover:border-[#3A3F4B]"
                          }`}
                        >
                          {fmt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  {imageFormat !== "image/png" && (
                    <SliderRow
                      label={t.studioQuality}
                      value={imageQuality}
                      min={10}
                      max={100}
                      defaultValue={90}
                      unit="%"
                      onChange={setImageQuality}
                    />
                  )}
                </div>
              )}

              {/* Resolution */}
              <div className="flex flex-col gap-2.5 border-t border-[#262930] pt-4">
                <span className="text-[11px] font-medium text-[#9499A3]">
                  {t.studioResolution}
                </span>
                <div className="grid grid-cols-3 gap-1.5">
                  {(effectiveMedia?.mediaType === "video" ? videoResPresets : imageResPresets).map(
                    (preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => setResPreset(preset.id)}
                        className={`rounded-lg border px-2 py-1.5 text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                          resPreset === preset.id
                            ? "border-[#F2B705]/70 bg-[#252831] text-[#F2B705]"
                            : "border-[#262930] bg-[#111214] text-[#C5C9D1] hover:border-[#3A3F4B]"
                        }`}
                      >
                        {preset.label}
                      </button>
                    )
                  )}
                </div>

                <div className="mt-1 flex items-end gap-2">
                  <label className="flex flex-1 flex-col gap-1">
                    <span className="text-[11px] text-[#9499A3]">{t.studioWidth}</span>
                    <input
                      type="number"
                      min={16}
                      max={8192}
                      value={outputDims.width}
                      onChange={(e) => handleCustomWidthChange(Number(e.target.value))}
                      className="w-full rounded-lg border border-[#2A2D36] bg-[#111214] px-2.5 py-1.5 font-mono text-xs text-[#F2F3F5] tabular-nums focus:border-[#F2B705] focus:outline-none"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => setLockAspect((prev) => !prev)}
                    title={t.studioLockAspect}
                    aria-label={t.studioLockAspect}
                    className={`mb-0.5 flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-lg border cursor-pointer ${
                      lockAspect
                        ? "border-[#F2B705]/60 bg-[#252831] text-[#F2B705]"
                        : "border-[#2A2D36] bg-[#111214] text-[#9499A3]"
                    }`}
                  >
                    {lockAspect ? (
                      <Link2 className="h-3.5 w-3.5" />
                    ) : (
                      <Unlink2 className="h-3.5 w-3.5" />
                    )}
                  </button>
                  <label className="flex flex-1 flex-col gap-1">
                    <span className="text-[11px] text-[#9499A3]">{t.studioHeight}</span>
                    <input
                      type="number"
                      min={16}
                      max={8192}
                      value={outputDims.height}
                      onChange={(e) => handleCustomHeightChange(Number(e.target.value))}
                      className="w-full rounded-lg border border-[#2A2D36] bg-[#111214] px-2.5 py-1.5 font-mono text-xs text-[#F2F3F5] tabular-nums focus:border-[#F2B705] focus:outline-none"
                    />
                  </label>
                </div>
              </div>

              {/* Video-only options */}
              {effectiveMedia?.mediaType === "video" && (
                <div className="flex flex-col gap-3 border-t border-[#262930] pt-4">
                  <div className="grid grid-cols-2 gap-2">
                    <label className="flex flex-col gap-1">
                      <span className="text-[11px] text-[#9499A3]">{t.studioVideoFps}</span>
                      <select
                        value={videoFps}
                        onChange={(e) => setVideoFps(Number(e.target.value))}
                        className="rounded-lg border border-[#2A2D36] bg-[#111214] px-2.5 py-1.5 font-mono text-xs text-[#F2F3F5] focus:border-[#F2B705] focus:outline-none cursor-pointer"
                      >
                        <option value={24}>24 fps</option>
                        <option value={30}>30 fps</option>
                        <option value={60}>60 fps</option>
                      </select>
                    </label>
                    <label className="flex flex-col gap-1">
                      <span className="text-[11px] text-[#9499A3]">{t.studioVideoBitrate}</span>
                      <select
                        value={videoBitrate}
                        onChange={(e) => setVideoBitrate(Number(e.target.value))}
                        className="rounded-lg border border-[#2A2D36] bg-[#111214] px-2.5 py-1.5 font-mono text-xs text-[#F2F3F5] focus:border-[#F2B705] focus:outline-none cursor-pointer"
                      >
                        <option value={1_500_000}>1.5 Mbps</option>
                        <option value={4_000_000}>4 Mbps</option>
                        <option value={8_000_000}>8 Mbps</option>
                        <option value={14_000_000}>14 Mbps</option>
                      </select>
                    </label>
                  </div>

                  {videoDuration > 0 && (
                    <div className="flex flex-col gap-2">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-medium text-[#9499A3]">{t.studioVideoTrim}</span>
                        <span className="font-mono text-[#F2F3F5] tabular-nums">
                          {formatDuration(trimStart)} – {formatDuration(trimEnd)}
                        </span>
                      </div>
                      <SliderRow
                        label={t.studioTrimStart}
                        value={trimStart}
                        min={0}
                        max={Math.max(0.1, Number((videoDuration - 0.5).toFixed(1)))}
                        step={0.1}
                        defaultValue={0}
                        unit="s"
                        onChange={(v) => {
                          setTrimStart(v);
                          if (v >= trimEnd) setTrimEnd(Math.min(videoDuration, v + 0.5));
                        }}
                      />
                      <SliderRow
                        label={t.studioTrimEnd}
                        value={trimEnd}
                        min={Math.min(videoDuration, trimStart + 0.5)}
                        max={Number(videoDuration.toFixed(1))}
                        step={0.1}
                        defaultValue={Number(videoDuration.toFixed(1))}
                        unit="s"
                        onChange={setTrimEnd}
                      />
                    </div>
                  )}

                  <label className="flex items-center gap-2 text-xs text-[#E4E6EB] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={keepAudio}
                      onChange={(e) => setKeepAudio(e.target.checked)}
                      className="h-3.5 w-3.5 accent-[#F2B705]"
                    />
                    <span>{t.studioKeepAudio}</span>
                  </label>

                  <p className="text-[11px] leading-relaxed text-[#9499A3]">
                    {t.studioVideoNote}
                  </p>
                </div>
              )}

              {/* Summary metrics */}
              {effectiveMedia && (
                <div className="flex flex-col gap-1.5 border-t border-[#262930] pt-4 text-xs">
                  <div className="flex items-center justify-between text-[#9499A3]">
                    <span>{t.studioSourceMeta}</span>
                    <span className="font-mono tabular-nums text-[#C5C9D1]">
                      {effectiveMedia.width}×{effectiveMedia.height} · {formatBytes(effectiveMedia.sizeBytes)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[#9499A3]">
                    <span>{t.studioOutputMeta}</span>
                    <span className="font-mono tabular-nums text-[#F2B705]">
                      {outputDims.width}×{outputDims.height}
                      {lastEstimateBytes !== null ? ` · ~${formatBytes(lastEstimateBytes)}` : ""}
                    </span>
                  </div>
                </div>
              )}

              {/* Progress / Status */}
              {exporting && effectiveMedia?.mediaType === "video" && (
                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-[#F2B705]">{t.studioConverting}</span>
                    <span className="font-mono text-[#F2F3F5] tabular-nums">
                      {Math.round(exportProgress * 100)}%
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#262930]">
                    <div
                      className="h-full bg-[#F2B705] transition-all duration-150"
                      style={{ width: `${Math.round(exportProgress * 100)}%` }}
                    />
                  </div>
                </div>
              )}

              {exportStatus && (
                <div
                  className={`flex items-start gap-2 rounded-lg border px-3 py-2 text-xs ${
                    exportStatus.kind === "ok"
                      ? "border-[#22C55E]/35 bg-[#22C55E]/10 text-[#86EFAC]"
                      : "border-[#EF4444]/35 bg-[#EF4444]/10 text-[#FCA5A5]"
                  }`}
                >
                  {exportStatus.kind === "ok" ? (
                    <Check className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  ) : (
                    <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  )}
                  <span>{exportStatus.text}</span>
                </div>
              )}

              {/* Action buttons */}
              <div className="flex flex-col gap-2 pt-1">
                {exporting && effectiveMedia?.mediaType === "video" ? (
                  <button
                    type="button"
                    onClick={() => abortRef.current?.abort()}
                    className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-[#EF4444]/50 bg-[#EF4444]/10 text-xs font-semibold text-[#FCA5A5] hover:bg-[#EF4444]/20 cursor-pointer"
                  >
                    <span>{t.studioCancelConvert}</span>
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      disabled={
                        !effectiveMedia ||
                        exporting ||
                        loadingSource ||
                        (effectiveMedia.mediaType === "video" && supportedVideoFormats.length === 0)
                      }
                      onClick={() => void runExport("download")}
                      className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-[#F2B705] px-4 text-xs font-semibold text-[#111214] transition-colors hover:bg-[#F5C533] disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
                    >
                      {exporting ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Download className="h-3.5 w-3.5" />
                      )}
                      <span>{t.studioDownloadBtn}</span>
                    </button>
                    <button
                      type="button"
                      disabled={
                        !effectiveMedia ||
                        exporting ||
                        loadingSource ||
                        (effectiveMedia.mediaType === "video" && supportedVideoFormats.length === 0)
                      }
                      onClick={() => void runExport("library")}
                      className="inline-flex h-9 items-center justify-center gap-2 rounded-lg border border-[#2F333E] bg-[#1F2229] px-4 text-xs font-medium text-[#F2F3F5] transition-colors hover:bg-[#252831] disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
                    >
                      <FolderPlus className="h-3.5 w-3.5 text-[#F2B705]" />
                      <span>{t.studioSaveCopyBtn}</span>
                    </button>
                  </>
                )}
              </div>
            </div>
          )}

          {tab === "animate" && (
            <AnimatePhotoPanel
              sourceItem={activeLibraryItem}
              sourceBlobLoader={loadSourceBlob}
              thumbnailUrl={
                activeLibraryItem
                  ? thumbnailUrls.get(activeLibraryItem.id) ?? activeLibraryItem.sampleUrl ?? null
                  : localMedia?.mediaType === "image"
                    ? localMedia.url
                    : null
              }
              onSaveToLibrary={onSaveEditedCopy}
            />
          )}
        </div>
      </aside>
    </div>
  );
}
