import { useState, type DragEvent, type MouseEvent } from "react";
import { Archive, Check, CheckCircle2, Film, Heart, Loader2, Play, ScanSearch, Sparkles } from "lucide-react";
import { useI18n } from "../lib/i18n";
import { formatDuration, formatMatchPercent, formatShortDate, safeSrc } from "../lib/mediaProcessing";
import type { AspectMode, MediaItem } from "../types/media";

interface MediaTileProps {
  item: MediaItem;
  thumbnailUrl: string | null;
  aspectMode: AspectMode;
  selected: boolean;
  selectedIds: string[];
  matchScore: number | null;
  onSelect: (id: string, event: MouseEvent) => void;
  onOpenTriage: (id: string) => void;
  onTogglePick: (id: string) => void;
  onToggleFavorite: (id: string) => void;
  onFindSimilar: (id: string) => void;
}

export function MediaTile({
  item,
  thumbnailUrl,
  aspectMode,
  selected,
  selectedIds,
  matchScore,
  onSelect,
  onOpenTriage,
  onTogglePick,
  onToggleFavorite,
  onFindSimilar,
}: MediaTileProps) {
  const { t } = useI18n();
  const [imageError, setImageError] = useState(false);

  const handleDragStart = (event: DragEvent<HTMLElement>) => {
    const dragIds = selected && selectedIds.length > 0 ? selectedIds : [item.id];
    event.dataTransfer.setData("application/x-folio-items", JSON.stringify(dragIds));
    event.dataTransfer.effectAllowed = "move";
  };

  const aspectClass = aspectMode === "square" ? "aspect-square" : "";
  const naturalRatio =
    aspectMode === "fit" && item.width > 0 && item.height > 0
      ? Math.max(0.66, Math.min(1.85, item.width / item.height))
      : undefined;

  return (
    <article
      draggable
      onDragStart={handleDragStart}
      onClick={(e) => onSelect(item.id, e)}
      onDoubleClick={() => onOpenTriage(item.id)}
      className={`group relative flex flex-col overflow-hidden rounded-xl border bg-[#181A1F] transition-colors cursor-pointer ${
        selected
          ? "border-[#F2B705] ring-1 ring-[#F2B705]/60"
          : "border-[#262930] hover:border-[#3A3F4B]"
      }`}
    >
      <div
        className={`relative w-full overflow-hidden bg-[#141518] ${aspectClass}`}
        style={naturalRatio ? { aspectRatio: `${naturalRatio}` } : undefined}
      >
        {thumbnailUrl && !imageError ? (
          <img
            src={safeSrc(thumbnailUrl)}
            alt={item.title}
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={() => setImageError(true)}
            className="h-full w-full object-cover transition-transform duration-200 ease-out group-hover:scale-[1.02]"
          />
        ) : (
          <div className="flex h-full min-h-[160px] w-full flex-col items-center justify-center gap-2 bg-[#16181D] px-4 text-center text-[#7D828D]">
            {item.mediaType === "video" ? (
              <Film className="h-6 w-6 text-[#6B707B]" />
            ) : (
              <CheckCircle2 className="h-6 w-6 text-[#6B707B]" />
            )}
            <span className="truncate max-w-full text-xs">{item.title}</span>
          </div>
        )}

        {/* Video play indicator + duration text scrim */}
        {item.mediaType === "video" && (
          <div className="pointer-events-none absolute right-2 top-2 flex items-center gap-1 rounded-md bg-black/70 px-1.5 py-0.5 font-mono text-[11px] text-[#F2F3F5] tabular-nums">
            <Play className="h-2.5 w-2.5 fill-current" />
            <span>{formatDuration(item.durationSec)}</span>
          </div>
        )}

        {/* Camera exposure readout badge (aperture · shutter · ISO) */}
        {item.mediaType === "image" &&
          (() => {
            const summary = item.exifSummary;
            if (!summary) return null;
            const parts: string[] = [];
            if (summary.aperture !== undefined && summary.aperture > 0) {
              const ap =
                summary.aperture >= 10
                  ? summary.aperture.toFixed(0)
                  : Number(summary.aperture.toFixed(1)).toString();
              parts.push(`f/${ap}`);
            }
            if (summary.shutterSpeed) {
              parts.push(summary.shutterSpeed.replace(/\s+/g, ""));
            }
            if (summary.iso !== undefined && summary.iso > 0) {
              parts.push(`ISO ${summary.iso}`);
            }
            if (parts.length === 0) return null;
            return (
              <div
                className="pointer-events-none absolute right-2 top-2 max-w-[calc(100%-3rem)] truncate rounded-md bg-black/65 px-1.5 py-0.5 font-mono text-[10px] leading-tight text-[#F2F3F5] backdrop-blur-sm tabular-nums"
                title={parts.join(" · ")}
              >
                {parts.join(" · ")}
              </div>
            );
          })()}

        {/* Selection check indicator */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onSelect(item.id, e);
          }}
          aria-label={selected ? t.tileDeselectLabel(item.title) : t.tileSelectLabel(item.title)}
          className={`absolute left-2 top-2 flex h-6 w-6 items-center justify-center rounded-md border transition-opacity cursor-pointer ${
            selected
              ? "border-[#F2B705] bg-[#F2B705] text-[#111214] opacity-100"
              : "border-white/35 bg-black/55 text-transparent opacity-0 group-hover:opacity-100 hover:border-white/70"
          }`}
        >
          <Check className="h-3.5 w-3.5 stroke-[3]" />
        </button>

        {/* Bottom scrim with quick hover actions */}
        <div
          className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-1 bg-gradient-to-t from-black/80 via-black/40 to-transparent px-2.5 pb-2 pt-8 opacity-0 transition-opacity duration-150 group-hover:opacity-100 focus-within:opacity-100"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => onTogglePick(item.id)}
              title={t.tilePickTooltip}
              aria-label={t.tilePickTooltip}
              className={`flex h-7 w-7 items-center justify-center rounded-md transition-colors cursor-pointer ${
                item.status === "pick"
                  ? "bg-[#22C55E] text-[#111214]"
                  : "bg-black/60 text-[#F2F3F5] hover:bg-black/85"
              }`}
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onToggleFavorite(item.id)}
              title={t.tileFavoriteTooltip}
              aria-label={t.tileFavoriteTooltip}
              className={`flex h-7 w-7 items-center justify-center rounded-md transition-colors cursor-pointer ${
                item.favorite
                  ? "bg-[#F2B705] text-[#111214]"
                  : "bg-black/60 text-[#F2F3F5] hover:bg-black/85"
              }`}
            >
              <Heart className={`h-3.5 w-3.5 ${item.favorite ? "fill-current" : ""}`} />
            </button>
            <button
              type="button"
              onClick={() => onFindSimilar(item.id)}
              title={t.tileSimilarTooltip}
              aria-label={t.tileSimilarTooltip}
              className="flex h-7 items-center gap-1 rounded-md bg-black/60 px-2 text-[11px] font-medium text-[#F2F3F5] transition-colors hover:bg-black/85 cursor-pointer whitespace-nowrap"
            >
              <ScanSearch className="h-3 w-3" />
              <span>{t.tileSimilar}</span>
            </button>
          </div>
          <button
            type="button"
            onClick={() => onOpenTriage(item.id)}
            className="rounded-md bg-black/60 px-2 py-1 text-[11px] font-medium text-[#F2F3F5] transition-colors hover:bg-black/85 cursor-pointer whitespace-nowrap"
          >
            {t.tileInspect}
          </button>
        </div>
      </div>

      {/* Quiet unboxed metadata footer */}
      <div className="flex flex-col gap-0.5 px-3 py-2.5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="truncate text-sm font-medium text-[#F2F3F5]">{item.title}</h3>
          <div className="flex items-center gap-1.5 shrink-0">
            {item.status === "pick" && (
              <span className="inline-flex items-center gap-0.5 text-[11px] font-medium text-[#22C55E]">
                <CheckCircle2 className="h-3 w-3" />
                <span>{t.tilePick}</span>
              </span>
            )}
            {item.status === "archive" && (
              <span className="inline-flex items-center gap-0.5 text-[11px] font-medium text-[#EF4444]">
                <Archive className="h-3 w-3" />
                <span>{t.tileArchived}</span>
              </span>
            )}
            {item.favorite && item.status !== "archive" && (
              <Heart className="h-3 w-3 fill-[#F2B705] text-[#F2B705]" aria-label={t.favoriteAction} />
            )}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 font-mono text-[11px] text-[#9499A3] tabular-nums">
          <span>{formatShortDate(item.createdAt)}</span>
          <span aria-hidden="true">·</span>
          <span>
            {item.width}×{item.height}
          </span>
          {matchScore !== null && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-[#F2B705] font-medium">
                {formatMatchPercent(matchScore)} {t.matchSuffix}
              </span>
            </>
          )}
          {item.aiTagStatus === "scanning" && (
            <>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 text-[#F2B705]">
                <Loader2 className="h-2.5 w-2.5 animate-spin" />
              </span>
            </>
          )}
          {item.aiTagStatus !== "scanning" && (item.pendingTags?.length ?? 0) > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 text-[#F2B705] font-medium">
                <Sparkles className="h-2.5 w-2.5" />
                <span>{t.aiTagPendingCount(item.pendingTags!.length)}</span>
              </span>
            </>
          )}
          {item.decisionStatus === "evaluating" && (
            <>
              <span aria-hidden="true">·</span>
              <Loader2 className="h-2.5 w-2.5 animate-spin text-[#F2B705]" />
            </>
          )}
          {item.decisionStatus !== "evaluating" && item.decision && (
            <>
              <span aria-hidden="true">·</span>
              <span
                className={
                  item.decision.keepRecommendation === "keep"
                    ? "text-[#22C55E]"
                    : item.decision.keepRecommendation === "archive"
                      ? "text-[#FCA5A5]"
                      : "text-[#9499A3]"
                }
              >
                {t.decisionCategoryNames[item.decision.category] ?? item.decision.category}
              </span>
            </>
          )}
        </div>
      </div>
    </article>
  );
}
