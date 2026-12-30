import { useEffect, useRef, useState, type ChangeEvent } from "react";
import {
  AlertCircle,
  Check,
  Download,
  Film,
  FolderPlus,
  Loader2,
  RectangleHorizontal,
  RectangleVertical,
  RotateCcw,
  Upload,
} from "lucide-react";
import { animateImageToVideo } from "../lib/api";
import { useI18n } from "../lib/i18n";
import { safeSrc } from "../lib/mediaProcessing";
import type { MediaItem } from "../types/media";

interface AnimatePhotoPanelProps {
  sourceItem: MediaItem | null;
  sourceBlobLoader?: (item: MediaItem) => Promise<Blob | null>;
  thumbnailUrl?: string | null;
  onSaveToLibrary: (payload: {
    blob: Blob;
    fileName: string;
    title: string;
    mediaType: "video";
    mimeType: string;
    width: number;
    height: number;
    durationSec: number | null;
    sourceTags: string[];
  }) => Promise<void>;
  compact?: boolean;
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Could not read image."));
    reader.readAsDataURL(blob);
  });
}

function base64ToBlob(base64: string, mimeType: string): Blob {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mimeType });
}

function parseVideoDimensions(aspectRatio: "16:9" | "9:16"): { width: number; height: number } {
  return aspectRatio === "9:16" ? { width: 720, height: 1280 } : { width: 1280, height: 720 };
}

export function AnimatePhotoPanel({
  sourceItem,
  sourceBlobLoader,
  thumbnailUrl = null,
  onSaveToLibrary,
  compact = false,
}: AnimatePhotoPanelProps) {
  const { t } = useI18n();
  const [uploadedBlob, setUploadedBlob] = useState<Blob | null>(null);
  const [uploadedPreviewUrl, setUploadedPreviewUrl] = useState<string | null>(null);
  const [uploadedTitle, setUploadedTitle] = useState<string>("");
  const [prompt, setPrompt] = useState<string>("");
  const [aspectRatio, setAspectRatio] = useState<"16:9" | "9:16">("16:9");
  const [duration, setDuration] = useState<"5s" | "8s" | "10s">("5s");
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resultBlob, setResultBlob] = useState<Blob | null>(null);
  const [resultUrl, setResultUrl] = useState<string | null>(null);
  const [resultMime, setResultMime] = useState<string>("video/mp4");
  const [resultAspect, setResultAspect] = useState<"16:9" | "9:16">("16:9");
  const [resultDurationSec, setResultDurationSec] = useState<number>(5);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const imageSourceItem = sourceItem && sourceItem.mediaType === "image" ? sourceItem : null;

  useEffect(() => {
    if (imageSourceItem && imageSourceItem.height > imageSourceItem.width) {
      setAspectRatio("9:16");
    } else if (imageSourceItem) {
      setAspectRatio("16:9");
    }
    setUploadedBlob(null);
    setUploadedTitle("");
    setError(null);
    setSaved(false);
    setResultBlob(null);
    setResultUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
    setUploadedPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
  }, [imageSourceItem?.id]);

  useEffect(() => {
    return () => {
      if (uploadedPreviewUrl) URL.revokeObjectURL(uploadedPreviewUrl);
    };
  }, [uploadedPreviewUrl]);

  useEffect(() => {
    return () => {
      if (resultUrl) URL.revokeObjectURL(resultUrl);
    };
  }, [resultUrl]);

  const activePreviewUrl = uploadedPreviewUrl ?? thumbnailUrl ?? imageSourceItem?.sampleUrl ?? null;
  const activeTitle = uploadedTitle || imageSourceItem?.title || "Folio";
  const hasImage = Boolean(uploadedBlob || imageSourceItem);

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || !file.type.startsWith("image/")) return;
    setUploadedBlob(file);
    setUploadedTitle(file.name.replace(/\.[^.]+$/, ""));
    setUploadedPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return URL.createObjectURL(file);
    });
    setResultBlob(null);
    setResultUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
    setSaved(false);
    setError(null);
  };

  const resolveInputBlob = async (): Promise<Blob> => {
    if (uploadedBlob) return uploadedBlob;
    if (imageSourceItem && sourceBlobLoader) {
      const blob = await sourceBlobLoader(imageSourceItem);
      if (blob) return blob;
    }
    if (imageSourceItem?.sampleUrl) {
      const res = await fetch(imageSourceItem.sampleUrl);
      if (res.ok) return res.blob();
    }
    throw new Error(t.animateNoPhotoHint);
  };

  const handleGenerate = async () => {
    if (!hasImage || generating) return;
    setGenerating(true);
    setError(null);
    setSaved(false);
    try {
      const blob = await resolveInputBlob();
      const mimeType =
        blob.type === "image/png" || blob.type === "image/webp" || blob.type === "image/gif"
          ? blob.type
          : "image/jpeg";
      const dataUrl = await blobToDataUrl(blob);
      const effectivePrompt = prompt.trim() || t.animatePresetSubtleText;

      const res = await animateImageToVideo({
        imageBase64: dataUrl,
        mimeType,
        prompt: effectivePrompt,
        aspectRatio,
        duration,
      });

      const videoBlob = base64ToBlob(res.videoBase64, res.mimeType || "video/mp4");
      setResultBlob(videoBlob);
      setResultMime(res.mimeType || "video/mp4");
      setResultAspect(res.aspectRatio);
      setResultDurationSec(Number.parseInt(res.duration, 10) || 5);
      setResultUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return URL.createObjectURL(videoBlob);
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : t.animateErrorPrefix);
    } finally {
      setGenerating(false);
    }
  };

  const handleDownload = () => {
    if (!resultUrl) return;
    const baseName = activeTitle.replace(/[^\p{L}\p{N}_-]+/gu, "_").replace(/^_+|_+$/g, "") || "folio";
    const anchor = document.createElement("a");
    anchor.href = resultUrl;
    anchor.download = `${baseName}_${resultAspect.replace(":", "x")}.mp4`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
  };

  const handleSave = async () => {
    if (!resultBlob || saving || saved) return;
    setSaving(true);
    setError(null);
    try {
      const dims = parseVideoDimensions(resultAspect);
      const baseName = activeTitle.replace(/[^\p{L}\p{N}_-]+/gu, "_").replace(/^_+|_+$/g, "") || "folio";
      await onSaveToLibrary({
        blob: resultBlob,
        fileName: `${baseName}_${resultAspect.replace(":", "x")}.mp4`,
        title: `${activeTitle} · Video`,
        mediaType: "video",
        mimeType: resultMime,
        width: dims.width,
        height: dims.height,
        durationSec: resultDurationSec,
        sourceTags: imageSourceItem?.tags ?? [],
      });
      setSaved(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : t.animateErrorPrefix);
    } finally {
      setSaving(false);
    }
  };

  const handleResetResult = () => {
    setResultBlob(null);
    setResultUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
    setSaved(false);
    setError(null);
  };

  return (
    <div className="flex flex-col gap-4">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif"
        onChange={handleFileChange}
        className="hidden"
      />

      {/* Preview stage: generated video or source photo */}
      <div className="overflow-hidden rounded-lg border border-[#262930] bg-[#0C0D0F]">
        {generating ? (
          <div className={`flex flex-col items-center justify-center gap-2.5 px-4 text-center ${compact ? "h-56" : "h-44"}`}>
            <Loader2 className="h-6 w-6 animate-spin text-[#F2B705]" />
            <p className="text-xs font-medium text-[#F2F3F5]">{t.animateGeneratingTitle}</p>
            <p className="max-w-xs text-[11px] leading-relaxed text-[#9499A3]">
              {t.animateGeneratingHint}
            </p>
          </div>
        ) : resultUrl ? (
          <video
            src={safeSrc(resultUrl)}
            controls
            playsInline
            loop
            autoPlay
            className={`w-full bg-black object-contain ${compact ? "max-h-72" : "max-h-56"}`}
          />
        ) : activePreviewUrl ? (
          <div className="relative">
            <img
              src={safeSrc(activePreviewUrl)}
              alt={activeTitle}
              referrerPolicy="no-referrer"
              className={`w-full object-contain bg-[#0C0D0F] ${compact ? "max-h-60" : "max-h-40"}`}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="absolute bottom-2 right-2 inline-flex items-center gap-1 rounded-md border border-[#2F333E] bg-[#141518]/90 px-2.5 py-1 text-[11px] font-medium text-[#F2F3F5] hover:bg-[#1F2229] cursor-pointer whitespace-nowrap"
            >
              <Upload className="h-3 w-3" />
              <span>{t.animateReplaceButton}</span>
            </button>
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center gap-2.5 px-4 py-8 text-center">
            <Film className="h-6 w-6 text-[#6B707B]" />
            <p className="text-xs text-[#9499A3]">
              {sourceItem?.mediaType === "video" ? t.animateVideoOnlyHint : t.animateNoPhotoHint}
            </p>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#2F333E] bg-[#1F2229] px-3 py-1.5 text-xs font-medium text-[#F2F3F5] hover:bg-[#252831] cursor-pointer"
            >
              <Upload className="h-3.5 w-3.5 text-[#F2B705]" />
              <span>{t.animateUploadButton}</span>
            </button>
          </div>
        )}
      </div>

      {/* Generated result actions */}
      {resultUrl && !generating && (
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={saving || saved}
            onClick={() => void handleSave()}
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#F2B705] px-3 py-2 text-xs font-semibold text-[#111214] transition-colors hover:bg-[#F5C533] disabled:opacity-65 cursor-pointer whitespace-nowrap"
          >
            {saving ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : saved ? (
              <Check className="h-3.5 w-3.5" />
            ) : (
              <FolderPlus className="h-3.5 w-3.5" />
            )}
            <span>{saved ? t.animateSavedToLibrary : t.animateSaveToLibraryButton}</span>
          </button>
          <button
            type="button"
            onClick={handleDownload}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#2F333E] bg-[#1F2229] px-3 py-2 text-xs font-medium text-[#F2F3F5] hover:bg-[#252831] cursor-pointer whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            <span>{t.animateDownloadButton}</span>
          </button>
          <button
            type="button"
            onClick={handleResetResult}
            aria-label={t.animateRetryButton}
            title={t.animateRetryButton}
            className="inline-flex h-[34px] w-[34px] items-center justify-center rounded-lg border border-[#2F333E] bg-[#181A1F] text-[#9499A3] hover:text-[#F2F3F5] cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Prompt & controls */}
      {!resultUrl && (
        <>
          <div className="space-y-1.5">
            <label className="block text-[11px] font-medium text-[#9499A3]">
              {t.animatePromptLabel}
            </label>
            <textarea
              rows={compact ? 3 : 2}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder={t.animatePromptPlaceholder}
              disabled={generating}
              className="w-full resize-none rounded-lg border border-[#2A2D36] bg-[#111214] px-2.5 py-2 text-xs text-[#F2F3F5] placeholder:text-[#6B707B] focus:border-[#F2B705] focus:outline-none disabled:opacity-60"
            />
            <div className="flex flex-wrap gap-1.5">
              {[
                { label: t.animatePresetSubtle, text: t.animatePresetSubtleText },
                { label: t.animatePresetLight, text: t.animatePresetLightText },
                { label: t.animatePresetZoom, text: t.animatePresetZoomText },
              ].map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  disabled={generating}
                  onClick={() => setPrompt(preset.text)}
                  className="rounded-md border border-[#262930] bg-[#181A1F] px-2 py-1 text-[11px] text-[#C5C9D1] transition-colors hover:border-[#3A3F4B] hover:text-[#F2F3F5] disabled:opacity-50 cursor-pointer whitespace-nowrap"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <span className="mb-1.5 block text-[11px] font-medium text-[#9499A3]">
                {t.animateAspectLabel}
              </span>
              <div className="grid grid-cols-2 gap-1 rounded-lg border border-[#262930] bg-[#111214] p-0.5">
                <button
                  type="button"
                  disabled={generating}
                  onClick={() => setAspectRatio("16:9")}
                  className={`inline-flex items-center justify-center gap-1 rounded-md py-1.5 text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    aspectRatio === "16:9"
                      ? "bg-[#252831] text-[#F2F3F5]"
                      : "text-[#9499A3] hover:text-[#F2F3F5]"
                  }`}
                >
                  <RectangleHorizontal className="h-3.5 w-3.5" />
                  <span>16:9</span>
                </button>
                <button
                  type="button"
                  disabled={generating}
                  onClick={() => setAspectRatio("9:16")}
                  className={`inline-flex items-center justify-center gap-1 rounded-md py-1.5 text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    aspectRatio === "9:16"
                      ? "bg-[#252831] text-[#F2F3F5]"
                      : "text-[#9499A3] hover:text-[#F2F3F5]"
                  }`}
                >
                  <RectangleVertical className="h-3.5 w-3.5" />
                  <span>9:16</span>
                </button>
              </div>
            </div>

            <div>
              <span className="mb-1.5 block text-[11px] font-medium text-[#9499A3]">
                {t.animateDurationLabel}
              </span>
              <div className="grid grid-cols-3 gap-1 rounded-lg border border-[#262930] bg-[#111214] p-0.5">
                {(["5s", "8s", "10s"] as const).map((len) => (
                  <button
                    key={len}
                    type="button"
                    disabled={generating}
                    onClick={() => setDuration(len)}
                    className={`rounded-md py-1.5 font-mono text-[11px] font-medium tabular-nums transition-colors cursor-pointer ${
                      duration === len
                        ? "bg-[#252831] text-[#F2F3F5]"
                        : "text-[#9499A3] hover:text-[#F2F3F5]"
                    }`}
                  >
                    {len}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <button
            type="button"
            disabled={!hasImage || generating}
            onClick={() => void handleGenerate()}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#F2B705] px-4 py-2 text-xs font-semibold text-[#111214] transition-colors hover:bg-[#F5C533] disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
          >
            {generating ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Film className="h-3.5 w-3.5" />
            )}
            <span>{generating ? t.animateGeneratingTitle : t.animateGenerateButton}</span>
          </button>
        </>
      )}

      {error && (
        <div className="flex items-start gap-2 rounded-lg border border-[#EF4444]/35 bg-[#EF4444]/10 px-3 py-2 text-xs text-[#FCA5A5]">
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#EF4444]" />
          <span className="leading-snug">{error}</span>
        </div>
      )}
    </div>
  );
}
