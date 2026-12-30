import { useMemo } from "react";
import { Archive, CheckCircle2, Eye, Layers, Loader2, RefreshCw } from "lucide-react";
import { useI18n } from "../lib/i18n";
import { formatBytes, formatMatchPercent, safeSrc } from "../lib/mediaProcessing";
import { findDuplicateClusters, pickBestItemId } from "../lib/similarity";
import type { MediaItem } from "../types/media";

interface DuplicatesViewProps {
  items: MediaItem[];
  thumbnailUrls: Map<string, string>;
  threshold: number;
  indexingCount: number;
  onThresholdChange: (value: number) => void;
  onKeepBestAndArchiveOthers: (keepId: string, archiveIds: string[]) => void;
  onSetStatus: (id: string, status: "pick" | "archive" | "inbox") => void;
  onInspectItem: (id: string) => void;
  onIndexPending: () => void;
}

export function DuplicatesView({
  items,
  thumbnailUrls,
  threshold,
  indexingCount,
  onThresholdChange,
  onKeepBestAndArchiveOthers,
  onSetStatus,
  onInspectItem,
  onIndexPending,
}: DuplicatesViewProps) {
  const { t } = useI18n();
  const activeItems = useMemo(() => items.filter((item) => item.status !== "archive"), [items]);
  const indexedCount = useMemo(
    () => activeItems.filter((item) => Array.isArray(item.embedding) && item.embedding.length > 0).length,
    [activeItems]
  );
  const unindexedCount = activeItems.length - indexedCount;

  const clusters = useMemo(
    () => findDuplicateClusters(items, threshold),
    [items, threshold]
  );

  const itemMap = useMemo(() => new Map(items.map((item) => [item.id, item])), [items]);

  return (
    <div className="flex min-w-0 flex-1 flex-col overflow-hidden bg-[#111214]">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#262930] bg-[#141518] px-4 py-4 md:px-6">
        <div className="min-w-0">
          <h1 className="font-display text-lg font-semibold text-[#F2F3F5]">
            {t.duplicatesTitle}
          </h1>
          <p className="mt-0.5 text-xs text-[#9499A3]">
            {t.duplicatesSubtitle(indexedCount, activeItems.length)}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <label className="flex items-center gap-3 text-xs text-[#C5C9D1]">
            <span className="whitespace-nowrap">{t.matchThreshold}</span>
            <input
              type="range"
              min={0.65}
              max={0.98}
              step={0.01}
              value={threshold}
              onChange={(e) => onThresholdChange(Number(e.target.value))}
              className="darkroom-range w-32 cursor-pointer"
            />
            <span className="w-10 text-right font-mono text-[#F2B705] tabular-nums">
              {formatMatchPercent(threshold)}
            </span>
          </label>

          {unindexedCount > 0 && (
            <button
              type="button"
              disabled={indexingCount > 0}
              onClick={onIndexPending}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#2F333E] bg-[#1F2229] px-3 py-1.5 text-xs font-medium text-[#F2F3F5] hover:bg-[#252831] disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0"
            >
              {indexingCount > 0 ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[#F2B705]" />
              ) : (
                <RefreshCw className="h-3.5 w-3.5" />
              )}
              <span>
                {indexingCount > 0
                  ? t.indexing(indexingCount)
                  : t.indexPendingCount(unindexedCount)}
              </span>
            </button>
          )}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-4 py-6 md:px-6">
        {clusters.length > 0 ? (
          <div className="mx-auto flex max-w-6xl flex-col gap-6">
            {clusters.map((cluster, clusterIdx) => {
              const clusterItems = cluster.itemIds
                .map((id) => itemMap.get(id))
                .filter((i): i is MediaItem => Boolean(i));
              const bestId = pickBestItemId(clusterItems);

              return (
                <section
                  key={cluster.id}
                  className="rounded-2xl border border-[#262930] bg-[#181A1F] p-5"
                >
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-baseline gap-2.5 text-sm">
                      <h2 className="font-display font-semibold text-[#F2F3F5]">
                        {t.clusterTitle(clusterIdx + 1)}
                      </h2>
                      <span className="font-mono text-xs text-[#9499A3] tabular-nums">
                        {t.clusterMeta(clusterItems.length, formatMatchPercent(cluster.maxSimilarity))}
                      </span>
                    </div>

                    {bestId && (
                      <button
                        type="button"
                        onClick={() =>
                          onKeepBestAndArchiveOthers(
                            bestId,
                            clusterItems.filter((i) => i.id !== bestId).map((i) => i.id)
                          )
                        }
                        className="rounded-lg bg-[#F2B705] px-3.5 py-1.5 text-xs font-semibold text-[#111214] transition-colors hover:bg-[#F5C533] cursor-pointer whitespace-nowrap shrink-0"
                      >
                        {t.keepBestArchiveOthers}
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {clusterItems.map((item) => {
                      const thumb = thumbnailUrls.get(item.id) ?? item.sampleUrl ?? null;
                      const isBest = item.id === bestId;

                      return (
                        <div
                          key={item.id}
                          className={`flex flex-col overflow-hidden rounded-xl border bg-[#111214] ${
                            isBest ? "border-[#22C55E]/60" : "border-[#262930]"
                          }`}
                        >
                          <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#141518]">
                            {thumb ? (
                              <img
                                src={safeSrc(thumb)}
                                alt={item.title}
                                referrerPolicy="no-referrer"
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <div className="flex h-full items-center justify-center text-xs text-[#7D828D]">
                                {t.loadingPreview}
                              </div>
                            )}
                          </div>

                          <div className="flex flex-1 flex-col gap-3 p-3">
                            <div>
                              <div className="flex items-center justify-between gap-2">
                                <h3 className="truncate text-sm font-medium text-[#F2F3F5]">
                                  {item.title}
                                </h3>
                                {isBest && (
                                  <span className="shrink-0 text-[11px] font-medium text-[#22C55E]">
                                    {t.suggestedBest}
                                  </span>
                                )}
                              </div>
                              <p className="mt-0.5 font-mono text-[11px] text-[#9499A3] tabular-nums">
                                {item.width}×{item.height} · {formatBytes(item.sizeBytes)}
                                {item.mediaType === "video" ? " · video" : ""}
                              </p>
                            </div>

                            <div className="mt-auto flex items-center gap-2 pt-1">
                              <button
                                type="button"
                                onClick={() => onSetStatus(item.id, "pick")}
                                className={`inline-flex flex-1 items-center justify-center gap-1 rounded-md py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                                  item.status === "pick"
                                    ? "bg-[#22C55E] text-[#111214]"
                                    : "bg-[#1F2229] text-[#E4E6EB] hover:bg-[#252831]"
                                }`}
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                <span>{item.status === "pick" ? t.picked : t.keep}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => onSetStatus(item.id, "archive")}
                                className="inline-flex flex-1 items-center justify-center gap-1 rounded-md bg-[#1F2229] py-1.5 text-xs font-medium text-[#C5C9D1] transition-colors hover:bg-[#EF4444]/20 hover:text-[#EF4444] cursor-pointer"
                              >
                                <Archive className="h-3.5 w-3.5" />
                                <span>{t.archiveAction}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => onInspectItem(item.id)}
                                aria-label={t.tileInspect}
                                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-[#1F2229] text-[#C5C9D1] hover:bg-[#252831] hover:text-[#F2F3F5] cursor-pointer"
                              >
                                <Eye className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              );
            })}
          </div>
        ) : (
          <div className="mx-auto flex max-w-lg flex-col items-center justify-center rounded-2xl border border-dashed border-[#2C303A] bg-[#141518] px-6 py-14 text-center">
            <Layers className="mb-3 h-8 w-8 text-[#6B707B]" />
            <h2 className="font-display text-base font-semibold text-[#F2F3F5]">
              {indexedCount < 2 ? t.noClustersNeedIndexTitle : t.noClustersTitle}
            </h2>
            <p className="mt-1.5 text-sm text-[#9499A3]">
              {indexedCount < 2
                ? t.noClustersNeedIndexBody
                : t.noClustersBody(formatMatchPercent(threshold))}
            </p>
            {unindexedCount > 0 && (
              <button
                type="button"
                disabled={indexingCount > 0}
                onClick={onIndexPending}
                className="mt-5 inline-flex items-center gap-1.5 rounded-lg bg-[#F2B705] px-4 py-2 text-xs font-semibold text-[#111214] hover:bg-[#F5C533] disabled:opacity-50 cursor-pointer"
              >
                {indexingCount > 0 ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <RefreshCw className="h-3.5 w-3.5" />
                )}
                <span>{indexingCount > 0 ? t.indexing(indexingCount) : t.indexPendingButton}</span>
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
