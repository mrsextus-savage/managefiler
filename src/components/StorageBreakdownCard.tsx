import { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  Database,
  HardDrive,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import {
  computeStorageBreakdown,
  requestPersistentStorage,
  type StorageBreakdown,
} from "../lib/db";
import { useI18n } from "../lib/i18n";
import { formatBytes } from "../lib/mediaProcessing";

interface StorageBreakdownCardProps {
  itemsSignature: string;
  sampleCount: number;
  onClearSamples: () => Promise<void>;
}

export function StorageBreakdownCard({
  itemsSignature,
  sampleCount,
  onClearSamples,
}: StorageBreakdownCardProps) {
  const { t } = useI18n();
  const [breakdown, setBreakdown] = useState<StorageBreakdown | null>(null);
  const [loading, setLoading] = useState(true);
  const [requestingPersist, setRequestingPersist] = useState(false);
  const [persistMessage, setPersistMessage] = useState<{
    kind: "ok" | "info";
    text: string;
  } | null>(null);
  const [confirmClearSamples, setConfirmClearSamples] = useState(false);
  const [clearingSamples, setClearingSamples] = useState(false);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const next = await computeStorageBreakdown();
      setBreakdown(next);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [itemsSignature, refresh]);

  const handleRequestPersist = async () => {
    setRequestingPersist(true);
    setPersistMessage(null);
    try {
      const granted = await requestPersistentStorage();
      if (granted === true) {
        setPersistMessage({ kind: "ok", text: t.storagePersistGranted });
      } else if (granted === false) {
        setPersistMessage({ kind: "info", text: t.storagePersistDenied });
      } else {
        setPersistMessage({ kind: "info", text: t.storagePersistUnsupported });
      }
      await refresh();
    } finally {
      setRequestingPersist(false);
    }
  };

  const handleConfirmClearSamples = async () => {
    setClearingSamples(true);
    try {
      await onClearSamples();
      setConfirmClearSamples(false);
      await refresh();
    } finally {
      setClearingSamples(false);
    }
  };

  const totalAppBytes = breakdown?.totalAppBytes ?? 0;
  const quotaBytes = breakdown?.quotaBytes ?? null;
  const displayUsedBytes =
    breakdown?.usageBytes !== null && breakdown?.usageBytes !== undefined
      ? Math.max(breakdown.usageBytes, totalAppBytes)
      : totalAppBytes;

  // Bar proportions use browser quota if known and > 0; otherwise normalize to totalAppBytes
  const barDenominator =
    quotaBytes && quotaBytes > 0
      ? Math.max(quotaBytes, displayUsedBytes, 1)
      : Math.max(totalAppBytes, 1);

  const pct = (bytes: number) => {
    if (bytes <= 0) return 0;
    const raw = (bytes / barDenominator) * 100;
    // Keep non-zero categories visibly represented when compared against large browser quotas
    return Math.min(100, raw);
  };

  const quotaPct =
    quotaBytes && quotaBytes > 0
      ? Math.min(100, (displayUsedBytes / quotaBytes) * 100)
      : null;

  const segments = [
    {
      key: "photos",
      label: t.storageCatPhotos,
      bytes: breakdown?.photosBytes ?? 0,
      colorClass: "bg-[#F2B705]",
      dotClass: "text-[#F2B705]",
    },
    {
      key: "videos",
      label: t.storageCatVideos,
      bytes: breakdown?.videosBytes ?? 0,
      colorClass: "bg-[#60A5FA]",
      dotClass: "text-[#60A5FA]",
    },
    {
      key: "thumbs",
      label: t.storageCatThumbs,
      bytes: breakdown?.thumbnailsBytes ?? 0,
      colorClass: "bg-[#22C55E]",
      dotClass: "text-[#22C55E]",
    },
    {
      key: "metadata",
      label: t.storageCatMetadata,
      bytes: breakdown?.metadataBytes ?? 0,
      colorClass: "bg-[#9499A3]",
      dotClass: "text-[#9499A3]",
    },
  ];

  // For the visual category distribution bar inside Folio's stored data (so tiny KB/MB stays legible even against a 200GB disk quota)
  const shareDenominator = Math.max(totalAppBytes, 1);

  return (
    <section className="flex flex-col gap-4 rounded-xl border border-[#262930] bg-[#181A1F] p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <HardDrive className="h-4 w-4 text-[#F2B705] shrink-0" />
            <h2 className="font-display text-sm font-semibold text-[#F2F3F5]">
              {t.storageTitle}
            </h2>
            {breakdown?.persisted === true && (
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#22C55E]">
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>{t.storageStatusPersistent}</span>
              </span>
            )}
            {breakdown?.persisted === false && (
              <span className="inline-flex items-center gap-1 text-[11px] text-[#9499A3]">
                <Database className="h-3 w-3" />
                <span>{t.storageStatusBestEffort}</span>
              </span>
            )}
          </div>
          <p className="mt-1 text-xs text-[#9499A3]">{t.storageSubtitle}</p>
        </div>

        <button
          type="button"
          onClick={() => void refresh()}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#2F333E] bg-[#1F2229] px-3 py-1.5 text-xs font-medium text-[#C5C9D1] transition-colors hover:bg-[#252831] hover:text-[#F2F3F5] disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0"
        >
          {loading ? (
            <Loader2 className="h-3 w-3 animate-spin text-[#F2B705]" />
          ) : (
            <RefreshCw className="h-3 w-3" />
          )}
          <span>{t.storageRefresh}</span>
        </button>
      </div>

      {/* Quota overview */}
      <div className="flex flex-col gap-1.5">
        <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs">
          <span className="font-mono text-[#F2F3F5] tabular-nums">
            {formatBytes(displayUsedBytes)}
            {quotaBytes !== null && (
              <span className="text-[#9499A3]"> / {formatBytes(quotaBytes)}</span>
            )}
          </span>
          <span className="font-mono text-[11px] text-[#9499A3] tabular-nums">
            {quotaPct !== null
              ? `${quotaPct < 0.1 && displayUsedBytes > 0 ? "<0.1" : quotaPct.toFixed(1)}% ${t.storageQuotaUsedSuffix}`
              : t.storageQuotaUnavailable}
          </span>
        </div>

        {/* Category distribution bar across Folio's stored IndexedDB data */}
        <div
          className="flex h-2.5 w-full overflow-hidden rounded-full bg-[#111214] ring-1 ring-inset ring-[#262930]"
          aria-label={t.storageTitle}
        >
          {totalAppBytes > 0 &&
            segments.map((seg) => {
              if (seg.bytes <= 0) return null;
              const widthPct = Math.max(1.2, (seg.bytes / shareDenominator) * 100);
              return (
                <div
                  key={seg.key}
                  style={{ width: `${widthPct}%` }}
                  title={`${seg.label}: ${formatBytes(seg.bytes)}`}
                  className={`h-full transition-all duration-300 ${seg.colorClass}`}
                />
              );
            })}
        </div>

        {quotaBytes !== null && quotaBytes > displayUsedBytes && (
          <p className="font-mono text-[11px] text-[#7D828D] tabular-nums">
            {t.storageAvailableLabel}: {formatBytes(quotaBytes - displayUsedBytes)} ·{" "}
            {t.storageFolioDataLabel}: {formatBytes(totalAppBytes)}
          </p>
        )}
      </div>

      {/* Clean unboxed tabular category breakdown */}
      <div className="grid grid-cols-2 gap-x-6 gap-y-2 border-t border-[#262930] pt-3.5 sm:grid-cols-4">
        {segments.map((seg) => {
          const sharePct = totalAppBytes > 0 ? (seg.bytes / totalAppBytes) * 100 : 0;
          const quotaShare = pct(seg.bytes);
          return (
            <div key={seg.key} className="flex flex-col gap-0.5 min-w-0">
              <div className="flex items-center gap-1.5 text-[11px] text-[#9499A3]">
                <span
                  aria-hidden="true"
                  className={`h-2 w-2 shrink-0 rounded-full ${seg.colorClass}`}
                />
                <span className="truncate">{seg.label}</span>
              </div>
              <span className="font-mono text-sm font-medium text-[#F2F3F5] tabular-nums">
                {formatBytes(seg.bytes)}
              </span>
              <span className="font-mono text-[10px] text-[#7D828D] tabular-nums">
                {sharePct > 0 && sharePct < 0.1 ? "<0.1" : sharePct.toFixed(0)}%
                {quotaBytes !== null && quotaShare >= 0.1 ? ` · ${quotaShare.toFixed(1)}%` : ""}
              </span>
            </div>
          );
        })}
      </div>

      {persistMessage && (
        <p
          className={`flex items-center gap-1.5 text-xs ${
            persistMessage.kind === "ok" ? "text-[#86EFAC]" : "text-[#C5C9D1]"
          }`}
        >
          <CheckCircle2
            className={`h-3.5 w-3.5 shrink-0 ${
              persistMessage.kind === "ok" ? "text-[#22C55E]" : "text-[#F2B705]"
            }`}
          />
          <span>{persistMessage.text}</span>
        </p>
      )}

      {/* Actions: Request Persistent Storage + Clear Sample Photos */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#262930] pt-3.5">
        <div>
          {breakdown?.persisted === true ? (
            <span className="inline-flex items-center gap-1.5 text-xs text-[#86EFAC]">
              <ShieldCheck className="h-3.5 w-3.5 text-[#22C55E]" />
              <span>{t.storageAlreadyPersistent}</span>
            </span>
          ) : (
            <button
              type="button"
              disabled={requestingPersist || breakdown?.persistSupported === false}
              onClick={() => void handleRequestPersist()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#2F333E] bg-[#1F2229] px-3.5 py-1.5 text-xs font-medium text-[#F2F3F5] transition-colors hover:border-[#F2B705]/50 hover:bg-[#252831] disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
            >
              {requestingPersist ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[#F2B705]" />
              ) : (
                <ShieldCheck className="h-3.5 w-3.5 text-[#F2B705]" />
              )}
              <span>{t.storageRequestPersistBtn}</span>
            </button>
          )}
        </div>

        {sampleCount > 0 && (
          <div className="flex items-center gap-2 text-xs">
            {confirmClearSamples ? (
              <>
                <span className="text-[#FCA5A5]">{t.starterSamplesCount(sampleCount)}</span>
                <button
                  type="button"
                  disabled={clearingSamples}
                  onClick={() => void handleConfirmClearSamples()}
                  className="rounded-lg bg-[#EF4444] px-3 py-1.5 font-medium text-white disabled:opacity-50 cursor-pointer whitespace-nowrap"
                >
                  {t.confirmClear}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClearSamples(false)}
                  className="text-[#9499A3] hover:text-[#F2F3F5] cursor-pointer whitespace-nowrap"
                >
                  {t.cancel}
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmClearSamples(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#2F333E] bg-[#1F2229] px-3.5 py-1.5 text-xs font-medium text-[#C5C9D1] transition-colors hover:border-[#EF4444]/50 hover:text-[#EF4444] cursor-pointer whitespace-nowrap"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>{t.clearSamplePhotos} ({sampleCount})</span>
              </button>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
