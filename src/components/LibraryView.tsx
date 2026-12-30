import { useMemo, useRef, useState, type FormEvent, type MouseEvent } from "react";
import {
  AlertCircle,
  Archive,
  Calendar,
  Check,
  CheckCircle2,
  FolderPlus,
  Heart,
  Loader2,
  Lock,
  RefreshCw,
  Scale,
  Search,
  Sparkles,
  Trash2,
  Upload,
  Wand2,
  X,
} from "lucide-react";
import { safeSrc } from "../lib/mediaProcessing";
import { useI18n } from "../lib/i18n";
import { formatDateKeyLabel, groupItemsByYearAndDate } from "../lib/timeline";
import type {
  Album,
  AspectMode,
  ExifFilterState,
  GridDensity,
  MediaItem,
  SmartFilter,
  SortMode,
} from "../types/media";
import { useFlipGrid } from "../hooks/useFlipGrid";
import { countActiveExifFilters, ExifFilterDropdown } from "./ExifFilterDropdown";
import { MediaTile } from "./MediaTile";

interface LibraryViewProps {
  visibleItems: MediaItem[];
  allItems: MediaItem[];
  allItemsCount: number;
  albums: Album[];
  activeFilter: SmartFilter;
  thumbnailUrls: Map<string, string>;
  selectedIds: string[];
  gridDensity: GridDensity;
  aspectMode: AspectMode;
  sortBy: SortMode;
  exifFilter: ExifFilterState;
  exifScanningCount: number;
  searchInput: string;
  activeQueryLabel: string | null;
  searchLoading: boolean;
  searchError: string | null;
  similarityScores: Map<string, number> | null;
  similarAnchor: MediaItem | null;
  indexingCount: number;
  failedIndexCount: number;
  embeddingErrorMessage: string | null;
  aiTaggingCount: number;
  aiTagErrorMessage: string | null;
  decisionEvaluatingCount: number;
  decisionErrorMessage: string | null;
  onSearchInputChange: (value: string) => void;
  onSubmitSemanticSearch: () => void;
  onClearSearch: () => void;
  onGridDensityChange: (density: GridDensity) => void;
  onAspectModeChange: (mode: AspectMode) => void;
  onSortByChange: (mode: SortMode) => void;
  onExifFilterChange: (next: ExifFilterState) => void;
  onResetExifFilter: () => void;
  onSelectTile: (id: string, event: MouseEvent) => void;
  onSelectAllVisible: () => void;
  onClearSelection: () => void;
  onOpenTriage: (id: string) => void;
  onTogglePick: (id: string) => void;
  onToggleFavorite: (id: string) => void;
  onFindSimilar: (id: string) => void;
  onBatchStatus: (status: "pick" | "archive" | "inbox") => void;
  onBatchFavorite: () => void;
  onBatchAssignAlbum: (albumId: string) => void;
  onBatchSuggestTags: (ids: string[]) => void;
  onBatchEvaluateDecisions: (ids: string[]) => void;
  onApproveAllPending: (ids: string[]) => void;
  onDismissAllPending: (ids: string[]) => void;
  onBatchWrapInVault: () => void;
  onEditInStudio: (id: string) => void;
  onBatchDelete: () => void;
  onAddMediaClick: () => void;
  onRetryIndexing: () => void;
}

function getGridClass(density: GridDensity): string {
  if (density === "compact") {
    return "grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-3";
  }
  if (density === "large") {
    return "grid-cols-1 sm:grid-cols-2 lg:grid-cols-2 xl:grid-cols-3 gap-5";
  }
  return "grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4";
}

export function LibraryView({
  visibleItems,
  allItems,
  allItemsCount,
  albums,
  activeFilter,
  thumbnailUrls,
  selectedIds,
  gridDensity,
  aspectMode,
  sortBy,
  exifFilter,
  exifScanningCount,
  searchInput,
  activeQueryLabel,
  searchLoading,
  searchError,
  similarityScores,
  similarAnchor,
  indexingCount,
  failedIndexCount,
  embeddingErrorMessage,
  aiTaggingCount,
  aiTagErrorMessage,
  decisionEvaluatingCount,
  decisionErrorMessage,
  onSearchInputChange,
  onSubmitSemanticSearch,
  onClearSearch,
  onGridDensityChange,
  onAspectModeChange,
  onSortByChange,
  onExifFilterChange,
  onResetExifFilter,
  onSelectTile,
  onSelectAllVisible,
  onClearSelection,
  onOpenTriage,
  onTogglePick,
  onToggleFavorite,
  onFindSimilar,
  onBatchStatus,
  onBatchFavorite,
  onBatchAssignAlbum,
  onBatchSuggestTags,
  onBatchEvaluateDecisions,
  onApproveAllPending,
  onDismissAllPending,
  onBatchWrapInVault,
  onEditInStudio,
  onBatchDelete,
  onAddMediaClick,
  onRetryIndexing,
}: LibraryViewProps) {
  const { t } = useI18n();
  const [confirmBatchDelete, setConfirmBatchDelete] = useState(false);
  const [albumMenuId, setAlbumMenuId] = useState("");
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const activeExifFilterCount = countActiveExifFilters(exifFilter);

  const filterKey = useMemo(() => {
    const scope =
      activeFilter.kind === "album"
        ? `album:${activeFilter.albumId}`
        : activeFilter.kind === "year"
          ? `year:${activeFilter.year}`
          : activeFilter.kind === "date"
            ? `date:${activeFilter.dateKey}`
            : activeFilter.kind;
    return `${scope}|q:${activeQueryLabel ?? ""}|s:${similarAnchor?.id ?? ""}`;
  }, [activeFilter, activeQueryLabel, similarAnchor?.id]);

  const itemIdsKey = useMemo(
    () => visibleItems.map((item) => item.id).join(","),
    [visibleItems]
  );

  const layoutKey = `${sortBy}|${gridDensity}|${aspectMode}|${exifFilter.make}|${exifFilter.aperture}|${exifFilter.isoRange}`;

  const { registerItemRef } = useFlipGrid({
    containerRef: scrollContainerRef,
    filterKey,
    itemIdsKey,
    layoutKey,
  });

  const isTimelineMode =
    activeFilter.kind === "timeline" ||
    activeFilter.kind === "year" ||
    activeFilter.kind === "date";

  const selectedSet = new Set(selectedIds);
  const heading = (() => {
    switch (activeFilter.kind) {
      case "all":
        return t.allMedia;
      case "timeline":
        return t.timeline;
      case "year":
        return `${t.timeline} · ${activeFilter.year}`;
      case "date":
        return formatDateKeyLabel(activeFilter.dateKey, t.dateLocale, false);
      case "inbox":
        return t.unassigned;
      case "picks":
        return t.picks;
      case "favorites":
        return t.favorites;
      case "videos":
        return t.videos;
      case "suggestions":
        return t.tagSuggestionsView;
      case "archive":
        return t.archive;
      case "album":
        return albums.find((a) => a.id === activeFilter.albumId)?.name ?? t.albums;
      case "smartQuery":
        return `✨ ${activeFilter.query}`;
    }
  })();

  const totalPendingTagsInView = visibleItems.reduce(
    (sum, item) => sum + (item.pendingTags?.length ?? 0),
    0
  );

  const densityLabels: Record<GridDensity, string> = {
    compact: t.densityCompact,
    standard: t.densityStandard,
    large: t.densityLarge,
  };

  const aspectLabels: Record<AspectMode, string> = {
    fit: t.aspectFit,
    square: t.aspectSquare,
  };

  const handleFormSubmit = (event: FormEvent) => {
    event.preventDefault();
    onSubmitSemanticSearch();
  };

  return (
    <div className="flex min-w-0 flex-1 flex-col overflow-hidden bg-[#111214]">
      <div className="flex flex-col gap-3 border-b border-[#262930] bg-[#141518] px-4 py-3.5 md:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-baseline gap-2.5 min-w-0">
            <h1 className="font-display text-lg font-semibold text-[#F2F3F5] truncate">
              {heading}
            </h1>
            <span className="font-mono text-xs text-[#9499A3] tabular-nums whitespace-nowrap shrink-0">
              {t.itemCount(visibleItems.length)}
            </span>
          </div>

          <form
            onSubmit={handleFormSubmit}
            className="flex w-full sm:w-auto sm:min-w-[340px] md:min-w-[400px] items-center gap-2"
          >
            <div className="relative flex-1 min-w-0">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#9499A3]" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => onSearchInputChange(e.target.value)}
                placeholder={t.searchPlaceholder}
                className="w-full rounded-lg border border-[#2A2D36] bg-[#111214] py-2 pl-9 pr-8 text-sm text-[#F2F3F5] placeholder:text-[#7D828D] transition-colors focus:border-[#F2B705] focus:outline-none"
              />
              {(searchInput || activeQueryLabel || similarAnchor) && (
                <button
                  type="button"
                  onClick={onClearSearch}
                  aria-label={t.clearSearch}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-[#9499A3] hover:text-[#F2F3F5] cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
            <button
              type="submit"
              disabled={searchLoading || !searchInput.trim()}
              className="inline-flex h-[38px] items-center gap-1.5 rounded-lg border border-[#2F333E] bg-[#1F2229] px-3.5 text-xs font-medium text-[#F2F3F5] transition-colors hover:border-[#424754] hover:bg-[#252831] disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap shrink-0 cursor-pointer"
            >
              {searchLoading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[#F2B705]" />
              ) : (
                <span>{t.matchButton}</span>
              )}
            </button>
          </form>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center rounded-lg border border-[#262930] bg-[#111214] p-0.5">
              {(["compact", "standard", "large"] as GridDensity[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => onGridDensityChange(mode)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    gridDensity === mode
                      ? "bg-[#252831] text-[#F2F3F5]"
                      : "text-[#9499A3] hover:text-[#F2F3F5]"
                  }`}
                >
                  {densityLabels[mode]}
                </button>
              ))}
            </div>

            <div className="inline-flex items-center rounded-lg border border-[#262930] bg-[#111214] p-0.5">
              {(["fit", "square"] as AspectMode[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => onAspectModeChange(mode)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    aspectMode === mode
                      ? "bg-[#252831] text-[#F2F3F5]"
                      : "text-[#9499A3] hover:text-[#F2F3F5]"
                  }`}
                >
                  {aspectLabels[mode]}
                </button>
              ))}
            </div>

            <select
              aria-label="Sort media"
              value={sortBy}
              onChange={(e) => onSortByChange(e.target.value as SortMode)}
              className="rounded-lg border border-[#262930] bg-[#111214] px-2.5 py-1.5 text-xs text-[#E4E6EB] focus:border-[#F2B705] focus:outline-none cursor-pointer"
            >
              <option value="newest">{t.sortNewest}</option>
              <option value="oldest">{t.sortOldest}</option>
              <option value="name">{t.sortName}</option>
              <option value="size">{t.sortSize}</option>
              <option value="quality">{t.sortQuality}</option>
              <option value="camera">{t.sortCamera}</option>
              <option value="aperture">{t.sortAperture}</option>
              <option value="iso">{t.sortIso}</option>
              {similarityScores && <option value="similarity">{t.sortSimilarity}</option>}
            </select>

            <ExifFilterDropdown
              items={allItems}
              filter={exifFilter}
              sortBy={sortBy}
              scanningCount={exifScanningCount}
              onFilterChange={onExifFilterChange}
              onSortByChange={onSortByChange}
              onReset={onResetExifFilter}
            />
          </div>

          <div className="flex items-center gap-3 text-xs text-[#9499A3]">
            {visibleItems.length > 0 && (
              <button
                type="button"
                onClick={selectedIds.length === visibleItems.length ? onClearSelection : onSelectAllVisible}
                className="font-medium text-[#C5C9D1] transition-colors hover:text-[#F2F3F5] whitespace-nowrap shrink-0 cursor-pointer"
              >
                {selectedIds.length === visibleItems.length && selectedIds.length > 0
                  ? t.deselectAll
                  : t.selectAll}
              </button>
            )}
            {decisionEvaluatingCount > 0 && (
              <span className="inline-flex items-center gap-1.5 text-[#F2B705] whitespace-nowrap shrink-0">
                <Loader2 className="h-3 w-3 animate-spin" />
                <span className="font-mono tabular-nums">{t.decisionEvaluating(decisionEvaluatingCount)}</span>
              </span>
            )}
            {aiTaggingCount > 0 && (
              <span className="inline-flex items-center gap-1.5 text-[#F2B705] whitespace-nowrap shrink-0">
                <Loader2 className="h-3 w-3 animate-spin" />
                <span className="font-mono tabular-nums">{t.aiTagScanning(aiTaggingCount)}</span>
              </span>
            )}
            {indexingCount > 0 && (
              <span className="inline-flex items-center gap-1.5 text-[#F2B705] whitespace-nowrap shrink-0">
                <Loader2 className="h-3 w-3 animate-spin" />
                <span className="font-mono tabular-nums">{t.indexing(indexingCount)}</span>
              </span>
            )}
          </div>
        </div>

        {(activeQueryLabel || similarAnchor) && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#2E323D] bg-[#181A1F] px-3 py-2 text-xs">
            <div className="flex items-center gap-2.5 min-w-0">
              {similarAnchor && thumbnailUrls.get(similarAnchor.id) && (
                <img
                  src={safeSrc(thumbnailUrls.get(similarAnchor.id))}
                  alt={similarAnchor.title}
                  referrerPolicy="no-referrer"
                  className="h-7 w-7 rounded object-cover shrink-0"
                />
              )}
              <span className="text-[#C5C9D1] truncate">
                {similarAnchor ? (
                  <>
                    {t.similarToPrefix}{" "}
                    <strong className="font-medium text-[#F2F3F5]">{similarAnchor.title}</strong>
                  </>
                ) : (
                  <>
                    {t.rankedForPrefix}{" "}
                    <strong className="font-medium text-[#F2F3F5]">“{activeQueryLabel}”</strong>
                  </>
                )}
              </span>
            </div>
            <button
              type="button"
              onClick={onClearSearch}
              className="font-medium text-[#F2B705] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              {t.clearMatch}
            </button>
          </div>
        )}

        {activeExifFilterCount > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#2E323D] bg-[#181A1F] px-3 py-2 text-xs">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[#C5C9D1]">
              <span className="text-[#9499A3]">{t.exifFilterActivePrefix}:</span>
              {exifFilter.make !== "all" && (
                <button
                  type="button"
                  onClick={() => onExifFilterChange({ ...exifFilter, make: "all" })}
                  className="inline-flex items-center gap-1 font-medium text-[#F2F3F5] hover:text-[#F2B705] cursor-pointer"
                >
                  <span>
                    {exifFilter.make === "unknown" ? t.exifFilterUnknown : exifFilter.make}
                  </span>
                  <X className="h-3 w-3 text-[#9499A3]" />
                </button>
              )}
              {exifFilter.aperture !== "all" && (
                <button
                  type="button"
                  onClick={() => onExifFilterChange({ ...exifFilter, aperture: "all" })}
                  className="inline-flex items-center gap-1 font-medium text-[#F2F3F5] hover:text-[#F2B705] cursor-pointer"
                >
                  <span className="tabular-nums">
                    {exifFilter.aperture === "wide"
                      ? t.exifApertureWide
                      : exifFilter.aperture === "fast"
                        ? t.exifApertureFast
                        : exifFilter.aperture === "mid"
                          ? t.exifApertureMid
                          : exifFilter.aperture === "narrow"
                            ? t.exifApertureNarrow
                            : exifFilter.aperture === "unknown"
                              ? t.exifFilterUnknown
                              : `f/${exifFilter.aperture.slice(4)}`}
                  </span>
                  <X className="h-3 w-3 text-[#9499A3]" />
                </button>
              )}
              {exifFilter.isoRange !== "all" && (
                <button
                  type="button"
                  onClick={() => onExifFilterChange({ ...exifFilter, isoRange: "all" })}
                  className="inline-flex items-center gap-1 font-medium text-[#F2F3F5] hover:text-[#F2B705] cursor-pointer"
                >
                  <span className="tabular-nums">
                    {exifFilter.isoRange === "low"
                      ? t.exifIsoLow
                      : exifFilter.isoRange === "mid"
                        ? t.exifIsoMid
                        : exifFilter.isoRange === "high"
                          ? t.exifIsoHigh
                          : exifFilter.isoRange === "very_high"
                            ? t.exifIsoVeryHigh
                            : t.exifFilterUnknown}
                  </span>
                  <X className="h-3 w-3 text-[#9499A3]" />
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={onResetExifFilter}
              className="font-medium text-[#F2B705] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              {t.exifFilterReset}
            </button>
          </div>
        )}

        {activeFilter.kind === "suggestions" && visibleItems.length > 0 && totalPendingTagsInView > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#F2B705]/35 bg-[#181A1F] px-3 py-2 text-xs">
            <div className="flex items-center gap-2 min-w-0 text-[#E4E6EB]">
              <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#F2B705]" />
              <span>{t.aiTagReviewBanner(visibleItems.length, totalPendingTagsInView)}</span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => onApproveAllPending(visibleItems.map((i) => i.id))}
                className="inline-flex items-center gap-1 rounded-md bg-[#22C55E]/15 px-2.5 py-1 font-medium text-[#22C55E] hover:bg-[#22C55E]/25 cursor-pointer whitespace-nowrap"
              >
                <Check className="h-3 w-3" />
                <span>{t.aiTagApproveAll}</span>
              </button>
              <button
                type="button"
                onClick={() => onDismissAllPending(visibleItems.map((i) => i.id))}
                className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[#9499A3] hover:bg-[#252831] hover:text-[#EF4444] cursor-pointer whitespace-nowrap"
              >
                <X className="h-3 w-3" />
                <span>{t.aiTagDismissAll}</span>
              </button>
            </div>
          </div>
        )}

        {(searchError || aiTagErrorMessage || decisionErrorMessage || (failedIndexCount > 0 && embeddingErrorMessage)) && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#EF4444]/35 bg-[#EF4444]/10 px-3 py-2 text-xs text-[#FCA5A5]">
            <div className="flex items-center gap-2 min-w-0">
              <AlertCircle className="h-4 w-4 shrink-0 text-[#EF4444]" />
              <span className="truncate">
                {searchError ||
                  (decisionErrorMessage ? `${t.decisionErrorPrefix}: ${decisionErrorMessage}` : null) ||
                  (aiTagErrorMessage ? `${t.aiTagErrorPrefix}: ${aiTagErrorMessage}` : null) ||
                  `${failedIndexCount}: ${embeddingErrorMessage}`}
              </span>
            </div>
            {failedIndexCount > 0 && !searchError && !aiTagErrorMessage && !decisionErrorMessage && (
              <button
                type="button"
                onClick={onRetryIndexing}
                className="inline-flex items-center gap-1 font-medium text-[#F2F3F5] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RefreshCw className="h-3 w-3" />
                <span>{t.retry}</span>
              </button>
            )}
          </div>
        )}

        {selectedIds.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#F2B705]/40 bg-[#1B1D23] px-3 py-2 text-xs">
            <div className="flex flex-wrap items-center gap-3">
              <span className="font-mono font-medium text-[#F2B705] tabular-nums">
                {t.selectedCount(selectedIds.length)}
              </span>
              <button
                type="button"
                onClick={() => onBatchStatus("pick")}
                className="inline-flex items-center gap-1 text-[#E4E6EB] hover:text-[#22C55E] cursor-pointer whitespace-nowrap"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>{t.pickAction}</span>
              </button>
              <button
                type="button"
                onClick={onBatchFavorite}
                className="inline-flex items-center gap-1 text-[#E4E6EB] hover:text-[#F2B705] cursor-pointer whitespace-nowrap"
              >
                <Heart className="h-3.5 w-3.5" />
                <span>{t.favoriteAction}</span>
              </button>
              <button
                type="button"
                onClick={() => onBatchStatus("archive")}
                className="inline-flex items-center gap-1 text-[#E4E6EB] hover:text-[#EF4444] cursor-pointer whitespace-nowrap"
              >
                <Archive className="h-3.5 w-3.5" />
                <span>{t.archiveAction}</span>
              </button>
              <button
                type="button"
                disabled={aiTaggingCount > 0}
                onClick={() => onBatchSuggestTags(selectedIds)}
                className="inline-flex items-center gap-1 font-medium text-[#F2B705] hover:underline disabled:opacity-45 cursor-pointer whitespace-nowrap"
              >
                {aiTaggingCount > 0 ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5" />
                )}
                <span>{t.aiTagButton}</span>
              </button>
              <button
                type="button"
                disabled={decisionEvaluatingCount > 0}
                onClick={() => onBatchEvaluateDecisions(selectedIds)}
                className="inline-flex items-center gap-1 font-medium text-[#F2B705] hover:underline disabled:opacity-45 cursor-pointer whitespace-nowrap"
              >
                {decisionEvaluatingCount > 0 ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Scale className="h-3.5 w-3.5" />
                )}
                <span>{t.decisionButton}</span>
              </button>
              <button
                type="button"
                onClick={onBatchWrapInVault}
                className="inline-flex items-center gap-1 font-medium text-[#E4E6EB] hover:text-[#F2B705] cursor-pointer whitespace-nowrap"
              >
                <Lock className="h-3.5 w-3.5" />
                <span>{t.wrapInVault}</span>
              </button>
              {selectedIds.length === 1 && (
                <button
                  type="button"
                  onClick={() => onEditInStudio(selectedIds[0])}
                  className="inline-flex items-center gap-1 font-medium text-[#E4E6EB] hover:text-[#F2B705] cursor-pointer whitespace-nowrap"
                >
                  <Wand2 className="h-3.5 w-3.5" />
                  <span>{t.editInStudio}</span>
                </button>
              )}

              {albums.length > 0 && (
                <div className="flex items-center gap-1">
                  <FolderPlus className="h-3.5 w-3.5 text-[#9499A3]" />
                  <select
                    aria-label={t.addToAlbumPlaceholder}
                    value={albumMenuId}
                    onChange={(e) => {
                      const id = e.target.value;
                      if (id) {
                        onBatchAssignAlbum(id);
                        setAlbumMenuId("");
                      }
                    }}
                    className="rounded border border-[#2F333E] bg-[#111214] px-2 py-1 text-xs text-[#F2F3F5] focus:border-[#F2B705] focus:outline-none cursor-pointer"
                  >
                    <option value="">{t.addToAlbumPlaceholder}</option>
                    {albums.map((album) => (
                      <option key={album.id} value={album.id}>
                        {album.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            <div className="flex items-center gap-3">
              {confirmBatchDelete ? (
                <div className="flex items-center gap-2">
                  <span className="text-[#FCA5A5]">{t.confirmDeleteQuestion}</span>
                  <button
                    type="button"
                    onClick={() => {
                      onBatchDelete();
                      setConfirmBatchDelete(false);
                    }}
                    className="rounded bg-[#EF4444] px-2 py-0.5 font-medium text-white cursor-pointer"
                  >
                    {t.confirm}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmBatchDelete(false)}
                    className="text-[#9499A3] hover:text-[#F2F3F5] cursor-pointer"
                  >
                    {t.cancel}
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmBatchDelete(true)}
                  className="inline-flex items-center gap-1 text-[#9499A3] hover:text-[#EF4444] cursor-pointer whitespace-nowrap"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>{t.delete}</span>
                </button>
              )}
              <button
                type="button"
                onClick={onClearSelection}
                className="text-[#9499A3] hover:text-[#F2F3F5] cursor-pointer whitespace-nowrap"
              >
                {t.clear}
              </button>
            </div>
          </div>
        )}
      </div>

      <div ref={scrollContainerRef} className="flex-1 overflow-y-auto px-4 py-5 md:px-6">
        {visibleItems.length > 0 ? (
          isTimelineMode ? (
            <div className="flex flex-col gap-8">
              {groupItemsByYearAndDate(
                visibleItems,
                sortBy === "oldest" ? "asc" : "desc"
              ).map((yearGroup) => (
                <section key={yearGroup.year} className="flex flex-col gap-5">
                  <div className="folio-section-enter flex items-baseline justify-between border-b border-[#262930] pb-2">
                    <div className="flex items-center gap-2.5">
                      <Calendar className="h-4 w-4 text-[#F2B705]" />
                      <h2 className="font-display text-lg font-semibold text-[#F2F3F5] tabular-nums">
                        {yearGroup.year}
                      </h2>
                    </div>
                    <span className="font-mono text-xs text-[#9499A3] tabular-nums">
                      {t.itemCount(yearGroup.totalCount)}
                    </span>
                  </div>

                  <div className="flex flex-col gap-6">
                    {yearGroup.dates.map((dateGroup) => (
                      <div key={dateGroup.dateKey} className="flex flex-col gap-3">
                        <div className="folio-section-enter flex items-baseline justify-between">
                          <h3 className="text-xs font-medium uppercase tracking-wider text-[#C5C9D1]">
                            {formatDateKeyLabel(dateGroup.dateKey, t.dateLocale, false)}
                          </h3>
                          <span className="font-mono text-[11px] text-[#7D828D] tabular-nums">
                            {dateGroup.items.length}
                          </span>
                        </div>
                        <div className={`grid items-start ${getGridClass(gridDensity)}`}>
                          {dateGroup.items.map((item) => (
                            <div key={item.id} ref={registerItemRef(item.id)}>
                              <MediaTile
                                item={item}
                                thumbnailUrl={thumbnailUrls.get(item.id) ?? item.sampleUrl ?? null}
                                aspectMode={aspectMode}
                                selected={selectedSet.has(item.id)}
                                selectedIds={selectedIds}
                                matchScore={similarityScores?.get(item.id) ?? null}
                                onSelect={onSelectTile}
                                onOpenTriage={onOpenTriage}
                                onTogglePick={onTogglePick}
                                onToggleFavorite={onToggleFavorite}
                                onFindSimilar={onFindSimilar}
                              />
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              ))}
            </div>
          ) : (
            <div className={`grid items-start ${getGridClass(gridDensity)}`}>
              {visibleItems.map((item) => (
                <div key={item.id} ref={registerItemRef(item.id)}>
                  <MediaTile
                    item={item}
                    thumbnailUrl={thumbnailUrls.get(item.id) ?? item.sampleUrl ?? null}
                    aspectMode={aspectMode}
                    selected={selectedSet.has(item.id)}
                    selectedIds={selectedIds}
                    matchScore={similarityScores?.get(item.id) ?? null}
                    onSelect={onSelectTile}
                    onOpenTriage={onOpenTriage}
                    onTogglePick={onTogglePick}
                    onToggleFavorite={onToggleFavorite}
                    onFindSimilar={onFindSimilar}
                  />
                </div>
              ))}
            </div>
          )
        ) : (
          <div className="folio-section-enter flex h-full min-h-[320px] flex-col items-center justify-center rounded-2xl border border-dashed border-[#2C303A] bg-[#141518] px-6 py-12 text-center">
            <Upload className="mb-3 h-8 w-8 text-[#6B707B]" />
            <h2 className="font-display text-base font-semibold text-[#F2F3F5]">
              {allItemsCount === 0
                ? t.emptyDarkroomTitle
                : activeFilter.kind === "suggestions"
                  ? t.tagSuggestionsView
                  : activeQueryLabel || similarAnchor || activeExifFilterCount > 0
                    ? t.emptyNoMatchTitle
                    : t.emptyCollectionTitle}
            </h2>
            <p className="mt-1.5 max-w-md text-sm text-[#9499A3]">
              {allItemsCount === 0
                ? t.emptyDarkroomBody
                : activeFilter.kind === "suggestions"
                  ? t.aiTagEmptySuggestions
                  : t.emptyCollectionBody}
            </p>
            <div className="mt-5 flex items-center gap-3">
              {activeExifFilterCount > 0 && (
                <button
                  type="button"
                  onClick={onResetExifFilter}
                  className="rounded-lg border border-[#2F333E] bg-[#1F2229] px-4 py-2 text-xs font-medium text-[#F2F3F5] hover:bg-[#252831] cursor-pointer"
                >
                  {t.exifFilterReset}
                </button>
              )}
              {(activeQueryLabel || similarAnchor) && (
                <button
                  type="button"
                  onClick={onClearSearch}
                  className="rounded-lg border border-[#2F333E] bg-[#1F2229] px-4 py-2 text-xs font-medium text-[#F2F3F5] hover:bg-[#252831] cursor-pointer"
                >
                  {t.clearSearch}
                </button>
              )}
              <button
                type="button"
                onClick={onAddMediaClick}
                className="rounded-lg bg-[#F2B705] px-4 py-2 text-xs font-semibold text-[#111214] hover:bg-[#F5C533] cursor-pointer"
              >
                {t.addMedia}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
