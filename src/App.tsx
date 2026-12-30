import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type DragEvent,
  type MouseEvent,
} from "react";
import { RotateCcw, Upload, X } from "lucide-react";
import { AlbumSidebar } from "./components/AlbumSidebar";
import { DuplicatesView } from "./components/DuplicatesView";
import {
  EMPTY_EXIF_FILTER,
  matchesExifFilter,
} from "./components/ExifFilterDropdown";
import { ImportExportView } from "./components/ImportExportView";
import { LibraryView } from "./components/LibraryView";
import { StudioEditorView } from "./components/StudioEditorView";
import { TopBar } from "./components/TopBar";
import { TransferView } from "./components/TransferView";
import { TriageView } from "./components/TriageView";
import { Visual3DPreviewerView } from "./components/Visual3DPreviewerView";
import {
  embedMediaBatch,
  embedMediaImage,
  embedTextQuery,
  evaluateDecisionForImage,
  evaluateDecisionsBatch,
  suggestTagsBatch,
  suggestTagsForImage,
} from "./lib/api";
import { evaluateNaturalLanguageSmartQuery } from "./lib/smartQuery";
import { readExifSummaryFromBlob } from "./lib/exif";
import { useI18n } from "./lib/i18n";
import type { UnlockedVaultFile } from "./lib/vault";
import {
  clearAllWorkspaceStores,
  deleteAlbumById,
  deleteItemRecordsOnly,
  deleteItemsByIds,
  getBlob,
  getMetaFlag,
  loadAllAlbums,
  loadAllItems,
  saveAlbum,
  saveAlbumsBatch,
  saveItem,
  saveItemsBatch,
  saveMediaBlobs,
  setMetaFlag,
} from "./lib/db";
import {
  blobToDataUrl,
  dataUrlToBlob,
  processImageBlob,
  processVideoBlob,
  titleFromFileName,
} from "./lib/mediaProcessing";
import { SAMPLE_ALBUMS, SAMPLE_MEDIA_SEED } from "./lib/sampleData";
import { rankByVector } from "./lib/similarity";
import { getCaptureTimestamp, getCaptureYear, toLocalDateKey } from "./lib/timeline";
import type {
  Album,
  AspectMode,
  ExifFilterState,
  ExifFilterSummary,
  ExportManifest,
  GridDensity,
  MediaItem,
  MediaStatus,
  SmartFilter,
  SortMode,
  UiPreferences,
  UndoEntry,
  UndoSnapshotItem,
  ViewMode,
} from "./types/media";

const PREFS_KEY = "folio-ui-prefs-v1";
const META_INITIALIZED = "workspace-initialized-v1";

const DEFAULT_PREFS: UiPreferences = {
  gridDensity: "standard",
  aspectMode: "fit",
  sortBy: "newest",
  duplicateThreshold: 0.78,
  glassEnabled: false,
  glassOpacity: 72,
  glassBlur: 16,
};

function loadPreferences(): UiPreferences {
  try {
    const raw = window.localStorage.getItem(PREFS_KEY);
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw) as Partial<UiPreferences>;
    return {
      gridDensity:
        parsed.gridDensity === "compact" || parsed.gridDensity === "standard" || parsed.gridDensity === "large"
          ? parsed.gridDensity
          : DEFAULT_PREFS.gridDensity,
      aspectMode: parsed.aspectMode === "square" || parsed.aspectMode === "fit" ? parsed.aspectMode : DEFAULT_PREFS.aspectMode,
      sortBy:
        parsed.sortBy === "newest" ||
        parsed.sortBy === "oldest" ||
        parsed.sortBy === "name" ||
        parsed.sortBy === "size" ||
        parsed.sortBy === "quality" ||
        parsed.sortBy === "camera" ||
        parsed.sortBy === "aperture" ||
        parsed.sortBy === "iso"
          ? parsed.sortBy
          : DEFAULT_PREFS.sortBy,
      duplicateThreshold:
        typeof parsed.duplicateThreshold === "number" &&
        parsed.duplicateThreshold >= 0.65 &&
        parsed.duplicateThreshold <= 0.98
          ? parsed.duplicateThreshold
          : DEFAULT_PREFS.duplicateThreshold,
      glassEnabled: typeof parsed.glassEnabled === "boolean" ? parsed.glassEnabled : DEFAULT_PREFS.glassEnabled,
      glassOpacity:
        typeof parsed.glassOpacity === "number" && parsed.glassOpacity >= 35 && parsed.glassOpacity <= 95
          ? Math.round(parsed.glassOpacity)
          : DEFAULT_PREFS.glassOpacity,
      glassBlur:
        typeof parsed.glassBlur === "number" && parsed.glassBlur >= 0 && parsed.glassBlur <= 32
          ? Math.round(parsed.glassBlur)
          : DEFAULT_PREFS.glassBlur,
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

function makeId(prefix: string): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function snapshotItem(item: MediaItem): UndoSnapshotItem {
  return {
    id: item.id,
    status: item.status,
    favorite: item.favorite,
    albumIds: [...item.albumIds],
    title: item.title,
    note: item.note,
    tags: [...item.tags],
    pendingTags: item.pendingTags ? [...item.pendingTags] : undefined,
  };
}

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target.isContentEditable;
}

export default function App() {
  const { t } = useI18n();
  const [hydrated, setHydrated] = useState(false);
  const [items, setItems] = useState<MediaItem[]>([]);
  const [albums, setAlbums] = useState<Album[]>([]);
  const [activeView, setActiveView] = useState<ViewMode>("preview3d");
  const [transferPreselectIds, setTransferPreselectIds] = useState<string[]>([]);
  const [activeFilter, setActiveFilter] = useState<SmartFilter>({ kind: "all" });
  const [prefs, setPrefs] = useState<UiPreferences>(() => loadPreferences());

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [lastSelectedId, setLastSelectedId] = useState<string | null>(null);
  const [triageActiveId, setTriageActiveId] = useState<string | null>(null);
  const [editorActiveId, setEditorActiveId] = useState<string | null>(null);
  const [preview3dActiveId, setPreview3dActiveId] = useState<string | null>(
    "sample-obsidian-sculpture"
  );
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  const [searchInput, setSearchInput] = useState("");
  const [activeQueryLabel, setActiveQueryLabel] = useState<string | null>(null);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [similarityScores, setSimilarityScores] = useState<Map<string, number> | null>(null);
  const [similarAnchorId, setSimilarAnchorId] = useState<string | null>(null);

  const [indexingCount, setIndexingCount] = useState(0);
  const [exifFilter, setExifFilter] = useState<ExifFilterState>(EMPTY_EXIF_FILTER);
  const [exifScanningCount, setExifScanningCount] = useState(0);
  const [embeddingErrorMessage, setEmbeddingErrorMessage] = useState<string | null>(null);
  const [aiTaggingCount, setAiTaggingCount] = useState(0);
  const [aiTagErrorMessage, setAiTagErrorMessage] = useState<string | null>(null);
  const [decisionEvaluatingCount, setDecisionEvaluatingCount] = useState(0);
  const [decisionErrorMessage, setDecisionErrorMessage] = useState<string | null>(null);
  const [globalFileDrop, setGlobalFileDrop] = useState(false);

  const [undoStack, setUndoStack] = useState<UndoEntry[]>([]);
  const [toast, setToast] = useState<{ id: string; text: string; canUndo: boolean } | null>(null);

  const [thumbnailUrls, setThumbnailUrls] = useState<Map<string, string>>(() => new Map());
  const thumbUrlsRef = useRef<Map<string, string>>(new Map());
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const itemsRef = useRef<MediaItem[]>([]);
  const indexingBusyRef = useRef(false);
  const aiTaggingBusyRef = useRef(false);
  const decisionBusyRef = useRef(false);
  const exifScanBusyRef = useRef(false);
  const toastTimerRef = useRef<number | null>(null);
  const dragDepthRef = useRef(0);

  useEffect(() => {
    itemsRef.current = items;
  }, [items]);

  useEffect(() => {
    try {
      window.localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
    } catch {
      // Ignore storage quota errors for lightweight prefs
    }
  }, [prefs]);

  useEffect(() => {
    return () => {
      for (const url of thumbUrlsRef.current.values()) {
        if (url.startsWith("blob:")) URL.revokeObjectURL(url);
      }
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  const showToast = useCallback((text: string, canUndo = false) => {
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    setToast({ id: makeId("toast"), text, canUndo });
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, canUndo ? 5500 : 3200);
  }, []);

  const pushUndo = useCallback((entry: Omit<UndoEntry, "id">) => {
    setUndoStack((prev) => [{ ...entry, id: makeId("undo") }, ...prev.slice(0, 24)]);
  }, []);

  const registerThumbUrl = useCallback((id: string, url: string) => {
    setThumbnailUrls((prev) => {
      const next = new Map(prev);
      const old = next.get(id);
      if (old && old !== url && old.startsWith("blob:")) {
        URL.revokeObjectURL(old);
      }
      next.set(id, url);
      thumbUrlsRef.current = next;
      return next;
    });
  }, []);

  const getEmbeddingPayloadForItem = useCallback(async (item: MediaItem): Promise<string | null> => {
    const thumbBlob = await getBlob(`thumb:${item.id}`);
    if (thumbBlob) {
      return blobToDataUrl(thumbBlob);
    }
    if (item.sampleUrl) {
      const res = await fetch(item.sampleUrl);
      if (!res.ok) return null;
      const blob = await res.blob();
      const processed = await processImageBlob(blob);
      await saveMediaBlobs(item.id, blob, processed.thumbBlob);
      return blobToDataUrl(processed.thumbBlob);
    }
    return null;
  }, []);

  const indexPendingItems = useCallback(
    async (explicitItems?: MediaItem[]) => {
      if (indexingBusyRef.current) return;
      const source = explicitItems ?? itemsRef.current;
      const pending = source.filter(
        (item) => !item.embedding || item.embedding.length === 0
      );
      if (pending.length === 0) return;

      indexingBusyRef.current = true;
      setIndexingCount(pending.length);
      setEmbeddingErrorMessage(null);

      try {
        const chunkSize = 6;
        let remaining = pending.length;
        let encounteredError: string | null = null;

        for (let offset = 0; offset < pending.length; offset += chunkSize) {
          const chunk = pending.slice(offset, offset + chunkSize);
          const payloads: Array<{ id: string; imageBase64: string; mimeType: string }> = [];

          for (const item of chunk) {
            try {
              const dataUrl = await getEmbeddingPayloadForItem(item);
              if (dataUrl) {
                payloads.push({
                  id: item.id,
                  imageBase64: dataUrl,
                  mimeType: "image/jpeg",
                });
              }
            } catch {
              // Skip unreadable preview
            }
          }

          if (payloads.length > 0) {
            const results = await embedMediaBatch(payloads);
            const resultById = new Map(results.map((r) => [r.id, r]));
            const updatedChunk: MediaItem[] = [];

            setItems((prev) =>
              prev.map((item) => {
                const res = resultById.get(item.id);
                if (!res) return item;
                if (res.embedding && res.embedding.length > 0) {
                  const next: MediaItem = {
                    ...item,
                    embedding: res.embedding,
                    embeddingStatus: "ready",
                    embeddingError: null,
                  };
                  updatedChunk.push(next);
                  return next;
                }
                const errMsg = res.error ?? "Could not compute visual vector.";
                encounteredError = errMsg;
                const next: MediaItem = {
                  ...item,
                  embeddingStatus: "error",
                  embeddingError: errMsg,
                };
                updatedChunk.push(next);
                return next;
              })
            );

            if (updatedChunk.length > 0) {
              await saveItemsBatch(updatedChunk);
            }
          }

          remaining -= chunk.length;
          setIndexingCount(Math.max(0, remaining));
        }

        if (encounteredError) {
          setEmbeddingErrorMessage(encounteredError);
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Embedding service unavailable.";
        setEmbeddingErrorMessage(msg);
        setItems((prev) =>
          prev.map((item) =>
            !item.embedding || item.embedding.length === 0
              ? { ...item, embeddingStatus: "error", embeddingError: msg }
              : item
          )
        );
      } finally {
        indexingBusyRef.current = false;
        setIndexingCount(0);
      }
    },
    [getEmbeddingPayloadForItem]
  );

  const scanMissingExifSummaries = useCallback(async (targetItems: MediaItem[]) => {
    if (exifScanBusyRef.current) return;
    const pending = targetItems.filter(
      (item) =>
        !item.exifSummary?.scanned ||
        (item.mediaType === "image" &&
          item.exifSummary.shutterSpeed === undefined &&
          Boolean(
            item.exifSummary.make ||
              item.exifSummary.aperture !== undefined ||
              item.exifSummary.iso !== undefined
          ))
    );
    if (pending.length === 0) return;

    exifScanBusyRef.current = true;
    setExifScanningCount(pending.length);

    try {
      const updates = new Map<string, ExifFilterSummary>();
      let remaining = pending.length;

      for (let i = 0; i < pending.length; i += 6) {
        const chunk = pending.slice(i, i + 6);
        await Promise.all(
          chunk.map(async (item) => {
            if (item.mediaType === "video") {
              updates.set(item.id, { scanned: true });
              return;
            }
            try {
              let blob = await getBlob(item.id);
              if (!blob && item.sampleUrl) {
                const res = await fetch(item.sampleUrl);
                if (res.ok) blob = await res.blob();
              }
              if (blob) {
                updates.set(item.id, await readExifSummaryFromBlob(blob));
              } else {
                updates.set(item.id, { scanned: true });
              }
            } catch {
              updates.set(item.id, { scanned: true });
            }
          })
        );
        remaining -= chunk.length;
        setExifScanningCount(Math.max(0, remaining));
      }

      if (updates.size > 0) {
        const changed: MediaItem[] = [];
        setItems((prev) =>
          prev.map((item) => {
            const summary = updates.get(item.id);
            if (!summary) return item;
            const next: MediaItem = { ...item, exifSummary: summary };
            changed.push(next);
            return next;
          })
        );
        if (changed.length > 0) {
          await saveItemsBatch(changed);
        }
      }
    } finally {
      exifScanBusyRef.current = false;
      setExifScanningCount(0);
    }
  }, []);

  // Initial workspace hydration
  useEffect(() => {
    let cancelled = false;

    async function boot() {
      const initialized = await getMetaFlag(META_INITIALIZED);
      let loadedAlbums = await loadAllAlbums();
      let loadedItems = await loadAllItems();

      if (!initialized) {
        loadedAlbums = SAMPLE_ALBUMS;
        loadedItems = SAMPLE_MEDIA_SEED;
        await saveAlbumsBatch(loadedAlbums);
        await saveItemsBatch(loadedItems);
        await setMetaFlag(META_INITIALIZED, true);
      } else {
        const obsidianSeed = SAMPLE_MEDIA_SEED.find(
          (item) => item.id === "sample-obsidian-sculpture"
        );
        if (obsidianSeed && !loadedItems.some((item) => item.id === obsidianSeed.id)) {
          loadedItems = [obsidianSeed, ...loadedItems];
          await saveItem(obsidianSeed);
        }
      }

      if (cancelled) return;

      const urlMap = new Map<string, string>();
      for (const item of loadedItems) {
        const thumbBlob = await getBlob(`thumb:${item.id}`);
        if (thumbBlob) {
          urlMap.set(item.id, URL.createObjectURL(thumbBlob));
        } else if (item.sampleUrl) {
          urlMap.set(item.id, item.sampleUrl);
        }
      }

      if (cancelled) {
        for (const u of urlMap.values()) {
          if (u.startsWith("blob:")) URL.revokeObjectURL(u);
        }
        return;
      }

      thumbUrlsRef.current = urlMap;
      setThumbnailUrls(urlMap);
      setAlbums(loadedAlbums);
      setItems(loadedItems);
      setHydrated(true);

      // Scan missing EXIF summaries (including shutter speed backfill for existing camera images)
      if (
        loadedItems.some(
          (i) =>
            !i.exifSummary?.scanned ||
            (i.mediaType === "image" &&
              i.exifSummary.shutterSpeed === undefined &&
              Boolean(
                i.exifSummary.make ||
                  i.exifSummary.aperture !== undefined ||
                  i.exifSummary.iso !== undefined
              ))
        )
      ) {
        void scanMissingExifSummaries(loadedItems);
      }

      // Index any items lacking vectors in background
      if (loadedItems.some((i) => !i.embedding || i.embedding.length === 0)) {
        void indexPendingItems(loadedItems);
      }
    }

    boot().catch((err) => {
      console.error("Failed to initialize Folio workspace:", err);
      setHydrated(true);
      showToast("Could not open local browser database.");
    });

    return () => {
      cancelled = true;
    };
  }, [indexPendingItems, scanMissingExifSummaries, showToast]);

  const similarAnchor = useMemo(
    () => (similarAnchorId ? items.find((i) => i.id === similarAnchorId) ?? null : null),
    [items, similarAnchorId]
  );

  const failedIndexCount = useMemo(
    () => items.filter((i) => i.embeddingStatus === "error" && (!i.embedding || i.embedding.length === 0)).length,
    [items]
  );

  const visibleItems = useMemo(() => {
    let list = items.filter((item) => {
      switch (activeFilter.kind) {
        case "all":
        case "timeline":
          return item.status !== "archive";
        case "year":
          return item.status !== "archive" && getCaptureYear(item) === activeFilter.year;
        case "date":
          return (
            item.status !== "archive" &&
            toLocalDateKey(getCaptureTimestamp(item)) === activeFilter.dateKey
          );
        case "inbox":
          return item.status === "inbox";
        case "picks":
          return item.status === "pick";
        case "favorites":
          return item.favorite && item.status !== "archive";
        case "videos":
          return item.mediaType === "video" && item.status !== "archive";
        case "suggestions":
          return (item.pendingTags?.length ?? 0) > 0;
        case "archive":
          return item.status === "archive";
        case "album":
          return item.status !== "archive" && item.albumIds.includes(activeFilter.albumId);
        case "smartQuery":
          return item.status !== "archive" && evaluateNaturalLanguageSmartQuery(item, activeFilter.query);
      }
    });

    if (similarityScores) {
      list = list.filter((item) => {
        if (similarAnchorId && item.id === similarAnchorId) return false;
        return similarityScores.has(item.id);
      });
    } else if (searchInput.trim() && !activeQueryLabel) {
      // Gentle instant client-side title/tag/filename filter while typing
      const needle = searchInput.trim().toLowerCase();
      list = list.filter(
        (item) =>
          item.title.toLowerCase().includes(needle) ||
          item.fileName.toLowerCase().includes(needle) ||
          item.note.toLowerCase().includes(needle) ||
          item.tags.some((t) => t.toLowerCase().includes(needle))
      );
    }

    list = list.filter((item) => matchesExifFilter(item, exifFilter));

    const sorted = [...list];
    sorted.sort((a, b) => {
      if (similarityScores && prefs.sortBy === "similarity") {
        return (similarityScores.get(b.id) ?? -1) - (similarityScores.get(a.id) ?? -1);
      }
      if (prefs.sortBy === "oldest") return getCaptureTimestamp(a) - getCaptureTimestamp(b);
      if (prefs.sortBy === "name") return a.title.localeCompare(b.title);
      if (prefs.sortBy === "size") return b.sizeBytes - a.sizeBytes;
      if (prefs.sortBy === "quality") {
        const qa = a.decision?.qualityScore;
        const qb = b.decision?.qualityScore;
        if (qa !== undefined && qb !== undefined) {
          return qb !== qa ? qb - qa : getCaptureTimestamp(b) - getCaptureTimestamp(a);
        }
        if (qa !== undefined) return -1;
        if (qb !== undefined) return 1;
        return getCaptureTimestamp(b) - getCaptureTimestamp(a);
      }
      if (prefs.sortBy === "camera") {
        const makeA = a.exifSummary?.make;
        const makeB = b.exifSummary?.make;
        if (makeA && makeB) {
          const cmp = makeA.localeCompare(makeB);
          return cmp !== 0 ? cmp : b.createdAt - a.createdAt;
        }
        if (makeA) return -1;
        if (makeB) return 1;
        return b.createdAt - a.createdAt;
      }
      if (prefs.sortBy === "aperture") {
        const apA = a.exifSummary?.aperture;
        const apB = b.exifSummary?.aperture;
        if (apA !== undefined && apB !== undefined) {
          return apA !== apB ? apA - apB : b.createdAt - a.createdAt;
        }
        if (apA !== undefined) return -1;
        if (apB !== undefined) return 1;
        return b.createdAt - a.createdAt;
      }
      if (prefs.sortBy === "iso") {
        const isoA = a.exifSummary?.iso;
        const isoB = b.exifSummary?.iso;
        if (isoA !== undefined && isoB !== undefined) {
          return isoA !== isoB ? isoA - isoB : b.createdAt - a.createdAt;
        }
        if (isoA !== undefined) return -1;
        if (isoB !== undefined) return 1;
        return b.createdAt - a.createdAt;
      }
      return getCaptureTimestamp(b) - getCaptureTimestamp(a);
    });
    return sorted;
  }, [items, activeFilter, exifFilter, similarityScores, similarAnchorId, searchInput, activeQueryLabel, prefs.sortBy]);

  // Item mutations with Undo + IndexedDB persistence
  const applyItemUpdates = useCallback(
    (
      ids: string[],
      updater: (item: MediaItem) => MediaItem,
      undoLabel: string
    ) => {
      if (ids.length === 0) return;
      const idSet = new Set(ids);
      const targets = itemsRef.current.filter((i) => idSet.has(i.id));
      if (targets.length === 0) return;

      pushUndo({
        label: undoLabel,
        kind: "update",
        previousItems: targets.map(snapshotItem),
      });

      const changed: MediaItem[] = [];
      setItems((prev) =>
        prev.map((item) => {
          if (!idSet.has(item.id)) return item;
          const next = updater(item);
          changed.push(next);
          return next;
        })
      );
      void saveItemsBatch(changed);
      showToast(undoLabel, true);
    },
    [pushUndo, showToast]
  );

  const handleUpdateSingleItem = useCallback(
    (
      id: string,
      patch: Partial<Pick<MediaItem, "title" | "note" | "tags" | "status" | "favorite" | "albumIds">>
    ) => {
      const target = itemsRef.current.find((i) => i.id === id);
      if (!target) return;
      const label =
        patch.status === "pick"
          ? `Marked "${target.title}" as Pick`
          : patch.status === "archive"
            ? `Archived "${target.title}"`
            : patch.status === "inbox"
              ? `Moved "${target.title}" to Unassigned`
              : patch.favorite !== undefined
                ? patch.favorite
                  ? `Favorited "${target.title}"`
                  : `Removed favorite`
                : `Updated "${target.title}"`;

      applyItemUpdates([id], (item) => ({ ...item, ...patch }), label);
    },
    [applyItemUpdates]
  );

  const handleTogglePick = useCallback(
    (id: string) => {
      const target = itemsRef.current.find((i) => i.id === id);
      if (!target) return;
      const nextStatus: MediaStatus = target.status === "pick" ? "inbox" : "pick";
      handleUpdateSingleItem(id, { status: nextStatus });
    },
    [handleUpdateSingleItem]
  );

  const handleToggleFavorite = useCallback(
    (id: string) => {
      const target = itemsRef.current.find((i) => i.id === id);
      if (!target) return;
      handleUpdateSingleItem(id, { favorite: !target.favorite });
    },
    [handleUpdateSingleItem]
  );

  // Manual AI Czech tag suggestions (never runs automatically on import)
  const handleSuggestTagsForIds = useCallback(
    async (ids: string[]) => {
      if (aiTaggingBusyRef.current || ids.length === 0) return;
      const idSet = new Set(ids);
      const targets = itemsRef.current.filter((item) => idSet.has(item.id));
      if (targets.length === 0) return;

      aiTaggingBusyRef.current = true;
      setAiTaggingCount(targets.length);
      setAiTagErrorMessage(null);

      // Mark targets as scanning
      setItems((prev) =>
        prev.map((item) =>
          idSet.has(item.id)
            ? { ...item, aiTagStatus: "scanning", aiTagError: null }
            : item
        )
      );

      let stagedItemsCount = 0;
      let stagedTagsTotal = 0;
      let lastError: string | null = null;

      try {
        const chunkSize = 6;
        let remaining = targets.length;

        const filterNewTags = (existingTags: string[], candidateTags: string[]): string[] => {
          const existingLower = new Set(existingTags.map((tag) => tag.trim().toLowerCase()));
          const seen = new Set<string>();
          const out: string[] = [];
          for (const raw of candidateTags) {
            const clean = raw.trim().toLowerCase();
            if (!clean || existingLower.has(clean) || seen.has(clean)) continue;
            seen.add(clean);
            out.push(clean);
          }
          return out;
        };

        if (targets.length === 1) {
          const target = targets[0];
          try {
            const dataUrl = await getEmbeddingPayloadForItem(target);
            if (!dataUrl) {
              throw new Error("Could not read a preview frame for this item.");
            }
            const rawTags = await suggestTagsForImage(target.id, dataUrl, "image/jpeg");
            const newPending = filterNewTags(target.tags, rawTags);
            const updated: MediaItem = {
              ...target,
              pendingTags: newPending,
              aiTagStatus: "ready",
              aiTagError: null,
            };
            stagedItemsCount = newPending.length > 0 ? 1 : 0;
            stagedTagsTotal = newPending.length;
            setItems((prev) => prev.map((item) => (item.id === target.id ? updated : item)));
            await saveItem(updated);
          } catch (err) {
            const msg = err instanceof Error ? err.message : "AI tag suggestion failed.";
            lastError = msg;
            const failed: MediaItem = {
              ...target,
              aiTagStatus: "error",
              aiTagError: msg,
            };
            setItems((prev) => prev.map((item) => (item.id === target.id ? failed : item)));
            await saveItem(failed);
          }
        } else {
          for (let offset = 0; offset < targets.length; offset += chunkSize) {
            const chunk = targets.slice(offset, offset + chunkSize);
            const payloads: Array<{ id: string; imageBase64: string; mimeType: string }> = [];
            const missingIds: string[] = [];

            for (const item of chunk) {
              try {
                const dataUrl = await getEmbeddingPayloadForItem(item);
                if (dataUrl) {
                  payloads.push({
                    id: item.id,
                    imageBase64: dataUrl,
                    mimeType: "image/jpeg",
                  });
                } else {
                  missingIds.push(item.id);
                }
              } catch {
                missingIds.push(item.id);
              }
            }

            const updatedChunk: MediaItem[] = [];
            if (payloads.length > 0) {
              const results = await suggestTagsBatch(payloads);
              const resultById = new Map(results.map((r) => [r.id, r]));

              setItems((prev) =>
                prev.map((item) => {
                  const res = resultById.get(item.id);
                  if (!res) {
                    if (missingIds.includes(item.id)) {
                      const next: MediaItem = {
                        ...item,
                        aiTagStatus: "error",
                        aiTagError: "Could not read preview frame.",
                      };
                      updatedChunk.push(next);
                      return next;
                    }
                    return item;
                  }
                  if (Array.isArray(res.tags)) {
                    const newPending = filterNewTags(item.tags, res.tags);
                    if (newPending.length > 0) {
                      stagedItemsCount += 1;
                      stagedTagsTotal += newPending.length;
                    }
                    const next: MediaItem = {
                      ...item,
                      pendingTags: newPending,
                      aiTagStatus: "ready",
                      aiTagError: null,
                    };
                    updatedChunk.push(next);
                    return next;
                  }
                  const errMsg = res.error ?? "AI tag suggestion failed.";
                  lastError = errMsg;
                  const next: MediaItem = {
                    ...item,
                    aiTagStatus: "error",
                    aiTagError: errMsg,
                  };
                  updatedChunk.push(next);
                  return next;
                })
              );
            } else if (missingIds.length > 0) {
              const missingSet = new Set(missingIds);
              setItems((prev) =>
                prev.map((item) => {
                  if (!missingSet.has(item.id)) return item;
                  const next: MediaItem = {
                    ...item,
                    aiTagStatus: "error",
                    aiTagError: "Could not read preview frame.",
                  };
                  updatedChunk.push(next);
                  return next;
                })
              );
            }

            if (updatedChunk.length > 0) {
              await saveItemsBatch(updatedChunk);
            }

            remaining -= chunk.length;
            setAiTaggingCount(Math.max(0, remaining));
          }
        }

        if (lastError) {
          setAiTagErrorMessage(lastError);
          if (stagedTagsTotal > 0) {
            showToast(t.aiTagGeneratedToast(stagedItemsCount, stagedTagsTotal));
          } else {
            showToast(`${t.aiTagErrorPrefix}: ${lastError}`);
          }
        } else if (stagedTagsTotal > 0) {
          showToast(t.aiTagGeneratedToast(stagedItemsCount, stagedTagsTotal));
        } else {
          showToast(t.aiTagNoNewToast);
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : "AI tagging service unavailable.";
        setAiTagErrorMessage(msg);
        showToast(`${t.aiTagErrorPrefix}: ${msg}`);
        const failedBatch: MediaItem[] = [];
        setItems((prev) =>
          prev.map((item) => {
            if (!idSet.has(item.id) || item.aiTagStatus !== "scanning") return item;
            const next: MediaItem = { ...item, aiTagStatus: "error", aiTagError: msg };
            failedBatch.push(next);
            return next;
          })
        );
        if (failedBatch.length > 0) {
          await saveItemsBatch(failedBatch);
        }
      } finally {
        aiTaggingBusyRef.current = false;
        setAiTaggingCount(0);
      }
    },
    [getEmbeddingPayloadForItem, showToast, t]
  );

  const handleEvaluateDecisionsForIds = useCallback(
    async (ids: string[]) => {
      if (decisionBusyRef.current || ids.length === 0) return;
      const idSet = new Set(ids);
      const targets = itemsRef.current.filter(
        (item) => idSet.has(item.id) && item.mediaType === "image"
      );
      if (targets.length === 0) return;

      decisionBusyRef.current = true;
      setDecisionEvaluatingCount(targets.length);
      setDecisionErrorMessage(null);

      setItems((prev) =>
        prev.map((item) =>
          idSet.has(item.id) && item.mediaType === "image"
            ? { ...item, decisionStatus: "evaluating", decisionError: null }
            : item
        )
      );

      let evaluatedCount = 0;
      let lastError: string | null = null;

      try {
        if (targets.length === 1) {
          const target = targets[0];
          try {
            const dataUrl = await getEmbeddingPayloadForItem(target);
            if (!dataUrl) {
              throw new Error("Could not read a preview frame for this photo.");
            }
            const decision = await evaluateDecisionForImage(target.id, dataUrl, "image/jpeg");
            const updated: MediaItem = {
              ...target,
              decision,
              decisionStatus: "ready",
              decisionError: null,
            };
            evaluatedCount = 1;
            setItems((prev) => prev.map((item) => (item.id === target.id ? updated : item)));
            await saveItem(updated);
          } catch (err) {
            const msg = err instanceof Error ? err.message : "AI evaluation failed.";
            lastError = msg;
            const failed: MediaItem = {
              ...target,
              decisionStatus: "error",
              decisionError: msg,
            };
            setItems((prev) => prev.map((item) => (item.id === target.id ? failed : item)));
            await saveItem(failed);
          }
        } else {
          const chunkSize = 6;
          let remaining = targets.length;
          for (let offset = 0; offset < targets.length; offset += chunkSize) {
            const chunk = targets.slice(offset, offset + chunkSize);
            const payloads: Array<{ id: string; imageBase64: string; mimeType: string }> = [];
            const missingIds = new Set<string>();

            for (const item of chunk) {
              try {
                const dataUrl = await getEmbeddingPayloadForItem(item);
                if (dataUrl) {
                  payloads.push({
                    id: item.id,
                    imageBase64: dataUrl,
                    mimeType: "image/jpeg",
                  });
                } else {
                  missingIds.add(item.id);
                }
              } catch {
                missingIds.add(item.id);
              }
            }

            const updatedChunk: MediaItem[] = [];
            if (payloads.length > 0) {
              const results = await evaluateDecisionsBatch(payloads);
              const resultById = new Map(results.map((r) => [r.id, r]));
              setItems((prev) =>
                prev.map((item) => {
                  const res = resultById.get(item.id);
                  if (!res) {
                    if (missingIds.has(item.id)) {
                      const next: MediaItem = {
                        ...item,
                        decisionStatus: "error",
                        decisionError: "Could not read preview frame.",
                      };
                      updatedChunk.push(next);
                      return next;
                    }
                    return item;
                  }
                  if (res.decision) {
                    evaluatedCount += 1;
                    const next: MediaItem = {
                      ...item,
                      decision: res.decision,
                      decisionStatus: "ready",
                      decisionError: null,
                    };
                    updatedChunk.push(next);
                    return next;
                  }
                  const errMsg = res.error ?? "AI evaluation failed.";
                  lastError = errMsg;
                  const next: MediaItem = {
                    ...item,
                    decisionStatus: "error",
                    decisionError: errMsg,
                  };
                  updatedChunk.push(next);
                  return next;
                })
              );
            } else if (missingIds.size > 0) {
              setItems((prev) =>
                prev.map((item) => {
                  if (!missingIds.has(item.id)) return item;
                  const next: MediaItem = {
                    ...item,
                    decisionStatus: "error",
                    decisionError: "Could not read preview frame.",
                  };
                  updatedChunk.push(next);
                  return next;
                })
              );
            }

            if (updatedChunk.length > 0) {
              await saveItemsBatch(updatedChunk);
            }
            remaining -= chunk.length;
            setDecisionEvaluatingCount(Math.max(0, remaining));
          }
        }

        if (lastError) {
          setDecisionErrorMessage(lastError);
          if (evaluatedCount > 0) {
            showToast(t.decisionDoneToast(evaluatedCount));
          } else {
            showToast(`${t.decisionErrorPrefix}: ${lastError}`);
          }
        } else if (evaluatedCount > 0) {
          showToast(t.decisionDoneToast(evaluatedCount));
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : "AI evaluation service unavailable.";
        setDecisionErrorMessage(msg);
        showToast(`${t.decisionErrorPrefix}: ${msg}`);
        const failedBatch: MediaItem[] = [];
        setItems((prev) =>
          prev.map((item) => {
            if (!idSet.has(item.id) || item.decisionStatus !== "evaluating") return item;
            const next: MediaItem = { ...item, decisionStatus: "error", decisionError: msg };
            failedBatch.push(next);
            return next;
          })
        );
        if (failedBatch.length > 0) {
          await saveItemsBatch(failedBatch);
        }
      } finally {
        decisionBusyRef.current = false;
        setDecisionEvaluatingCount(0);
      }
    },
    [getEmbeddingPayloadForItem, showToast, t]
  );

  const handleApprovePendingTag = useCallback(
    (id: string, tag: string) => {
      const target = itemsRef.current.find((i) => i.id === id);
      if (!target) return;
      const lower = tag.trim().toLowerCase();
      applyItemUpdates(
        [id],
        (item) => {
          const exists = item.tags.some((existing) => existing.trim().toLowerCase() === lower);
          return {
            ...item,
            tags: exists ? item.tags : [...item.tags, tag],
            pendingTags: (item.pendingTags ?? []).filter(
              (p) => p.trim().toLowerCase() !== lower
            ),
          };
        },
        t.aiTagApprovedToast(1)
      );
    },
    [applyItemUpdates, t]
  );

  const handleDismissPendingTag = useCallback(
    (id: string, tag: string) => {
      const lower = tag.trim().toLowerCase();
      applyItemUpdates(
        [id],
        (item) => ({
          ...item,
          pendingTags: (item.pendingTags ?? []).filter(
            (p) => p.trim().toLowerCase() !== lower
          ),
        }),
        t.aiTagDismissedToast(1)
      );
    },
    [applyItemUpdates, t]
  );

  const handleApproveAllPending = useCallback(
    (ids: string[]) => {
      const idSet = new Set(ids);
      let totalApproved = 0;
      for (const item of itemsRef.current) {
        if (!idSet.has(item.id)) continue;
        totalApproved += item.pendingTags?.length ?? 0;
      }
      if (totalApproved === 0) return;

      applyItemUpdates(
        ids,
        (item) => {
          const pending = item.pendingTags ?? [];
          if (pending.length === 0) return item;
          const existingLower = new Set(item.tags.map((x) => x.trim().toLowerCase()));
          const merged = [...item.tags];
          for (const tag of pending) {
            const lower = tag.trim().toLowerCase();
            if (!existingLower.has(lower)) {
              existingLower.add(lower);
              merged.push(tag);
            }
          }
          return { ...item, tags: merged, pendingTags: [] };
        },
        t.aiTagApprovedToast(totalApproved)
      );
    },
    [applyItemUpdates, t]
  );

  const handleDismissAllPending = useCallback(
    (ids: string[]) => {
      const idSet = new Set(ids);
      let totalDismissed = 0;
      for (const item of itemsRef.current) {
        if (!idSet.has(item.id)) continue;
        totalDismissed += item.pendingTags?.length ?? 0;
      }
      if (totalDismissed === 0) return;

      applyItemUpdates(
        ids,
        (item) => ({ ...item, pendingTags: [] }),
        t.aiTagDismissedToast(totalDismissed)
      );
    },
    [applyItemUpdates, t]
  );

  const handleDeleteItems = useCallback(
    (ids: string[]) => {
      if (ids.length === 0) return;
      const idSet = new Set(ids);
      const removed = itemsRef.current.filter((i) => idSet.has(i.id));
      if (removed.length === 0) return;

      pushUndo({
        label: `Removed ${removed.length} ${removed.length === 1 ? "item" : "items"}`,
        kind: "delete",
        previousItems: [],
        deletedRecords: removed,
      });

      setItems((prev) => prev.filter((item) => !idSet.has(item.id)));
      setSelectedIds((prev) => prev.filter((id) => !idSet.has(id)));
      if (triageActiveId && idSet.has(triageActiveId)) {
        const remaining = visibleItems.filter((item) => !idSet.has(item.id));
        setTriageActiveId(remaining[0]?.id ?? null);
      }
      void deleteItemRecordsOnly(ids);
      showToast(`Removed ${removed.length} ${removed.length === 1 ? "item" : "items"}`, true);
    },
    [pushUndo, showToast, triageActiveId, visibleItems]
  );

  const handleUndo = useCallback(() => {
    setUndoStack((prev) => {
      if (prev.length === 0) return prev;
      const [latest, ...rest] = prev;

      if (latest.kind === "update" && latest.previousItems.length > 0) {
        const snapMap = new Map(latest.previousItems.map((s) => [s.id, s]));
        const restored: MediaItem[] = [];
        setItems((cur) =>
          cur.map((item) => {
            const snap = snapMap.get(item.id);
            if (!snap) return item;
            const next: MediaItem = { ...item, ...snap };
            restored.push(next);
            return next;
          })
        );
        void saveItemsBatch(restored);
        showToast(`Undid: ${latest.label}`);
      } else if (latest.kind === "delete" && latest.deletedRecords?.length) {
        setItems((cur) => {
          const existing = new Set(cur.map((i) => i.id));
          const merged = [...latest.deletedRecords!.filter((r) => !existing.has(r.id)), ...cur];
          return merged.sort((a, b) => b.createdAt - a.createdAt);
        });
        void saveItemsBatch(latest.deletedRecords);
        showToast(`Restored ${latest.deletedRecords.length} item(s)`);
      }

      return rest;
    });
  }, [showToast]);

  // Album management
  const handleCreateAlbum = useCallback(
    (name: string) => {
      const album: Album = {
        id: makeId("album"),
        name,
        description: "",
        sortOrder: albums.length,
        createdAt: Date.now(),
      };
      setAlbums((prev) => [...prev, album]);
      void saveAlbum(album);
      showToast(`Created album "${name}"`);
    },
    [albums.length, showToast]
  );

  const handleRenameAlbum = useCallback((albumId: string, name: string) => {
    setAlbums((prev) => {
      const next = prev.map((a) => (a.id === albumId ? { ...a, name } : a));
      const updated = next.find((a) => a.id === albumId);
      if (updated) void saveAlbum(updated);
      return next;
    });
  }, []);

  const handleDeleteAlbum = useCallback(
    (albumId: string) => {
      const target = albums.find((a) => a.id === albumId);
      setAlbums((prev) => prev.filter((a) => a.id !== albumId));
      void deleteAlbumById(albumId);
      const changed: MediaItem[] = [];
      setItems((prev) =>
        prev.map((item) => {
          if (!item.albumIds.includes(albumId)) return item;
          const next = { ...item, albumIds: item.albumIds.filter((id) => id !== albumId) };
          changed.push(next);
          return next;
        })
      );
      if (changed.length > 0) void saveItemsBatch(changed);
      if (activeFilter.kind === "album" && activeFilter.albumId === albumId) {
        setActiveFilter({ kind: "all" });
      }
      if (target) showToast(`Removed album "${target.name}"`);
    },
    [activeFilter, albums, showToast]
  );

  const handleDropOnAlbum = useCallback(
    (albumId: string, ids: string[]) => {
      const album = albums.find((a) => a.id === albumId);
      if (!album) return;
      applyItemUpdates(
        ids,
        (item) => ({
          ...item,
          status: item.status === "archive" ? "inbox" : item.status,
          albumIds: item.albumIds.includes(albumId) ? item.albumIds : [...item.albumIds, albumId],
        }),
        `Added ${ids.length} ${ids.length === 1 ? "item" : "items"} to "${album.name}"`
      );
    },
    [albums, applyItemUpdates]
  );

  const handleDropOnStatus = useCallback(
    (status: "pick" | "archive" | "favorite", ids: string[]) => {
      if (status === "favorite") {
        applyItemUpdates(
          ids,
          (item) => ({ ...item, favorite: true }),
          `Favorited ${ids.length} ${ids.length === 1 ? "item" : "items"}`
        );
      } else {
        applyItemUpdates(
          ids,
          (item) => ({ ...item, status }),
          `${status === "pick" ? "Picked" : "Archived"} ${ids.length} ${ids.length === 1 ? "item" : "items"}`
        );
      }
    },
    [applyItemUpdates]
  );

  // Import real photos and videos
  const handleImportFiles = useCallback(
    async (fileList: FileList | File[]) => {
      const files = Array.from(fileList).filter(
        (file) => file.type.startsWith("image/") || file.type.startsWith("video/")
      );
      if (files.length === 0) {
        showToast("No supported image or video files found.");
        return;
      }

      const newlyAdded: MediaItem[] = [];
      let failed = 0;

      for (const file of files) {
        const isVideo = file.type.startsWith("video/");
        try {
          const processed = isVideo ? await processVideoBlob(file) : await processImageBlob(file);
          const id = makeId(isVideo ? "vid" : "img");
          await saveMediaBlobs(id, processed.blob, processed.thumbBlob);
          registerThumbUrl(id, URL.createObjectURL(processed.thumbBlob));

          const exifSummary: ExifFilterSummary = isVideo
            ? { scanned: true }
            : await readExifSummaryFromBlob(file);

          const now = Date.now();
          const item: MediaItem = {
            id,
            title: titleFromFileName(file.name),
            fileName: file.name,
            mediaType: isVideo ? "video" : "image",
            mimeType: processed.mimeType,
            sizeBytes: file.size,
            width: processed.width,
            height: processed.height,
            durationSec: processed.durationSec,
            createdAt: file.lastModified || now,
            importedAt: now,
            status: "inbox",
            favorite: false,
            albumIds: activeFilter.kind === "album" ? [activeFilter.albumId] : [],
            tags: [],
            note: "",
            isSample: false,
            exifSummary,
            embedding: null,
            embeddingStatus: "pending",
            embeddingError: null,
          };
          await saveItem(item);
          newlyAdded.push(item);
        } catch {
          failed += 1;
        }
      }

      if (newlyAdded.length > 0) {
        setItems((prev) => [...newlyAdded, ...prev].sort((a, b) => b.createdAt - a.createdAt));
        setPreview3dActiveId(newlyAdded[0].id);
        setActiveView((prev) => (prev === "preview3d" ? "preview3d" : "library"));
        showToast(
          `Imported ${newlyAdded.length} ${newlyAdded.length === 1 ? "file" : "files"}${
            failed > 0 ? ` (${failed} skipped)` : ""
          }`
        );
        void indexPendingItems(newlyAdded);
      } else if (failed > 0) {
        showToast(`Could not read ${failed} ${failed === 1 ? "file" : "files"}.`);
      }
    },
    [activeFilter, indexPendingItems, registerThumbUrl, showToast]
  );

  const handleImportUnlockedFiles = useCallback(
    async (files: UnlockedVaultFile[]) => {
      const newlyAdded: MediaItem[] = [];
      let failed = 0;

      for (const file of files) {
        const entry = file.entry;
        const mimeType = entry.mimeType || file.blob.type || "application/octet-stream";
        const isVideo = entry.mediaType === "video" || mimeType.startsWith("video/");
        const isImage = entry.mediaType === "image" || mimeType.startsWith("image/");
        if (!isImage && !isVideo) {
          failed += 1;
          continue;
        }
        try {
          const processed = isVideo
            ? await processVideoBlob(file.blob)
            : await processImageBlob(file.blob);
          const id = makeId(isVideo ? "vid" : "img");
          await saveMediaBlobs(id, file.blob, processed.thumbBlob);
          registerThumbUrl(id, URL.createObjectURL(processed.thumbBlob));

          const exifSummary: ExifFilterSummary = isVideo
            ? { scanned: true }
            : await readExifSummaryFromBlob(file.blob);

          const now = Date.now();
          const item: MediaItem = {
            id,
            title: entry.title || titleFromFileName(entry.fileName),
            fileName: entry.fileName,
            mediaType: isVideo ? "video" : "image",
            mimeType,
            width: processed.width || entry.width || 0,
            height: processed.height || entry.height || 0,
            sizeBytes: file.blob.size,
            durationSec: processed.durationSec ?? entry.durationSec ?? null,
            createdAt: now,
            importedAt: now,
            status: "inbox",
            favorite: false,
            albumIds: [],
            tags: [...(entry.tags || [])],
            note: entry.note || "",
            isSample: false,
            exifSummary,
            embedding: null,
            embeddingStatus: "pending",
            embeddingError: null,
          };
          await saveItem(item);
          newlyAdded.push(item);
        } catch {
          failed += 1;
        }
      }

      if (newlyAdded.length > 0) {
        setItems((prev) => [...newlyAdded, ...prev].sort((a, b) => b.createdAt - a.createdAt));
        showToast(t.importedToLibrary(newlyAdded.length));
        void indexPendingItems(newlyAdded);
      } else if (failed > 0) {
        showToast(`Could not import ${failed} file(s).`);
      }
    },
    [indexPendingItems, registerThumbUrl, showToast, t]
  );

  const handleSaveEditedCopy = useCallback(
    async (payload: {
      blob: Blob;
      fileName: string;
      title: string;
      mediaType: "image" | "video";
      mimeType: string;
      width: number;
      height: number;
      durationSec: number | null;
      sourceTags: string[];
    }) => {
      const processed =
        payload.mediaType === "video"
          ? await processVideoBlob(payload.blob)
          : await processImageBlob(payload.blob);
      const id = makeId(payload.mediaType === "video" ? "vid" : "img");
      await saveMediaBlobs(id, payload.blob, processed.thumbBlob);
      registerThumbUrl(id, URL.createObjectURL(processed.thumbBlob));

      const exifSummary: ExifFilterSummary =
        payload.mediaType === "video"
          ? { scanned: true }
          : await readExifSummaryFromBlob(payload.blob);

      const now = Date.now();
      const item: MediaItem = {
        id,
        title: payload.title,
        fileName: payload.fileName,
        mediaType: payload.mediaType,
        mimeType: payload.mimeType,
        sizeBytes: payload.blob.size,
        width: payload.width || processed.width,
        height: payload.height || processed.height,
        durationSec: payload.durationSec ?? processed.durationSec,
        createdAt: now,
        importedAt: now,
        status: "inbox",
        favorite: false,
        albumIds: [],
        tags: [...payload.sourceTags],
        note: "",
        isSample: false,
        exifSummary,
        embedding: null,
        embeddingStatus: "pending",
        embeddingError: null,
      };
      await saveItem(item);
      setItems((prev) => [item, ...prev].sort((a, b) => b.createdAt - a.createdAt));
      showToast(t.studioSavedToLibrary(payload.title));
      void indexPendingItems([item]);
    },
    [indexPendingItems, registerThumbUrl, showToast, t]
  );

  // Full media loader for Triage view
  const loadFullMediaUrl = useCallback(async (item: MediaItem): Promise<string | null> => {
    const fullBlob = await getBlob(item.id);
    if (fullBlob) {
      return URL.createObjectURL(fullBlob);
    }
    if (item.sampleUrl) {
      return item.sampleUrl;
    }
    return null;
  }, []);

  // Raw source blob loader for binary EXIF inspection
  const loadSourceBlob = useCallback(async (item: MediaItem): Promise<Blob | null> => {
    const fullBlob = await getBlob(item.id);
    if (fullBlob) {
      return fullBlob;
    }
    if (item.sampleUrl) {
      const res = await fetch(item.sampleUrl);
      if (res.ok) return res.blob();
    }
    return null;
  }, []);

  // Smart Search (text -> gemini-embedding-2 cosine similarity)
  const handleClearSearch = useCallback(() => {
    setSearchInput("");
    setActiveQueryLabel(null);
    setSimilarityScores(null);
    setSimilarAnchorId(null);
    setSearchError(null);
    setPrefs((prev) => (prev.sortBy === "similarity" ? { ...prev, sortBy: "newest" } : prev));
  }, []);

  const handleSubmitSemanticSearch = useCallback(async () => {
    const query = searchInput.trim();
    if (!query) return;

    setSearchLoading(true);
    setSearchError(null);
    setSimilarAnchorId(null);

    try {
      const vector = await embedTextQuery(query);
      const indexed = itemsRef.current.filter((i) => i.embedding && i.embedding.length > 0);
      if (indexed.length === 0) {
        setSearchError("No items are indexed yet. Index your media to run semantic search.");
        return;
      }
      const scores = rankByVector(itemsRef.current, vector);
      setSimilarityScores(scores);
      setActiveQueryLabel(query);
      setPrefs((prev) => ({ ...prev, sortBy: "similarity" }));
    } catch (err) {
      setSearchError(err instanceof Error ? err.message : "Semantic search failed.");
    } finally {
      setSearchLoading(false);
    }
  }, [searchInput]);

  // Find Similar (image/video poster -> cosine similarity)
  const handleFindSimilar = useCallback(
    async (itemId: string) => {
      const anchor = itemsRef.current.find((i) => i.id === itemId);
      if (!anchor) return;

      setSearchError(null);
      setActiveQueryLabel(null);
      setSearchInput("");
      setActiveView("library");

      let vector = anchor.embedding;
      if (!vector || vector.length === 0) {
        setSearchLoading(true);
        try {
          const dataUrl = await getEmbeddingPayloadForItem(anchor);
          if (!dataUrl) {
            throw new Error("Could not read a preview frame for this item.");
          }
          vector = await embedMediaImage(anchor.id, dataUrl, "image/jpeg");
          const updated: MediaItem = {
            ...anchor,
            embedding: vector,
            embeddingStatus: "ready",
            embeddingError: null,
          };
          setItems((prev) => prev.map((i) => (i.id === anchor.id ? updated : i)));
          await saveItem(updated);
        } catch (err) {
          setSearchError(err instanceof Error ? err.message : "Could not compute visual match.");
          setSearchLoading(false);
          return;
        } finally {
          setSearchLoading(false);
        }
      }

      const scores = rankByVector(itemsRef.current, vector, anchor.id);
      setSimilarityScores(scores);
      setSimilarAnchorId(anchor.id);
      setPrefs((prev) => ({ ...prev, sortBy: "similarity" }));
    },
    [getEmbeddingPayloadForItem]
  );

  // Tile Selection (single, Cmd/Ctrl toggle, Shift range)
  const handleSelectTile = useCallback(
    (id: string, event: MouseEvent) => {
      if (event.shiftKey && lastSelectedId) {
        const order = visibleItems.map((i) => i.id);
        const start = order.indexOf(lastSelectedId);
        const end = order.indexOf(id);
        if (start >= 0 && end >= 0) {
          const [lo, hi] = start < end ? [start, end] : [end, start];
          const range = order.slice(lo, hi + 1);
          setSelectedIds((prev) => Array.from(new Set([...prev, ...range])));
          return;
        }
      }
      if (event.metaKey || event.ctrlKey) {
        setSelectedIds((prev) =>
          prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
        );
        setLastSelectedId(id);
        return;
      }
      setSelectedIds((prev) => (prev.length === 1 && prev[0] === id ? [] : [id]));
      setLastSelectedId(id);
    },
    [lastSelectedId, visibleItems]
  );

  const handleOpenTriage = useCallback((id: string) => {
    setTriageActiveId(id);
    setActiveView("triage");
  }, []);

  // Keep Best & Archive Others inside Duplicate Cluster
  const handleKeepBestAndArchiveOthers = useCallback(
    (keepId: string, archiveIds: string[]) => {
      applyItemUpdates(
        [keepId, ...archiveIds],
        (item) => (item.id === keepId ? { ...item, status: "pick" } : { ...item, status: "archive" }),
        `Kept best shot and archived ${archiveIds.length} similar ${archiveIds.length === 1 ? "frame" : "frames"}`
      );
    },
    [applyItemUpdates]
  );

  // Manifest Export / Import
  const handleExportManifest = useCallback(
    async (includeThumbnails: boolean) => {
      const exportItems: ExportManifest["items"] = [];
      for (const item of itemsRef.current) {
        const entry: ExportManifest["items"][number] = { ...item };
        if (includeThumbnails) {
          const blob = await getBlob(`thumb:${item.id}`);
          if (blob) {
            entry.thumbnailDataUrl = await blobToDataUrl(blob);
          } else if (item.sampleUrl) {
            const res = await fetch(item.sampleUrl);
            if (res.ok) {
              const sampleBlob = await res.blob();
              const processed = await processImageBlob(sampleBlob);
              entry.thumbnailDataUrl = await blobToDataUrl(processed.thumbBlob);
            }
          }
        }
        exportItems.push(entry);
      }

      const manifest: ExportManifest = {
        version: 1,
        app: "Folio",
        exportedAt: new Date().toISOString(),
        includesThumbnails: includeThumbnails,
        albums,
        items: exportItems,
      };

      const blob = new Blob([JSON.stringify(manifest, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      const stamp = new Date().toISOString().slice(0, 10);
      link.href = url;
      link.download = `folio-backup-${stamp}.json`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    },
    [albums]
  );

  const handleImportManifest = useCallback(
    async (manifest: ExportManifest, mode: "merge" | "replace") => {
      if (mode === "replace") {
        await clearAllWorkspaceStores();
        for (const u of thumbUrlsRef.current.values()) {
          if (u.startsWith("blob:")) URL.revokeObjectURL(u);
        }
        thumbUrlsRef.current = new Map();
        setThumbnailUrls(new Map());
      }

      const nextAlbums =
        mode === "replace"
          ? manifest.albums
          : (() => {
              const map = new Map(albums.map((a) => [a.id, a]));
              for (const a of manifest.albums) map.set(a.id, a);
              return Array.from(map.values()).sort((a, b) => a.sortOrder - b.sortOrder);
            })();

      const restoredItems: MediaItem[] = [];
      for (const raw of manifest.items) {
        const { thumbnailDataUrl, ...record } = raw;
        restoredItems.push(record);
        if (thumbnailDataUrl) {
          const thumbBlob = await dataUrlToBlob(thumbnailDataUrl);
          const existingFull = await getBlob(record.id);
          await saveMediaBlobs(record.id, existingFull ?? thumbBlob, thumbBlob);
          registerThumbUrl(record.id, URL.createObjectURL(thumbBlob));
        } else if (record.sampleUrl) {
          registerThumbUrl(record.id, record.sampleUrl);
        }
      }

      await saveAlbumsBatch(nextAlbums);
      await saveItemsBatch(restoredItems);
      await setMetaFlag(META_INITIALIZED, true);

      setAlbums(nextAlbums);
      if (mode === "replace") {
        setItems(restoredItems.sort((a, b) => b.createdAt - a.createdAt));
      } else {
        setItems((prev) => {
          const map = new Map(prev.map((i) => [i.id, i]));
          for (const i of restoredItems) map.set(i.id, i);
          return Array.from(map.values()).sort((a, b) => b.createdAt - a.createdAt);
        });
      }
      setSelectedIds([]);
    },
    [albums, registerThumbUrl]
  );

  const handleClearSamples = useCallback(async () => {
    const sampleIds = itemsRef.current.filter((i) => i.isSample).map((i) => i.id);
    if (sampleIds.length === 0) return;
    await deleteItemsByIds(sampleIds);
    const idSet = new Set(sampleIds);
    setItems((prev) => prev.filter((i) => !idSet.has(i.id)));
    setSelectedIds((prev) => prev.filter((id) => !idSet.has(id)));
    showToast(`Cleared ${sampleIds.length} sample photos`);
  }, [showToast]);

  // Global keyboard shortcuts (rapid triage + library selection shortcuts)
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "z") {
        event.preventDefault();
        handleUndo();
        return;
      }

      if (isTypingTarget(event.target)) return;

      if (activeView === "triage") {
        const list = visibleItems.length > 0 ? visibleItems : itemsRef.current;
        const curIdx = list.findIndex((i) => i.id === triageActiveId);
        const current = curIdx >= 0 ? list[curIdx] : list[0];
        if (!current) return;

        const key = event.key.toLowerCase();
        if (event.key === "Escape") {
          setActiveView("library");
        } else if (event.key === "ArrowRight" || key === "j") {
          event.preventDefault();
          const next = list[(Math.max(0, curIdx) + 1) % list.length];
          setTriageActiveId(next.id);
        } else if (event.key === "ArrowLeft" || key === "k") {
          event.preventDefault();
          const prev = list[(Math.max(0, curIdx) - 1 + list.length) % list.length];
          setTriageActiveId(prev.id);
        } else if (key === "p") {
          event.preventDefault();
          handleTogglePick(current.id);
        } else if (key === "x") {
          event.preventDefault();
          handleUpdateSingleItem(current.id, {
            status: current.status === "archive" ? "inbox" : "archive",
          });
        } else if (key === "f") {
          event.preventDefault();
          handleToggleFavorite(current.id);
        } else if (key === "s") {
          event.preventDefault();
          void handleFindSimilar(current.id);
        } else if (key === "z") {
          event.preventDefault();
          handleUndo();
        } else if (/^[1-9]$/.test(event.key)) {
          const album = albums[Number(event.key) - 1];
          if (album) {
            event.preventDefault();
            const exists = current.albumIds.includes(album.id);
            const nextIds = exists
              ? current.albumIds.filter((id) => id !== album.id)
              : [...current.albumIds, album.id];
            handleUpdateSingleItem(current.id, { albumIds: nextIds });
          }
        }
        return;
      }

      if (activeView === "library") {
        const key = event.key.toLowerCase();
        if (event.key === " " && visibleItems.length > 0) {
          event.preventDefault();
          const target = selectedIds[0] ?? visibleItems[0].id;
          handleOpenTriage(target);
        } else if (event.key === "Escape") {
          setSelectedIds([]);
        } else if (selectedIds.length > 0) {
          if (key === "p") {
            event.preventDefault();
            applyItemUpdates(selectedIds, (i) => ({ ...i, status: "pick" }), `Picked ${selectedIds.length} item(s)`);
          } else if (key === "x") {
            event.preventDefault();
            applyItemUpdates(selectedIds, (i) => ({ ...i, status: "archive" }), `Archived ${selectedIds.length} item(s)`);
          } else if (key === "f") {
            event.preventDefault();
            applyItemUpdates(selectedIds, (i) => ({ ...i, favorite: !i.favorite }), `Updated favorite on ${selectedIds.length} item(s)`);
          } else if (/^[1-9]$/.test(event.key)) {
            const album = albums[Number(event.key) - 1];
            if (album) {
              event.preventDefault();
              handleDropOnAlbum(album.id, selectedIds);
            }
          }
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    activeView,
    albums,
    applyItemUpdates,
    handleDropOnAlbum,
    handleFindSimilar,
    handleOpenTriage,
    handleToggleFavorite,
    handleTogglePick,
    handleUndo,
    handleUpdateSingleItem,
    selectedIds,
    triageActiveId,
    visibleItems,
  ]);

  // Global OS file drag overlay (ignores internal card drags)
  const handleWindowDragEnter = (event: DragEvent<HTMLDivElement>) => {
    if (event.dataTransfer.types.includes("Files")) {
      event.preventDefault();
      dragDepthRef.current += 1;
      setGlobalFileDrop(true);
    }
  };
  const handleWindowDragOver = (event: DragEvent<HTMLDivElement>) => {
    if (event.dataTransfer.types.includes("Files")) {
      event.preventDefault();
      event.dataTransfer.dropEffect = "copy";
    }
  };
  const handleWindowDragLeave = (event: DragEvent<HTMLDivElement>) => {
    if (event.dataTransfer.types.includes("Files")) {
      event.preventDefault();
      dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
      if (dragDepthRef.current === 0) setGlobalFileDrop(false);
    }
  };
  const handleWindowDrop = (event: DragEvent<HTMLDivElement>) => {
    if (event.dataTransfer.types.includes("Files")) {
      event.preventDefault();
      dragDepthRef.current = 0;
      setGlobalFileDrop(false);
      if (event.dataTransfer.files?.length > 0) {
        void handleImportFiles(event.dataTransfer.files);
      }
    }
  };

  const mobileNav: Array<{ id: ViewMode; label: string }> = [
    { id: "preview3d", label: t.navPreview3d },
    { id: "library", label: t.navLibrary },
    { id: "triage", label: t.navTriage },
    { id: "duplicates", label: t.navDuplicates },
    { id: "editor", label: t.navEditor },
    { id: "import", label: t.navImport },
    { id: "transfer", label: t.navTransfer },
  ];

  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty("--folio-glass-opacity", (prefs.glassOpacity / 100).toFixed(2));
    root.style.setProperty("--folio-glass-blur", `${prefs.glassBlur}px`);
  }, [prefs.glassOpacity, prefs.glassBlur]);

  const handleGlassChange = useCallback(
    (patch: { glassEnabled?: boolean; glassOpacity?: number; glassBlur?: number }) => {
      setPrefs((prev) => ({ ...prev, ...patch }));
    },
    []
  );

  if (!hydrated) {
    return (
      <div className="flex h-screen items-center justify-center bg-[#111214] text-sm text-[#9499A3]">
        {t.loadingWorkspace}
      </div>
    );
  }

  return (
    <div
      className={`flex h-screen flex-col overflow-hidden bg-[#111214] text-[#F2F3F5] ${
        prefs.glassEnabled && activeView !== "preview3d" ? "folio-glass" : ""
      }`}
      onDragEnter={handleWindowDragEnter}
      onDragOver={handleWindowDragOver}
      onDragLeave={handleWindowDragLeave}
      onDrop={handleWindowDrop}
    >
      <TopBar
        activeView={activeView}
        onSelectView={(view) => {
          if (view === "triage" && !triageActiveId && visibleItems[0]) {
            setTriageActiveId(visibleItems[0].id);
          }
          setActiveView(view);
        }}
        onAddMediaClick={() => fileInputRef.current?.click()}
        onToggleMobileSidebar={() => setMobileSidebarOpen(true)}
      />

      {/* Compact mobile navigation row */}
      <nav
        aria-label="Mobile workspace views"
        className="flex sm:hidden items-center justify-start gap-2 overflow-x-auto border-b border-[#262930] bg-[#141518] px-3 h-10 shrink-0"
      >
        {mobileNav.map((tab) => {
          const active = activeView === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                if (tab.id === "triage" && !triageActiveId && visibleItems[0]) {
                  setTriageActiveId(visibleItems[0].id);
                }
                setActiveView(tab.id);
              }}
              className={`h-full px-1.5 text-[11px] font-medium whitespace-nowrap ${
                active
                  ? "border-b-2 border-[#F2B705] text-[#F2F3F5]"
                  : "text-[#9499A3]"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </nav>

      {/* Hidden global file input */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept="image/*,video/*"
        className="hidden"
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            void handleImportFiles(e.target.files);
          }
          e.target.value = "";
        }}
      />

      <main className="flex min-h-0 flex-1 overflow-hidden">
        {activeView === "preview3d" && (
          <Visual3DPreviewerView
            items={items}
            activeId={preview3dActiveId}
            thumbnailUrls={thumbnailUrls}
            loadFullMediaUrl={loadFullMediaUrl}
            onSelectActiveId={setPreview3dActiveId}
            onImportFiles={(files) => void handleImportFiles(files)}
            onOpenTriage={handleOpenTriage}
          />
        )}

        {activeView === "library" && (
          <>
            <AlbumSidebar
              items={items}
              albums={albums}
              activeFilter={activeFilter}
              onSelectFilter={(filter) => {
                setActiveFilter(filter);
                setSelectedIds([]);
              }}
              onCreateAlbum={handleCreateAlbum}
              onRenameAlbum={handleRenameAlbum}
              onDeleteAlbum={handleDeleteAlbum}
              onDropOnAlbum={handleDropOnAlbum}
              onDropOnStatus={handleDropOnStatus}
              mobileOpen={mobileSidebarOpen}
              onCloseMobile={() => setMobileSidebarOpen(false)}
              glassEnabled={prefs.glassEnabled}
              glassOpacity={prefs.glassOpacity}
              glassBlur={prefs.glassBlur}
              onGlassChange={handleGlassChange}
            />
            <LibraryView
              visibleItems={visibleItems}
              allItems={items}
              allItemsCount={items.length}
              albums={albums}
              activeFilter={activeFilter}
              thumbnailUrls={thumbnailUrls}
              selectedIds={selectedIds}
              gridDensity={prefs.gridDensity}
              aspectMode={prefs.aspectMode}
              sortBy={prefs.sortBy}
              exifFilter={exifFilter}
              exifScanningCount={exifScanningCount}
              searchInput={searchInput}
              activeQueryLabel={activeQueryLabel}
              searchLoading={searchLoading}
              searchError={searchError}
              similarityScores={similarityScores}
              similarAnchor={similarAnchor}
              indexingCount={indexingCount}
              failedIndexCount={failedIndexCount}
              embeddingErrorMessage={embeddingErrorMessage}
              aiTaggingCount={aiTaggingCount}
              aiTagErrorMessage={aiTagErrorMessage}
              decisionEvaluatingCount={decisionEvaluatingCount}
              decisionErrorMessage={decisionErrorMessage}
              onSearchInputChange={(val) => {
                setSearchInput(val);
                if (!val.trim() && activeQueryLabel) {
                  handleClearSearch();
                }
              }}
              onSubmitSemanticSearch={() => void handleSubmitSemanticSearch()}
              onClearSearch={handleClearSearch}
              onGridDensityChange={(gridDensity: GridDensity) =>
                setPrefs((prev) => ({ ...prev, gridDensity }))
              }
              onAspectModeChange={(aspectMode: AspectMode) =>
                setPrefs((prev) => ({ ...prev, aspectMode }))
              }
              onSortByChange={(sortBy: SortMode) =>
                setPrefs((prev) => ({ ...prev, sortBy }))
              }
              onExifFilterChange={setExifFilter}
              onResetExifFilter={() => {
                setExifFilter(EMPTY_EXIF_FILTER);
                setPrefs((prev) =>
                  prev.sortBy === "camera" || prev.sortBy === "aperture" || prev.sortBy === "iso"
                    ? { ...prev, sortBy: "newest" }
                    : prev
                );
              }}
              onSelectTile={handleSelectTile}
              onSelectAllVisible={() => setSelectedIds(visibleItems.map((i) => i.id))}
              onClearSelection={() => setSelectedIds([])}
              onOpenTriage={handleOpenTriage}
              onTogglePick={handleTogglePick}
              onToggleFavorite={handleToggleFavorite}
              onFindSimilar={(id) => void handleFindSimilar(id)}
              onBatchStatus={(status) =>
                applyItemUpdates(
                  selectedIds,
                  (item) => ({ ...item, status }),
                  `${status === "pick" ? "Picked" : status === "archive" ? "Archived" : "Unassigned"} ${selectedIds.length} ${selectedIds.length === 1 ? "item" : "items"}`
                )
              }
              onBatchFavorite={() =>
                applyItemUpdates(
                  selectedIds,
                  (item) => ({ ...item, favorite: true }),
                  `Favorited ${selectedIds.length} ${selectedIds.length === 1 ? "item" : "items"}`
                )
              }
              onBatchAssignAlbum={(albumId) => handleDropOnAlbum(albumId, selectedIds)}
              onBatchSuggestTags={(ids) => void handleSuggestTagsForIds(ids)}
              onBatchEvaluateDecisions={(ids) => void handleEvaluateDecisionsForIds(ids)}
              onApproveAllPending={handleApproveAllPending}
              onDismissAllPending={handleDismissAllPending}
              onBatchDelete={() => handleDeleteItems(selectedIds)}
              onBatchWrapInVault={() => {
                setTransferPreselectIds(selectedIds);
                setActiveView("transfer");
              }}
              onEditInStudio={(id) => {
                setEditorActiveId(id);
                setActiveView("editor");
              }}
              onAddMediaClick={() => fileInputRef.current?.click()}
              onRetryIndexing={() => void indexPendingItems()}
            />
          </>
        )}

        {activeView === "triage" && (
          <TriageView
            items={visibleItems.length > 0 ? visibleItems : items}
            activeId={triageActiveId}
            albums={albums}
            thumbnailUrls={thumbnailUrls}
            similarityScores={similarityScores}
            loadFullMediaUrl={loadFullMediaUrl}
            loadSourceBlob={loadSourceBlob}
            onSelectActiveId={setTriageActiveId}
            onUpdateItem={handleUpdateSingleItem}
            onDeleteItem={(id) => handleDeleteItems([id])}
            onFindSimilar={(id) => void handleFindSimilar(id)}
            onEditInStudio={(id) => {
              setEditorActiveId(id);
              setActiveView("editor");
            }}
            onSuggestTags={(id) => void handleSuggestTagsForIds([id])}
            onEvaluateDecision={(id) => void handleEvaluateDecisionsForIds([id])}
            onSaveAnimatedVideo={handleSaveEditedCopy}
            onApprovePendingTag={handleApprovePendingTag}
            onDismissPendingTag={handleDismissPendingTag}
            onApproveAllPending={(id) => handleApproveAllPending([id])}
            onDismissAllPending={(id) => handleDismissAllPending([id])}
            onExitTriage={() => setActiveView("library")}
          />
        )}

        {activeView === "duplicates" && (
          <DuplicatesView
            items={items}
            thumbnailUrls={thumbnailUrls}
            threshold={prefs.duplicateThreshold}
            indexingCount={indexingCount}
            onThresholdChange={(duplicateThreshold) =>
              setPrefs((prev) => ({ ...prev, duplicateThreshold }))
            }
            onKeepBestAndArchiveOthers={handleKeepBestAndArchiveOthers}
            onSetStatus={(id, status) => handleUpdateSingleItem(id, { status })}
            onInspectItem={handleOpenTriage}
            onIndexPending={() => void indexPendingItems()}
          />
        )}

        {activeView === "import" && (
          <ImportExportView
            items={items}
            albumsCount={albums.length}
            indexingCount={indexingCount}
            embeddingErrorMessage={embeddingErrorMessage}
            aiTaggingCount={aiTaggingCount}
            aiTagErrorMessage={aiTagErrorMessage}
            glassEnabled={prefs.glassEnabled}
            glassOpacity={prefs.glassOpacity}
            glassBlur={prefs.glassBlur}
            onGlassChange={handleGlassChange}
            onImportFiles={(files) => void handleImportFiles(files)}
            onIndexPending={() => void indexPendingItems()}
            onScanUntaggedWithAi={() => {
              const untaggedIds = itemsRef.current
                .filter((item) => item.tags.length === 0)
                .map((item) => item.id);
              void handleSuggestTagsForIds(untaggedIds);
            }}
            onDismissAllLibraryPending={() => {
              const pendingIds = itemsRef.current
                .filter((item) => (item.pendingTags?.length ?? 0) > 0)
                .map((item) => item.id);
              handleDismissAllPending(pendingIds);
            }}
            onExportManifest={handleExportManifest}
            onImportManifest={handleImportManifest}
            onClearSamples={handleClearSamples}
          />
        )}

        {activeView === "editor" && (
          <StudioEditorView
            items={items}
            activeId={editorActiveId}
            thumbnailUrls={thumbnailUrls}
            loadSourceBlob={loadSourceBlob}
            onSelectActiveId={setEditorActiveId}
            onSaveEditedCopy={handleSaveEditedCopy}
          />
        )}

        {activeView === "transfer" && (
          <TransferView
            items={items}
            albums={albums}
            thumbnailUrls={thumbnailUrls}
            initialSelectedIds={transferPreselectIds}
            loadSourceBlob={loadSourceBlob}
            onImportUnlockedFiles={handleImportUnlockedFiles}
          />
        )}
      </main>

      {/* Global OS File Drop Overlay */}
      {globalFileDrop && (
        <div className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center bg-[#111214]/85 backdrop-blur-sm">
          <div className="flex flex-col items-center rounded-2xl border-2 border-dashed border-[#F2B705] bg-[#181A1F] px-10 py-8 text-center">
            <Upload className="mb-3 h-8 w-8 text-[#F2B705]" />
            <p className="font-display text-lg font-semibold text-[#F2F3F5]">
              {t.globalDropTitle}
            </p>
            <p className="mt-1 text-xs text-[#9499A3]">
              {t.globalDropSub}
            </p>
          </div>
        </div>
      )}

      {/* Undo / Status Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-40 flex items-center gap-3 rounded-xl border border-[#303440] bg-[#181A1F] px-4 py-2.5 text-xs text-[#F2F3F5] shadow-2xl"
        >
          <span>{toast.text}</span>
          {toast.canUndo && undoStack.length > 0 && (
            <button
              type="button"
              onClick={handleUndo}
              className="inline-flex items-center gap-1 font-semibold text-[#F2B705] hover:underline cursor-pointer"
            >
              <RotateCcw className="h-3 w-3" />
              <span>{t.undo}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label={t.dismiss}
            className="text-[#9499A3] hover:text-[#F2F3F5] cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
