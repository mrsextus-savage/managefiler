import { useMemo, useState, type DragEvent } from "react";
import {
  Archive,
  Calendar,
  CalendarClock,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Film,
  Folder,
  FolderPlus,
  Heart,
  Inbox,
  LayoutGrid,
  Pencil,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { LanguageToggle, useI18n } from "../lib/i18n";
import { formatDateKeyLabel, groupItemsByYearAndDate } from "../lib/timeline";
import { evaluateNaturalLanguageSmartQuery } from "../lib/smartQuery";
import type { Album, MediaItem, SmartFilter } from "../types/media";
import { GlassControls } from "./GlassControls";

interface AlbumSidebarProps {
  items: MediaItem[];
  albums: Album[];
  activeFilter: SmartFilter;
  onSelectFilter: (filter: SmartFilter) => void;
  onCreateAlbum: (name: string) => void;
  onRenameAlbum: (albumId: string, name: string) => void;
  onDeleteAlbum: (albumId: string) => void;
  onDropOnAlbum: (albumId: string, itemIds: string[]) => void;
  onDropOnStatus: (status: "pick" | "archive" | "favorite", itemIds: string[]) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  glassEnabled: boolean;
  glassOpacity: number;
  glassBlur: number;
  onGlassChange: (patch: { glassEnabled?: boolean; glassOpacity?: number; glassBlur?: number }) => void;
}

function extractDroppedIds(event: DragEvent): string[] {
  const raw = event.dataTransfer.getData("application/x-folio-items");
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === "string") : [];
  } catch {
    return [];
  }
}

function isSameFilter(a: SmartFilter, b: SmartFilter): boolean {
  if (a.kind !== b.kind) return false;
  if (a.kind === "album" && b.kind === "album") {
    return a.albumId === b.albumId;
  }
  if (a.kind === "year" && b.kind === "year") {
    return a.year === b.year;
  }
  if (a.kind === "date" && b.kind === "date") {
    return a.dateKey === b.dateKey;
  }
  if (a.kind === "smartQuery" && b.kind === "smartQuery") {
    return a.id === b.id;
  }
  return true;
}

export function AlbumSidebar({
  items,
  albums,
  activeFilter,
  onSelectFilter,
  onCreateAlbum,
  onRenameAlbum,
  onDeleteAlbum,
  onDropOnAlbum,
  onDropOnStatus,
  mobileOpen,
  onCloseMobile,
  glassEnabled,
  glassOpacity,
  glassBlur,
  onGlassChange,
}: AlbumSidebarProps) {
  const { t } = useI18n();
  const [dragOverKey, setDragOverKey] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [newAlbumName, setNewAlbumName] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [expandedYears, setExpandedYears] = useState<Record<number, boolean>>({});

  const nonArchived = useMemo(
    () => items.filter((item) => item.status !== "archive"),
    [items]
  );
  const timelineGroups = useMemo(
    () => groupItemsByYearAndDate(nonArchived, "desc"),
    [nonArchived]
  );

  const activeTimelineYear = useMemo(() => {
    if (activeFilter.kind === "year") return activeFilter.year;
    if (activeFilter.kind === "date") return Number(activeFilter.dateKey.slice(0, 4));
    return null;
  }, [activeFilter]);

  const toggleYear = (year: number) => {
    setExpandedYears((prev) => {
      const defaultOpen =
        activeTimelineYear === year ||
        (activeTimelineYear === null && timelineGroups[0]?.year === year);
      const currentlyOpen = prev[year] !== undefined ? prev[year] : defaultOpen;
      return { ...prev, [year]: !currentlyOpen };
    });
  };

  const counts = {
    all: nonArchived.length,
    timeline: nonArchived.length,
    inbox: items.filter((item) => item.status === "inbox").length,
    picks: items.filter((item) => item.status === "pick").length,
    favorites: items.filter((item) => item.favorite && item.status !== "archive").length,
    videos: nonArchived.filter((item) => item.mediaType === "video").length,
    suggestions: items.filter((item) => (item.pendingTags?.length ?? 0) > 0).length,
    archive: items.filter((item) => item.status === "archive").length,
  };

  const albumCounts = new Map<string, number>();
  for (const item of nonArchived) {
    for (const albumId of item.albumIds) {
      albumCounts.set(albumId, (albumCounts.get(albumId) ?? 0) + 1);
    }
  }

  const smartRows: Array<{
    key: string;
    label: string;
    filter: SmartFilter;
    count: number;
    icon: typeof LayoutGrid;
    dropStatus?: "pick" | "archive" | "favorite";
  }> = [
    { key: "all", label: t.allMedia, filter: { kind: "all" }, count: counts.all, icon: LayoutGrid },
    {
      key: "timeline",
      label: t.timeline,
      filter: { kind: "timeline" },
      count: counts.timeline,
      icon: CalendarClock,
    },
    { key: "inbox", label: t.unassigned, filter: { kind: "inbox" }, count: counts.inbox, icon: Inbox },
    {
      key: "picks",
      label: t.picks,
      filter: { kind: "picks" },
      count: counts.picks,
      icon: CheckCircle2,
      dropStatus: "pick",
    },
    {
      key: "favorites",
      label: t.favorites,
      filter: { kind: "favorites" },
      count: counts.favorites,
      icon: Heart,
      dropStatus: "favorite",
    },
    { key: "videos", label: t.videos, filter: { kind: "videos" }, count: counts.videos, icon: Film },
    {
      key: "suggestions",
      label: t.tagSuggestionsView,
      filter: { kind: "suggestions" },
      count: counts.suggestions,
      icon: Sparkles,
    },
    {
      key: "archive",
      label: t.archive,
      filter: { kind: "archive" },
      count: counts.archive,
      icon: Archive,
      dropStatus: "archive",
    },
  ];

  const smartQueryRows = useMemo(() => {
    const queries = [
      { id: "sq-1", label: "✨ Sunset & Warm", query: "sunset warm" },
      { id: "sq-2", label: "🌟 High Quality HD", query: "high-quality" },
      { id: "sq-3", label: "🎥 Motion Videos", query: "video" },
    ];
    return queries.map((sq) => ({
      ...sq,
      count: nonArchived.filter((item) => evaluateNaturalLanguageSmartQuery(item, sq.query)).length,
      filter: { kind: "smartQuery" as const, query: sq.query, id: sq.id },
      icon: Sparkles,
    }));
  }, [nonArchived]);

  const handleCreateSubmit = () => {
    const trimmed = newAlbumName.trim();
    if (!trimmed) return;
    onCreateAlbum(trimmed);
    setNewAlbumName("");
    setCreating(false);
  };

  const handleRenameSubmit = (albumId: string) => {
    const trimmed = editingName.trim();
    if (trimmed) onRenameAlbum(albumId, trimmed);
    setEditingId(null);
    setEditingName("");
  };

  const sidebarContent = (
    <aside className="flex h-full w-64 flex-col border-r border-[#262930] bg-[#181A1F] select-none">
      <div className="flex items-center justify-between px-4 pt-4 pb-2 lg:hidden">
        <span className="font-display text-sm font-semibold text-[#F2F3F5]">{t.collections}</span>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label={t.dismiss}
          className="rounded-md p-1.5 text-[#9499A3] hover:bg-[#1F2229] hover:text-[#F2F3F5]"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
        <section>
          <h2 className="px-2.5 pb-2 text-xs font-medium text-[#9499A3]">{t.views}</h2>
          <div className="space-y-0.5">
            {smartRows.map((row) => {
              const Icon = row.icon;
              const active = isSameFilter(activeFilter, row.filter);
              const isDropTarget = dragOverKey === row.key;
              return (
                <button
                  key={row.key}
                  type="button"
                  onClick={() => {
                    onSelectFilter(row.filter);
                    onCloseMobile();
                  }}
                  onDragOver={
                    row.dropStatus
                      ? (e) => {
                          if (e.dataTransfer.types.includes("application/x-folio-items")) {
                            e.preventDefault();
                            e.dataTransfer.dropEffect = "move";
                            setDragOverKey(row.key);
                          }
                        }
                      : undefined
                  }
                  onDragLeave={
                    row.dropStatus
                      ? () => {
                          setDragOverKey((cur) => (cur === row.key ? null : cur));
                        }
                      : undefined
                  }
                  onDrop={
                    row.dropStatus
                      ? (e) => {
                          e.preventDefault();
                          setDragOverKey(null);
                          const ids = extractDroppedIds(e);
                          if (ids.length > 0) onDropOnStatus(row.dropStatus!, ids);
                        }
                      : undefined
                  }
                  className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-sm transition-colors cursor-pointer ${
                    isDropTarget
                      ? "bg-[#F2B705]/15 text-[#F2B705] ring-1 ring-[#F2B705]"
                      : active
                        ? "bg-[#252831] text-[#F2F3F5] font-medium"
                        : "text-[#C5C9D1] hover:bg-[#1F2229] hover:text-[#F2F3F5]"
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon className={`h-4 w-4 shrink-0 ${active ? "text-[#F2B705]" : "text-[#9499A3]"}`} />
                    <span className="truncate">{row.label}</span>
                  </span>
                  <span
                    className={`font-mono text-xs tabular-nums shrink-0 ${
                      row.key === "suggestions" && row.count > 0
                        ? "font-medium text-[#F2B705]"
                        : "text-[#9499A3]"
                    }`}
                  >
                    {row.count}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        <section className="pt-2">
          <div className="flex items-center justify-between px-2.5 pb-2">
            <h2 className="text-xs font-medium text-[#F2B705]">✨ Smart AI Albums</h2>
          </div>
          <div className="space-y-0.5">
            {smartQueryRows.map((sq) => {
              const Icon = sq.icon;
              const active = isSameFilter(activeFilter, sq.filter);
              return (
                <button
                  key={sq.id}
                  type="button"
                  onClick={() => {
                    onSelectFilter(sq.filter);
                    onCloseMobile();
                  }}
                  className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-sm transition-colors cursor-pointer ${
                    active
                      ? "bg-[#252831] text-[#F2F3F5] font-medium"
                      : "text-[#C5C9D1] hover:bg-[#1F2229] hover:text-[#F2F3F5]"
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon className={`h-4 w-4 shrink-0 ${active ? "text-[#F2B705]" : "text-[#9499A3]"}`} />
                    <span className="truncate">{sq.label}</span>
                  </span>
                  <span className="font-mono text-xs tabular-nums text-[#9499A3]">{sq.count}</span>
                </button>
              );
            })}
          </div>
        </section>

        <section>
          <div className="flex items-center justify-between px-2.5 pb-2">
            <h2 className="text-xs font-medium text-[#9499A3]">{t.timelineByDate}</h2>
          </div>

          {timelineGroups.length === 0 ? (
            <p className="px-2.5 py-1.5 text-xs text-[#7D828D]">{t.noTimelineDates}</p>
          ) : (
            <div className="space-y-0.5">
              {timelineGroups.map((yearGroup, yearIdx) => {
                const yearFilter: SmartFilter = { kind: "year", year: yearGroup.year };
                const yearActive = isSameFilter(activeFilter, yearFilter);
                const defaultOpen =
                  activeTimelineYear === yearGroup.year ||
                  (activeTimelineYear === null && yearIdx === 0);
                const isOpen =
                  expandedYears[yearGroup.year] !== undefined
                    ? expandedYears[yearGroup.year]
                    : defaultOpen;

                return (
                  <div key={yearGroup.year}>
                    <div
                      className={`flex items-center justify-between gap-1 rounded-lg px-1.5 py-1.5 text-sm transition-colors ${
                        yearActive
                          ? "bg-[#252831] text-[#F2F3F5] font-medium"
                          : "text-[#C5C9D1] hover:bg-[#1F2229] hover:text-[#F2F3F5]"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => toggleYear(yearGroup.year)}
                        aria-label={isOpen ? t.collapseYear : t.expandYear}
                        className="flex h-6 w-6 shrink-0 items-center justify-center rounded text-[#9499A3] hover:text-[#F2F3F5] cursor-pointer"
                      >
                        {isOpen ? (
                          <ChevronDown className="h-3.5 w-3.5" />
                        ) : (
                          <ChevronRight className="h-3.5 w-3.5" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onSelectFilter(yearFilter);
                          onCloseMobile();
                        }}
                        className="flex min-w-0 flex-1 items-center justify-between gap-2 pr-1 text-left cursor-pointer"
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          <Calendar
                            className={`h-3.5 w-3.5 shrink-0 ${yearActive ? "text-[#F2B705]" : "text-[#9499A3]"}`}
                          />
                          <span className="font-mono text-xs tabular-nums">{yearGroup.year}</span>
                        </span>
                        <span className="font-mono text-xs text-[#9499A3] tabular-nums shrink-0">
                          {yearGroup.totalCount}
                        </span>
                      </button>
                    </div>

                    {isOpen && (
                      <div className="ml-5 mt-0.5 space-y-0.5 border-l border-[#262930] pl-2">
                        {yearGroup.dates.map((dateGroup) => {
                          const dateFilter: SmartFilter = {
                            kind: "date",
                            dateKey: dateGroup.dateKey,
                          };
                          const dateActive = isSameFilter(activeFilter, dateFilter);
                          return (
                            <button
                              key={dateGroup.dateKey}
                              type="button"
                              onClick={() => {
                                onSelectFilter(dateFilter);
                                onCloseMobile();
                              }}
                              className={`flex w-full items-center justify-between gap-2 rounded-md px-2 py-1 text-xs transition-colors cursor-pointer ${
                                dateActive
                                  ? "bg-[#252831] font-medium text-[#F2B705]"
                                  : "text-[#9499A3] hover:bg-[#1F2229] hover:text-[#F2F3F5]"
                              }`}
                            >
                              <span className="truncate">
                                {formatDateKeyLabel(dateGroup.dateKey, t.dateLocale, true)}
                              </span>
                              <span className="font-mono text-[11px] tabular-nums shrink-0 opacity-80">
                                {dateGroup.items.length}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section>
          <div className="flex items-center justify-between px-2.5 pb-2">
            <h2 className="text-xs font-medium text-[#9499A3]">{t.albums}</h2>
            <button
              type="button"
              onClick={() => {
                setCreating(true);
                setNewAlbumName("");
              }}
              aria-label={t.newAlbum}
              className="flex h-6 w-6 items-center justify-center rounded-md text-[#9499A3] transition-colors hover:bg-[#1F2229] hover:text-[#F2F3F5] cursor-pointer"
            >
              <FolderPlus className="h-3.5 w-3.5" />
            </button>
          </div>

          {creating && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleCreateSubmit();
              }}
              className="mb-2 flex items-center gap-1.5 px-1"
            >
              <input
                autoFocus
                type="text"
                value={newAlbumName}
                onChange={(e) => setNewAlbumName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Escape") {
                    setCreating(false);
                    setNewAlbumName("");
                  }
                }}
                placeholder={t.albumNamePlaceholder}
                className="min-w-0 flex-1 rounded-md border border-[#343844] bg-[#111214] px-2.5 py-1.5 text-xs text-[#F2F3F5] placeholder:text-[#6B707B] focus:border-[#F2B705] focus:outline-none"
              />
              <button
                type="submit"
                aria-label={t.newAlbum}
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-[#F2B705] text-[#111214] hover:bg-[#F5C533] cursor-pointer"
              >
                <Check className="h-3.5 w-3.5" />
              </button>
            </form>
          )}

          <div className="space-y-0.5">
            {albums.map((album, idx) => {
              const filter: SmartFilter = { kind: "album", albumId: album.id };
              const active = isSameFilter(activeFilter, filter);
              const isDropTarget = dragOverKey === `album:${album.id}`;
              const isEditing = editingId === album.id;
              const isDeleting = confirmDeleteId === album.id;
              const count = albumCounts.get(album.id) ?? 0;

              if (isEditing) {
                return (
                  <form
                    key={album.id}
                    onSubmit={(e) => {
                      e.preventDefault();
                      handleRenameSubmit(album.id);
                    }}
                    className="flex items-center gap-1.5 px-1 py-0.5"
                  >
                    <input
                      autoFocus
                      type="text"
                      value={editingName}
                      onChange={(e) => setEditingName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Escape") {
                          setEditingId(null);
                          setEditingName("");
                        }
                      }}
                      className="min-w-0 flex-1 rounded-md border border-[#F2B705] bg-[#111214] px-2.5 py-1.5 text-xs text-[#F2F3F5] focus:outline-none"
                    />
                    <button
                      type="submit"
                      aria-label="Save album name"
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-[#F2B705] text-[#111214] cursor-pointer"
                    >
                      <Check className="h-3.5 w-3.5" />
                    </button>
                  </form>
                );
              }

              if (isDeleting) {
                return (
                  <div
                    key={album.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-[#EF4444]/40 bg-[#EF4444]/10 px-2.5 py-1.5 text-xs text-[#F2F3F5]"
                  >
                    <span className="truncate">{t.removeAlbumConfirm}</span>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          onDeleteAlbum(album.id);
                          setConfirmDeleteId(null);
                        }}
                        className="rounded px-2 py-0.5 text-[11px] font-medium bg-[#EF4444] text-white cursor-pointer"
                      >
                        {t.delete}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="rounded px-1.5 py-0.5 text-[11px] text-[#C5C9D1] hover:text-white cursor-pointer"
                      >
                        {t.cancel}
                      </button>
                    </div>
                  </div>
                );
              }

              return (
                <div
                  key={album.id}
                  onDragOver={(e) => {
                    if (e.dataTransfer.types.includes("application/x-folio-items")) {
                      e.preventDefault();
                      e.dataTransfer.dropEffect = "move";
                      setDragOverKey(`album:${album.id}`);
                    }
                  }}
                  onDragLeave={() => {
                    setDragOverKey((cur) => (cur === `album:${album.id}` ? null : cur));
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragOverKey(null);
                    const ids = extractDroppedIds(e);
                    if (ids.length > 0) onDropOnAlbum(album.id, ids);
                  }}
                  className={`group flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-sm transition-colors ${
                    isDropTarget
                      ? "bg-[#F2B705]/15 text-[#F2B705] ring-1 ring-[#F2B705]"
                      : active
                        ? "bg-[#252831] text-[#F2F3F5] font-medium"
                        : "text-[#C5C9D1] hover:bg-[#1F2229] hover:text-[#F2F3F5]"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      onSelectFilter(filter);
                      onCloseMobile();
                    }}
                    onDoubleClick={() => {
                      setEditingId(album.id);
                      setEditingName(album.name);
                    }}
                    className="flex min-w-0 flex-1 items-center gap-2.5 text-left cursor-pointer"
                  >
                    <Folder className={`h-4 w-4 shrink-0 ${active ? "text-[#F2B705]" : "text-[#9499A3]"}`} />
                    <span className="truncate">{album.name}</span>
                  </button>

                  <div className="flex items-center gap-1 shrink-0">
                    <div className="hidden group-hover:flex items-center gap-0.5">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(album.id);
                          setEditingName(album.name);
                        }}
                        aria-label={`Rename ${album.name}`}
                        className="rounded p-1 text-[#9499A3] hover:bg-[#2E323D] hover:text-[#F2F3F5] cursor-pointer"
                      >
                        <Pencil className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(album.id)}
                        aria-label={`Delete ${album.name}`}
                        className="rounded p-1 text-[#9499A3] hover:bg-[#EF4444]/20 hover:text-[#EF4444] cursor-pointer"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                    <span className="font-mono text-xs text-[#9499A3] tabular-nums group-hover:hidden">
                      {idx < 9 ? `${idx + 1} · ${count}` : count}
                    </span>
                  </div>
                </div>
              );
            })}

            {albums.length === 0 && !creating && (
              <p className="px-2.5 py-2 text-xs text-[#7D828D]">
                {t.noAlbumsYet}
              </p>
            )}
          </div>
        </section>
      </div>

      <div className="flex flex-col gap-2.5 border-t border-[#262930] px-4 py-3">
        <p className="text-[11px] leading-relaxed text-[#7D828D]">{t.dragHint}</p>
        <div className="flex items-center justify-between gap-2">
          <GlassControls
            enabled={glassEnabled}
            opacity={glassOpacity}
            blur={glassBlur}
            onChange={onGlassChange}
            variant="popover"
          />
          <LanguageToggle compact />
        </div>
      </div>
    </aside>
  );

  return (
    <>
      <div className="hidden lg:block h-[calc(100vh-3.5rem)] shrink-0">{sidebarContent}</div>
      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div className="fixed inset-0 bg-black/70" onClick={onCloseMobile} />
          <div className="relative z-50 h-full">{sidebarContent}</div>
        </div>
      )}
    </>
  );
}
