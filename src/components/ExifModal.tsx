import { useEffect, useMemo, useState } from "react";
import { AlertCircle, Check, Copy, Info, Loader2, X } from "lucide-react";
import {
  formatAspectRatio,
  readExifFromBlob,
  type ExifParseResult,
} from "../lib/exif";
import { useI18n } from "../lib/i18n";
import { formatBytes, formatDuration, formatShortDate, safeSrc } from "../lib/mediaProcessing";
import type { MediaItem } from "../types/media";

interface ExifModalProps {
  item: MediaItem;
  thumbnailUrl: string | null;
  loadSourceBlob: (item: MediaItem) => Promise<Blob | null>;
  onClose: () => void;
}

function MetaRow({ label, value }: { label: string; value?: string | null }) {
  if (!value) return null;
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-[#22252C] py-2 text-xs last:border-b-0">
      <span className="shrink-0 text-[#9499A3]">{label}</span>
      <span className="min-w-0 truncate text-right font-mono text-[#F2F3F5] tabular-nums" title={value}>
        {value}
      </span>
    </div>
  );
}

export function ExifModal({ item, thumbnailUrl, loadSourceBlob, onClose }: ExifModalProps) {
  const { t } = useI18n();
  const [loading, setLoading] = useState(item.mediaType === "image");
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ExifParseResult | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let cancelled = false;

    if (item.mediaType !== "image") {
      setLoading(false);
      setError(null);
      setResult({ hasExif: false, data: { rawTagsCount: 0 } });
      return;
    }

    setLoading(true);
    setError(null);
    setResult(null);

    loadSourceBlob(item)
      .then(async (blob) => {
        if (!blob) {
          throw new Error("Original image file is not available in local storage.");
        }
        return readExifFromBlob(blob);
      })
      .then((parsed) => {
        if (!cancelled) setResult(parsed);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Could not read EXIF metadata.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [item, loadSourceBlob]);

  const exif = result?.data;

  const cameraLabel = useMemo(() => {
    if (!exif) return undefined;
    if (exif.make && exif.model) {
      if (exif.model.toLowerCase().startsWith(exif.make.toLowerCase())) {
        return exif.model;
      }
      return `${exif.make} ${exif.model}`;
    }
    return exif.model ?? exif.make;
  }, [exif]);

  const focalLabel = useMemo(() => {
    if (!exif?.focalLength) return undefined;
    if (exif.focalLength35mm && exif.focalLength35mm !== exif.focalLength) {
      return `${exif.focalLength} (${exif.focalLength35mm} eq.)`;
    }
    return exif.focalLength;
  }, [exif]);

  const handleCopySummary = async () => {
    const lines = [
      `${t.filename}: ${item.fileName}`,
      `${t.dimensions}: ${item.width}x${item.height} (${formatAspectRatio(item.width, item.height)})`,
      `${t.fileSize}: ${formatBytes(item.sizeBytes)}`,
      `${t.captureDate}: ${exif?.dateTimeOriginal ?? formatShortDate(item.createdAt)}`,
    ];
    if (cameraLabel) lines.push(`${t.camera}: ${cameraLabel}`);
    if (exif?.lensModel) lines.push(`${t.lens}: ${exif.lensModel}`);
    if (exif?.exposureTime) lines.push(`${t.shutterSpeed}: ${exif.exposureTime}`);
    if (exif?.aperture) lines.push(`${t.aperture}: ${exif.aperture}`);
    if (exif?.iso) lines.push(`${t.iso}: ${exif.iso}`);
    if (focalLabel) lines.push(`${t.focalLength}: ${focalLabel}`);
    if (exif?.exposureBias) lines.push(`${t.exposureBias}: ${exif.exposureBias}`);
    if (exif?.gpsLabel) lines.push(`${t.gpsCoords}: ${exif.gpsLabel}`);

    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard may be unavailable
    }
  };

  const exposureCards = [
    { label: t.shutterSpeed, value: exif?.exposureTime ?? "—" },
    { label: t.aperture, value: exif?.aperture ?? "—" },
    { label: t.iso, value: exif?.iso ? exif.iso.replace(/^ISO\s+/i, "") : "—" },
    { label: t.focalLength, value: exif?.focalLength ?? "—" },
  ];

  const captureDateDisplay = exif?.dateTimeOriginal ?? formatShortDate(item.createdAt);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="exif-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[#2A2D36] bg-[#181A1F] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4 border-b border-[#262930] px-5 py-4">
          <div className="flex min-w-0 items-center gap-3">
            {thumbnailUrl && (
              <img
                src={safeSrc(thumbnailUrl)}
                alt={item.title}
                referrerPolicy="no-referrer"
                className="h-11 w-14 shrink-0 rounded-md border border-[#262930] object-cover"
              />
            )}
            <div className="min-w-0">
              <h2
                id="exif-modal-title"
                className="truncate font-display text-base font-semibold text-[#F2F3F5]"
              >
                {item.title}
              </h2>
              <p className="mt-0.5 truncate font-mono text-[11px] text-[#9499A3] tabular-nums">
                {item.mimeType.replace(/^(image|video)\//, "").toUpperCase()} · {item.width}×{item.height} · {formatBytes(item.sizeBytes)}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleCopySummary}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#2F333E] bg-[#1F2229] px-3 py-1.5 text-xs font-medium text-[#F2F3F5] transition-colors hover:bg-[#252831] cursor-pointer whitespace-nowrap"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-[#22C55E]" />
                  <span>{t.copiedButton}</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5 text-[#9499A3]" />
                  <span>{t.copyButton}</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label={t.dismiss}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-[#9499A3] transition-colors hover:bg-[#252831] hover:text-[#F2F3F5] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-5 space-y-6">
          {loading ? (
            <div className="flex items-center justify-center gap-2 py-10 text-xs text-[#9499A3]">
              <Loader2 className="h-4 w-4 animate-spin text-[#F2B705]" />
              <span>{t.readingExif}</span>
            </div>
          ) : error ? (
            <div className="flex items-center gap-2 rounded-lg border border-[#EF4444]/35 bg-[#EF4444]/10 px-3.5 py-2.5 text-xs text-[#FCA5A5]">
              <AlertCircle className="h-4 w-4 shrink-0 text-[#EF4444]" />
              <span>{error}</span>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-4 border-b border-[#262930] pb-5 sm:grid-cols-4">
                {exposureCards.map((slot) => (
                  <div key={slot.label}>
                    <p className="text-[11px] text-[#9499A3]">{slot.label}</p>
                    <p className="mt-1 font-mono text-lg font-medium text-[#F2F3F5] tabular-nums">
                      {slot.value}
                    </p>
                  </div>
                ))}
              </div>

              {!result?.hasExif && (
                <div className="flex items-start gap-2.5 rounded-lg border border-[#2C303A] bg-[#141518] px-3.5 py-2.5 text-xs text-[#C5C9D1]">
                  <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#F2B705]" />
                  <span>{item.mediaType === "video" ? t.noExifVideo : t.noExifImage}</span>
                </div>
              )}

              <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
                <section>
                  <h3 className="mb-2 font-display text-xs font-semibold text-[#C5C9D1]">
                    {t.cameraAndCapture}
                  </h3>
                  <div>
                    <MetaRow label={t.captureDate} value={captureDateDisplay} />
                    <MetaRow label={t.camera} value={cameraLabel} />
                    <MetaRow label={t.lens} value={exif?.lensModel ?? exif?.lensMake} />
                    <MetaRow label={t.exposureProgram} value={exif?.exposureProgram} />
                    <MetaRow label={t.exposureBias} value={exif?.exposureBias} />
                    <MetaRow label={t.meteringMode} value={exif?.meteringMode} />
                    <MetaRow label={t.whiteBalance} value={exif?.whiteBalance} />
                    <MetaRow label={t.flash} value={exif?.flash} />
                    <MetaRow label={t.focalLength} value={focalLabel} />
                    {exif?.gpsLabel && <MetaRow label={t.gpsCoords} value={exif.gpsLabel} />}
                  </div>
                </section>

                <section>
                  <h3 className="mb-2 font-display text-xs font-semibold text-[#C5C9D1]">
                    {t.imageAndFile}
                  </h3>
                  <div>
                    <MetaRow label={t.filename} value={item.fileName} />
                    <MetaRow label={t.format} value={item.mimeType} />
                    <MetaRow label={t.dimensions} value={`${item.width} × ${item.height}`} />
                    <MetaRow label={t.aspectRatio} value={formatAspectRatio(item.width, item.height)} />
                    <MetaRow label={t.fileSize} value={formatBytes(item.sizeBytes)} />
                    {item.mediaType === "video" && (
                      <MetaRow label={t.duration} value={formatDuration(item.durationSec)} />
                    )}
                    <MetaRow label={t.colorSpace} value={exif?.colorSpace} />
                    <MetaRow label={t.orientation} value={exif?.orientation} />
                    <MetaRow label={t.software} value={exif?.software} />
                    <MetaRow label={t.imported} value={formatShortDate(item.importedAt)} />
                  </div>
                </section>
              </div>
            </>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-[#262930] bg-[#141518] px-5 py-3 text-[11px] text-[#7D828D]">
          <span className="font-mono">{t.exifEscHint}</span>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md bg-[#252831] px-3 py-1.5 text-xs font-medium text-[#F2F3F5] hover:bg-[#303440] cursor-pointer"
          >
            {t.done}
          </button>
        </div>
      </div>
    </div>
  );
}
