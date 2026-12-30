import { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  Aperture,
  Archive,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Film,
  Heart,
  Inbox,
  Loader2,
  PanelRightClose,
  PanelRightOpen,
  Scale,
  ScanSearch,
  Sparkles,
  Trash2,
  Wand2,
  X,
} from "lucide-react";
import { useI18n } from "../lib/i18n";
import {
  formatBytes,
  formatDuration,
  formatMatchPercent,
  formatShortDate,
  safeSrc,
} from "../lib/mediaProcessing";
import type { Album, MediaItem, MediaStatus } from "../types/media";
import { AnimatePhotoModal } from "./AnimatePhotoModal";
import { ExifModal } from "./ExifModal";

interface TriageViewProps {
  items: MediaItem[];
  activeId: string | null;
  albums: Album[];
  thumbnailUrls: Map<string, string>;
  similarityScores: Map<string, number> | null;
  loadFullMediaUrl: (item: MediaItem) => Promise<string | null>;
  loadSourceBlob: (item: MediaItem) => Promise<Blob | null>;
  onSelectActiveId: (id: string) => void;
  onUpdateItem: (
    id: string,
    patch: Partial<Pick<MediaItem, "title" | "note" | "tags" | "status" | "favorite" | "albumIds">>
  ) => void;
  onDeleteItem: (id: string) => void;
  onFindSimilar: (id: string) => void;
  onEditInStudio: (id: string) => void;
  onSuggestTags: (id: string) => void;
  onEvaluateDecision: (id: string) => void;
  onSaveAnimatedVideo: (payload: {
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
  onApprovePendingTag: (id: string, tag: string) => void;
  onDismissPendingTag: (id: string, tag: string) => void;
  onApproveAllPending: (id: string) => void;
  onDismissAllPending: (id: string) => void;
  onExitTriage: () => void;
}

export function TriageView({
  items,
  activeId,
  albums,
  thumbnailUrls,
  similarityScores,
  loadFullMediaUrl,
  loadSourceBlob,
  onSelectActiveId,
  onUpdateItem,
  onDeleteItem,
  onFindSimilar,
  onEditInStudio,
  onSuggestTags,
  onEvaluateDecision,
  onSaveAnimatedVideo,
  onApprovePendingTag,
  onDismissPendingTag,
  onApproveAllPending,
  onDismissAllPending,
  onExitTriage,
}: TriageViewProps) {
  const { t } = useI18n();
  const [inspectorOpen, setInspectorOpen] = useState(true);
  const [exifOpen, setExifOpen] = useState(false);
  const [animateOpen, setAnimateOpen] = useState(false);
  const [fullUrl, setFullUrl] = useState<string | null>(null);
  const [titleDraft, setTitleDraft] = useState("");
  const [noteDraft, setNoteDraft] = useState("");
  const [tagsDraft, setTagsDraft] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const activeThumbRef = useRef<HTMLButtonElement | null>(null);

  const currentIndex = items.findIndex((i) => i.id === activeId);
  const currentItem = currentIndex >= 0 ? items[currentIndex] : items[0] ?? null;
  const effectiveIndex = currentIndex >= 0 ? currentIndex : currentItem ? 0 : -1;

  useEffect(() => {
    if (!currentItem) {
      setFullUrl(null);
      return;
    }
    setTitleDraft(currentItem.title);
    setNoteDraft(currentItem.note);
    setTagsDraft(currentItem.tags.join(", "));
    setConfirmDelete(false);

    let revokedUrl: string | null = null;
    let cancelled = false;
    setFullUrl(thumbnailUrls.get(currentItem.id) ?? currentItem.sampleUrl ?? null);

    loadFullMediaUrl(currentItem).then((url) => {
      if (cancelled) {
        if (url && url.startsWith("blob:")) URL.revokeObjectURL(url);
        return;
      }
      if (url) {
        if (url.startsWith("blob:")) revokedUrl = url;
        setFullUrl(url);
      }
    });

    return () => {
      cancelled = true;
      if (revokedUrl) URL.revokeObjectURL(revokedUrl);
    };
  }, [currentItem?.id]);

  // Keep tagsDraft synced when pending AI tags are approved externally
  useEffect(() => {
    if (!currentItem) return;
    setTagsDraft(currentItem.tags.join(", "));
  }, [currentItem?.tags]);

  useEffect(() => {
    activeThumbRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "center" });
  }, [currentItem?.id]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target;
      const isTyping =
        target instanceof HTMLElement &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable);

      if (exifOpen) {
        if (event.key === "Escape" || (!isTyping && event.key.toLowerCase() === "i")) {
          event.preventDefault();
          event.stopPropagation();
          setExifOpen(false);
        } else if (!isTyping && !event.metaKey && !event.ctrlKey) {
          const k = event.key.toLowerCase();
          if (
            ["p", "x", "f", "s", "z", "j", "k"].includes(k) ||
            /^[1-9]$/.test(k) ||
            k === "arrowleft" ||
            k === "arrowright"
          ) {
            event.stopPropagation();
          }
        }
        return;
      }

      if (!isTyping && !event.metaKey && !event.ctrlKey && event.key.toLowerCase() === "i" && currentItem) {
        event.preventDefault();
        setExifOpen(true);
      }
    };

    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [exifOpen, currentItem]);

  const goPrev = () => {
    if (items.length === 0) return;
    const prevIdx = (effectiveIndex - 1 + items.length) % items.length;
    onSelectActiveId(items[prevIdx].id);
  };

  const goNext = () => {
    if (items.length === 0) return;
    const nextIdx = (effectiveIndex + 1) % items.length;
    onSelectActiveId(items[nextIdx].id);
  };

  const commitTitle = () => {
    if (!currentItem) return;
    const trimmed = titleDraft.trim();
    if (trimmed && trimmed !== currentItem.title) {
      onUpdateItem(currentItem.id, { title: trimmed });
    } else {
      setTitleDraft(currentItem.title);
    }
  };

  const commitNote = () => {
    if (!currentItem) return;
    if (noteDraft !== currentItem.note) {
      onUpdateItem(currentItem.id, { note: noteDraft });
    }
  };

  const commitTags = () => {
    if (!currentItem) return;
    const nextTags = tagsDraft
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const same =
      nextTags.length === currentItem.tags.length &&
      nextTags.every((s, i) => s === currentItem.tags[i]);
    if (!same) {
      onUpdateItem(currentItem.id, { tags: nextTags });
    }
  };

  const toggleAlbum = (albumId: string) => {
    if (!currentItem) return;
    const exists = currentItem.albumIds.includes(albumId);
    const nextAlbumIds = exists
      ? currentItem.albumIds.filter((id) => id !== albumId)
      : [...currentItem.albumIds, albumId];
    onUpdateItem(currentItem.id, { albumIds: nextAlbumIds });
  };

  if (!currentItem) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center bg-[#0C0D0F] px-6 text-center">
        <p className="font-display text-base font-semibold text-[#F2F3F5]">{t.triageEmptyTitle}</p>
        <p className="mt-1.5 text-sm text-[#9499A3]">{t.triageEmptyBody}</p>
        <button
          type="button"
          onClick={onExitTriage}
          className="mt-4 rounded-lg bg-[#F2B705] px-4 py-2 text-xs font-semibold text-[#111214] hover:bg-[#F5C533] cursor-pointer"
        >
          {t.backToLibrary}
        </button>
      </div>
    );
  }

  const matchScore = similarityScores?.get(currentItem.id) ?? null;

  return (
    <div className="flex min-w-0 flex-1 flex-col overflow-hidden bg-[#0C0D0F]">
      <div className="flex h-12 items-center justify-between gap-4 border-b border-[#22252C] bg-[#141518] px-4">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onExitTriage}
            className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-[#C5C9D1] hover:bg-[#1F2229] hover:text-[#F2F3F5] cursor-pointer whitespace-nowrap shrink-0"
          >
            <X className="h-3.5 w-3.5" />
            <span>{t.triageExit}</span>
          </button>
          <span className="font-mono text-xs text-[#9499A3] tabular-nums whitespace-nowrap shrink-0">
            {effectiveIndex + 1} / {items.length}
          </span>
          <span className="truncate text-sm font-medium text-[#F2F3F5]">{currentItem.title}</span>
          {matchScore !== null && (
            <span className="font-mono text-xs text-[#F2B705] tabular-nums whitespace-nowrap shrink-0">
              {formatMatchPercent(matchScore)} {t.matchSuffix}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {currentItem.mediaType === "image" && (
            <button
              type="button"
              onClick={() => setAnimateOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#F2B705]/40 bg-[#F2B705]/10 px-2.5 py-1.5 text-xs font-medium text-[#F2B705] hover:bg-[#F2B705]/20 cursor-pointer whitespace-nowrap"
            >
              <Film className="h-3.5 w-3.5" />
              <span className="hidden lg:inline">{t.animateButtonTriage}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => onEditInStudio(currentItem.id)}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#2F333E] bg-[#1F2229] px-2.5 py-1.5 text-xs font-medium text-[#F2F3F5] hover:bg-[#252831] cursor-pointer whitespace-nowrap"
          >
            <Wand2 className="h-3.5 w-3.5 text-[#F2B705]" />
            <span>{t.editInStudio}</span>
          </button>
          <button
            type="button"
            onClick={() => setExifOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#2F333E] bg-[#1F2229] px-2.5 py-1.5 text-xs font-medium text-[#F2F3F5] hover:bg-[#252831] cursor-pointer whitespace-nowrap"
          >
            <Aperture className="h-3.5 w-3.5 text-[#F2B705]" />
            <span>{t.exifButton}</span>
          </button>
          <button
            type="button"
            onClick={() => onFindSimilar(currentItem.id)}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#2F333E] bg-[#1F2229] px-2.5 py-1.5 text-xs font-medium text-[#F2F3F5] hover:bg-[#252831] cursor-pointer whitespace-nowrap"
          >
            <ScanSearch className="h-3.5 w-3.5 text-[#F2B705]" />
            <span>{t.findSimilar}</span>
          </button>
          <button
            type="button"
            onClick={() => setInspectorOpen((v) => !v)}
            aria-label={inspectorOpen ? t.hideInspector : t.showInspector}
            className="flex h-8 w-8 items-center justify-center rounded-md text-[#9499A3] hover:bg-[#1F2229] hover:text-[#F2F3F5] cursor-pointer"
          >
            {inspectorOpen ? (
              <PanelRightClose className="h-4 w-4" />
            ) : (
              <PanelRightOpen className="h-4 w-4" />
            )}
          </button>
        </div>
      </div>

      <div className="flex min-h-0 flex-1 overflow-hidden">
        <div className="relative flex min-w-0 flex-1 items-center justify-center bg-[#0C0D0F] p-4 md:p-8">
          <button
            type="button"
            onClick={goPrev}
            aria-label={t.previousItem}
            className="absolute left-3 top-1/2 z-10 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-[#262930] bg-[#181A1F]/90 text-[#F2F3F5] transition-colors hover:border-[#414754] hover:bg-[#252831] cursor-pointer"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>

          {currentItem.mediaType === "video" && fullUrl ? (
            <video
              key={currentItem.id}
              src={safeSrc(fullUrl)}
              controls
              playsInline
              className="max-h-full max-w-full rounded-lg bg-black shadow-2xl"
            />
          ) : fullUrl ? (
            <img
              key={currentItem.id}
              src={safeSrc(fullUrl)}
              alt={currentItem.title}
              referrerPolicy="no-referrer"
              className="max-h-full max-w-full rounded-lg object-contain select-none"
            />
          ) : (
            <div className="text-sm text-[#9499A3]">{t.loadingPreview}</div>
          )}

          <button
            type="button"
            onClick={goNext}
            aria-label={t.nextItem}
            className="absolute right-3 top-1/2 z-10 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-[#262930] bg-[#181A1F]/90 text-[#F2F3F5] transition-colors hover:border-[#414754] hover:bg-[#252831] cursor-pointer"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        </div>

        {inspectorOpen && (
          <aside className="hidden md:flex w-[300px] shrink-0 flex-col gap-5 overflow-y-auto border-l border-[#22252C] bg-[#181A1F] p-4">
            <div>
              <h2 className="mb-2 text-xs font-medium text-[#9499A3]">{t.decisionHeading}</h2>
              <div className="grid grid-cols-3 gap-1 rounded-lg border border-[#262930] bg-[#111214] p-0.5">
                {(
                  [
                    { id: "inbox", label: t.inboxStatus, icon: Inbox },
                    { id: "pick", label: t.pickAction, icon: CheckCircle2 },
                    { id: "archive", label: t.archive, icon: Archive },
                  ] as Array<{ id: MediaStatus; label: string; icon: typeof Inbox }>
                ).map((opt) => {
                  const Icon = opt.icon;
                  const active = currentItem.status === opt.id;
                  const activeClass =
                    opt.id === "pick"
                      ? "bg-[#22C55E]/20 text-[#22C55E]"
                      : opt.id === "archive"
                        ? "bg-[#EF4444]/20 text-[#EF4444]"
                        : "bg-[#252831] text-[#F2F3F5]";
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onUpdateItem(currentItem.id, { status: opt.id })}
                      className={`inline-flex items-center justify-center gap-1 rounded-md py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                        active ? activeClass : "text-[#9499A3] hover:text-[#F2F3F5]"
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      <span className="truncate">{opt.label}</span>
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => onUpdateItem(currentItem.id, { favorite: !currentItem.favorite })}
                className={`mt-2 flex w-full items-center justify-center gap-1.5 rounded-lg border py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  currentItem.favorite
                    ? "border-[#F2B705]/50 bg-[#F2B705]/15 text-[#F2B705]"
                    : "border-[#262930] bg-[#111214] text-[#C5C9D1] hover:border-[#3A3F4B]"
                }`}
              >
                <Heart className={`h-3.5 w-3.5 ${currentItem.favorite ? "fill-current" : ""}`} />
                <span>{currentItem.favorite ? t.favorited : t.markFavorite}</span>
              </button>

              {/* Calm personal AI Decision 2 check (no stats clutter) */}
              {currentItem.mediaType === "image" && (
                <div className="mt-3 rounded-lg border border-[#262930] bg-[#141518] p-2.5 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-medium text-[#9499A3] truncate">
                      {t.decisionSectionTitle}
                    </span>
                    <button
                      type="button"
                      disabled={currentItem.decisionStatus === "evaluating"}
                      onClick={() => onEvaluateDecision(currentItem.id)}
                      className="inline-flex items-center gap-1 rounded-md border border-[#2F333E] bg-[#1F2229] px-2 py-1 text-[11px] font-medium text-[#F2B705] transition-colors hover:border-[#F2B705]/50 hover:bg-[#252831] disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0"
                    >
                      {currentItem.decisionStatus === "evaluating" ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <Scale className="h-3 w-3" />
                      )}
                      <span>
                        {currentItem.decisionStatus === "evaluating"
                          ? t.decisionEvaluatingSingle
                          : currentItem.decision
                            ? t.decisionRescanButton
                            : t.decisionSingleButton}
                      </span>
                    </button>
                  </div>

                  {currentItem.decisionStatus === "error" && currentItem.decisionError && (
                    <p className="flex items-start gap-1.5 text-[11px] leading-snug text-[#FCA5A5]">
                      <AlertCircle className="mt-0.5 h-3 w-3 shrink-0 text-[#EF4444]" />
                      <span>{currentItem.decisionError}</span>
                    </p>
                  )}

                  {currentItem.decision && (
                    <div className="space-y-2 border-t border-[#262930] pt-2 text-xs">
                      <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px]">
                        <span
                          className={`font-medium ${
                            currentItem.decision.keepRecommendation === "keep"
                              ? "text-[#22C55E]"
                              : currentItem.decision.keepRecommendation === "archive"
                                ? "text-[#FCA5A5]"
                                : "text-[#F2B705]"
                          }`}
                        >
                          {currentItem.decision.keepRecommendation === "keep"
                            ? t.decisionKeepLabel
                            : currentItem.decision.keepRecommendation === "archive"
                              ? t.decisionArchiveLabel
                              : t.decisionReviewLabel}
                        </span>
                        <span aria-hidden="true" className="text-[#5A606D]">·</span>
                        <span className="text-[#D1D5DB]">
                          {t.decisionCategoryNames[currentItem.decision.category] ??
                            currentItem.decision.category}
                        </span>
                        <span aria-hidden="true" className="text-[#5A606D]">·</span>
                        <span className="text-[#9499A3]">
                          {t.decisionQualityLevels[currentItem.decision.qualityLevel] ??
                            t.decisionQualityLevels[2]}
                        </span>
                      </div>

                      {currentItem.decision.keepRecommendation === "keep" &&
                        currentItem.status !== "pick" && (
                          <button
                            type="button"
                            onClick={() => onUpdateItem(currentItem.id, { status: "pick" })}
                            className="inline-flex w-full items-center justify-center gap-1 rounded-md bg-[#22C55E]/15 px-2.5 py-1.5 text-[11px] font-medium text-[#22C55E] hover:bg-[#22C55E]/25 cursor-pointer"
                          >
                            <CheckCircle2 className="h-3 w-3" />
                            <span>{t.decisionApplyPick}</span>
                          </button>
                        )}
                      {currentItem.decision.keepRecommendation === "archive" &&
                        currentItem.status !== "archive" && (
                          <button
                            type="button"
                            onClick={() => onUpdateItem(currentItem.id, { status: "archive" })}
                            className="inline-flex w-full items-center justify-center gap-1 rounded-md bg-[#EF4444]/15 px-2.5 py-1.5 text-[11px] font-medium text-[#FCA5A5] hover:bg-[#EF4444]/25 cursor-pointer"
                          >
                            <Archive className="h-3 w-3" />
                            <span>{t.decisionApplyArchive}</span>
                          </button>
                        )}
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="space-y-1.5 border-t border-[#262930] pt-4 text-xs">
              <div className="flex justify-between gap-2">
                <span className="text-[#9499A3]">{t.dimensions}</span>
                <span className="font-mono text-[#F2F3F5] tabular-nums">
                  {currentItem.width}×{currentItem.height}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#9499A3]">{t.fileSize}</span>
                <span className="font-mono text-[#F2F3F5] tabular-nums">
                  {formatBytes(currentItem.sizeBytes)}
                </span>
              </div>
              {currentItem.mediaType === "video" && (
                <div className="flex justify-between gap-2">
                  <span className="text-[#9499A3]">{t.duration}</span>
                  <span className="font-mono text-[#F2F3F5] tabular-nums">
                    {formatDuration(currentItem.durationSec)}
                  </span>
                </div>
              )}
              <div className="flex justify-between gap-2">
                <span className="text-[#9499A3]">{t.captured}</span>
                <span className="font-mono text-[#F2F3F5] tabular-nums">
                  {formatShortDate(currentItem.createdAt)}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#9499A3]">{t.filename}</span>
                <span className="truncate font-mono text-[#C5C9D1]" title={currentItem.fileName}>
                  {currentItem.fileName}
                </span>
              </div>
            </div>

            <div className="space-y-3 border-t border-[#262930] pt-4">
              <label className="block">
                <span className="mb-1 block text-xs text-[#9499A3]">{t.titleLabel}</span>
                <input
                  type="text"
                  value={titleDraft}
                  onChange={(e) => setTitleDraft(e.target.value)}
                  onBlur={commitTitle}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") e.currentTarget.blur();
                  }}
                  className="w-full rounded-md border border-[#2A2D36] bg-[#111214] px-2.5 py-1.5 text-xs text-[#F2F3F5] focus:border-[#F2B705] focus:outline-none"
                />
              </label>

              <label className="block">
                <span className="mb-1 block text-xs text-[#9499A3]">{t.tagsLabel}</span>
                <input
                  type="text"
                  value={tagsDraft}
                  onChange={(e) => setTagsDraft(e.target.value)}
                  onBlur={commitTags}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") e.currentTarget.blur();
                  }}
                  placeholder={t.tagsPlaceholder}
                  className="w-full rounded-md border border-[#2A2D36] bg-[#111214] px-2.5 py-1.5 text-xs text-[#F2F3F5] placeholder:text-[#6B707B] focus:border-[#F2B705] focus:outline-none"
                />
              </label>

              {/* Manual AI Czech Tag Suggestions */}
              <div className="rounded-lg border border-[#262930] bg-[#141518] p-2.5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-medium text-[#9499A3] truncate">
                    {t.aiTagManualNote}
                  </span>
                  <button
                    type="button"
                    disabled={currentItem.aiTagStatus === "scanning"}
                    onClick={() => onSuggestTags(currentItem.id)}
                    className="inline-flex items-center gap-1 rounded-md border border-[#2F333E] bg-[#1F2229] px-2 py-1 text-[11px] font-medium text-[#F2B705] transition-colors hover:border-[#F2B705]/50 hover:bg-[#252831] disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    {currentItem.aiTagStatus === "scanning" ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : (
                      <Sparkles className="h-3 w-3" />
                    )}
                    <span>
                      {currentItem.aiTagStatus === "scanning"
                        ? t.aiTagScanningSingle
                        : (currentItem.pendingTags?.length ?? 0) > 0
                          ? t.aiTagRescanButton
                          : t.aiTagSingleButton}
                    </span>
                  </button>
                </div>

                {currentItem.aiTagStatus === "error" && currentItem.aiTagError && (
                  <p className="flex items-start gap-1.5 text-[11px] leading-snug text-[#FCA5A5]">
                    <AlertCircle className="mt-0.5 h-3 w-3 shrink-0 text-[#EF4444]" />
                    <span>{currentItem.aiTagError}</span>
                  </p>
                )}

                {currentItem.pendingTags && currentItem.pendingTags.length > 0 && (
                  <div className="space-y-2 border-t border-[#262930] pt-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-medium text-[#F2F3F5]">
                        {t.aiTagPendingTitle} ({currentItem.pendingTags.length})
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {currentItem.pendingTags.map((tag) => (
                        <span
                          key={tag}
                          className="inline-flex items-center rounded-md border border-[#F2B705]/35 bg-[#F2B705]/10 text-[11px] text-[#F2F3F5]"
                        >
                          <button
                            type="button"
                            onClick={() => onApprovePendingTag(currentItem.id, tag)}
                            title={t.aiTagApproveOne(tag)}
                            className="inline-flex items-center gap-1 px-2 py-0.5 hover:bg-[#22C55E]/20 hover:text-[#22C55E] rounded-l-md transition-colors cursor-pointer"
                          >
                            <span>{tag}</span>
                            <Check className="h-2.5 w-2.5 opacity-75" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDismissPendingTag(currentItem.id, tag)}
                            aria-label={t.aiTagDismissOne(tag)}
                            title={t.aiTagDismissOne(tag)}
                            className="px-1 py-0.5 text-[#9499A3] hover:bg-[#EF4444]/20 hover:text-[#EF4444] rounded-r-md transition-colors cursor-pointer"
                          >
                            <X className="h-2.5 w-2.5" />
                          </button>
                        </span>
                      ))}
                    </div>
                    <p className="text-[10px] leading-snug text-[#7D828D]">{t.aiTagPendingHint}</p>
                    <div className="flex items-center gap-2 pt-0.5">
                      <button
                        type="button"
                        onClick={() => onApproveAllPending(currentItem.id)}
                        className="inline-flex flex-1 items-center justify-center gap-1 rounded-md bg-[#22C55E]/15 px-2 py-1 text-[11px] font-medium text-[#22C55E] hover:bg-[#22C55E]/25 cursor-pointer"
                      >
                        <Check className="h-3 w-3" />
                        <span>{t.aiTagApproveAll}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onDismissAllPending(currentItem.id)}
                        className="inline-flex flex-1 items-center justify-center gap-1 rounded-md border border-[#2F333E] bg-[#181A1F] px-2 py-1 text-[11px] font-medium text-[#9499A3] hover:text-[#EF4444] cursor-pointer"
                      >
                        <X className="h-3 w-3" />
                        <span>{t.aiTagDismissAll}</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <label className="block">
                <span className="mb-1 block text-xs text-[#9499A3]">{t.notesLabel}</span>
                <textarea
                  rows={2}
                  value={noteDraft}
                  onChange={(e) => setNoteDraft(e.target.value)}
                  onBlur={commitNote}
                  placeholder={t.notesPlaceholder}
                  className="w-full resize-none rounded-md border border-[#2A2D36] bg-[#111214] px-2.5 py-1.5 text-xs text-[#F2F3F5] placeholder:text-[#6B707B] focus:border-[#F2B705] focus:outline-none"
                />
              </label>
            </div>

            <div className="border-t border-[#262930] pt-4">
              <h2 className="mb-2 text-xs font-medium text-[#9499A3]">{t.albumsHeading}</h2>
              <div className="space-y-1">
                {albums.map((album, idx) => {
                  const assigned = currentItem.albumIds.includes(album.id);
                  return (
                    <button
                      key={album.id}
                      type="button"
                      onClick={() => toggleAlbum(album.id)}
                      className={`flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-xs transition-colors cursor-pointer ${
                        assigned
                          ? "bg-[#F2B705]/15 text-[#F2F3F5]"
                          : "text-[#C5C9D1] hover:bg-[#1F2229]"
                      }`}
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <span
                          className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                            assigned
                              ? "border-[#F2B705] bg-[#F2B705] text-[#111214]"
                              : "border-[#3A3F4B]"
                          }`}
                        >
                          {assigned && <Check className="h-3 w-3 stroke-[3]" />}
                        </span>
                        <span className="truncate">{album.name}</span>
                      </span>
                      {idx < 9 && (
                        <span className="font-mono text-[11px] text-[#7D828D] tabular-nums">
                          {idx + 1}
                        </span>
                      )}
                    </button>
                  );
                })}
                {albums.length === 0 && (
                  <p className="text-xs text-[#7D828D]">{t.createAlbumsHint}</p>
                )}
              </div>
            </div>

            <div className="mt-auto border-t border-[#262930] pt-4">
              {confirmDelete ? (
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="text-[#FCA5A5]">{t.deletePermanentQuestion}</span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onDeleteItem(currentItem.id)}
                      className="rounded bg-[#EF4444] px-2.5 py-1 font-medium text-white cursor-pointer"
                    >
                      {t.delete}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(false)}
                      className="text-[#9499A3] hover:text-[#F2F3F5] cursor-pointer"
                    >
                      {t.cancel}
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="inline-flex items-center gap-1.5 text-xs text-[#9499A3] hover:text-[#EF4444] cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>{t.deleteItem}</span>
                </button>
              )}
            </div>
          </aside>
        )}
      </div>

      <div className="flex flex-col gap-2 border-t border-[#22252C] bg-[#141518] px-4 py-2.5">
        <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
          {items.map((item) => {
            const thumb = thumbnailUrls.get(item.id) ?? item.sampleUrl ?? null;
            const isCurrent = item.id === currentItem.id;
            return (
              <button
                key={item.id}
                ref={isCurrent ? activeThumbRef : undefined}
                type="button"
                onClick={() => onSelectActiveId(item.id)}
                className={`relative h-12 w-16 shrink-0 overflow-hidden rounded-md border transition-colors cursor-pointer ${
                  isCurrent
                    ? "border-[#F2B705] ring-1 ring-[#F2B705]"
                    : "border-[#262930] opacity-65 hover:opacity-100"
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
                  <div className="h-full w-full bg-[#1F2229]" />
                )}
                {item.status === "pick" && (
                  <span
                    aria-hidden="true"
                    className="absolute bottom-0 inset-x-0 h-[3px] bg-[#22C55E]"
                  />
                )}
                {item.status === "archive" && (
                  <span
                    aria-hidden="true"
                    className="absolute bottom-0 inset-x-0 h-[3px] bg-[#EF4444]"
                  />
                )}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] text-[#7D828D]">
          <span>{t.triageLegend}</span>
          <span>{t.triageEscLegend}</span>
        </div>
      </div>

      {exifOpen && (
        <ExifModal
          item={currentItem}
          thumbnailUrl={thumbnailUrls.get(currentItem.id) ?? currentItem.sampleUrl ?? null}
          loadSourceBlob={loadSourceBlob}
          onClose={() => setExifOpen(false)}
        />
      )}

      {animateOpen && currentItem.mediaType === "image" && (
        <AnimatePhotoModal
          open={animateOpen}
          item={currentItem}
          thumbnailUrl={thumbnailUrls.get(currentItem.id) ?? currentItem.sampleUrl ?? null}
          loadSourceBlob={loadSourceBlob}
          onSaveToLibrary={onSaveAnimatedVideo}
          onClose={() => setAnimateOpen(false)}
        />
      )}
    </div>
  );
}
