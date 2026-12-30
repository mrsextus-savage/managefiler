export type Locale = "cs" | "en";

export type MediaType = "image" | "video";

export type MediaStatus = "inbox" | "pick" | "archive";

export type EmbeddingStatus = "pending" | "ready" | "error";

export type AiTagStatus = "idle" | "scanning" | "ready" | "error";

export type DecisionStatus = "idle" | "evaluating" | "ready" | "error";

export type KeepRecommendation = "keep" | "review" | "archive";

export type MediaCategory =
  | "architecture"
  | "food"
  | "interior"
  | "landscape"
  | "nature"
  | "other"
  | "portrait"
  | "product"
  | "street";

export interface DecisionResult {
  keepRecommendation: KeepRecommendation;
  qualityScore: number;
  qualityLevel: number;
  category: MediaCategory;
  categoryConfidence: number;
  isSharpProb: number;
  isWellExposedProb: number;
  evaluatedAt: number;
}

export type ViewMode =
  | "preview3d"
  | "library"
  | "triage"
  | "duplicates"
  | "editor"
  | "import"
  | "transfer";

export type GridDensity = "compact" | "standard" | "large";

export type AspectMode = "fit" | "square";

export type SortMode =
  | "newest"
  | "oldest"
  | "name"
  | "size"
  | "similarity"
  | "quality"
  | "camera"
  | "aperture"
  | "iso";

export type IsoRangeFilter = "all" | "low" | "mid" | "high" | "very_high" | "unknown";

export interface ExifFilterSummary {
  make?: string;
  aperture?: number;
  iso?: number;
  shutterSpeed?: string;
  captureTimestamp?: number;
  scanned: true;
}

export interface ExifFilterState {
  make: string;      // "all" | "unknown" | exact make name
  aperture: string;  // "all" | "wide" | "fast" | "mid" | "narrow" | "unknown" | "val:<num>"
  isoRange: IsoRangeFilter;
}

export type SmartFilter =
  | { kind: "all" }
  | { kind: "timeline" }
  | { kind: "year"; year: number }
  | { kind: "date"; dateKey: string }
  | { kind: "inbox" }
  | { kind: "picks" }
  | { kind: "favorites" }
  | { kind: "videos" }
  | { kind: "suggestions" }
  | { kind: "archive" }
  | { kind: "album"; albumId: string }
  | { kind: "smartQuery"; query: string; id: string };

export interface MediaItem {
  id: string;
  title: string;
  fileName: string;
  mediaType: MediaType;
  mimeType: string;
  sizeBytes: number;
  width: number;
  height: number;
  durationSec: number | null;
  createdAt: number;
  importedAt: number;
  status: MediaStatus;
  favorite: boolean;
  albumIds: string[];
  tags: string[];
  pendingTags?: string[];
  aiTagStatus?: AiTagStatus;
  aiTagError?: string | null;
  decision?: DecisionResult;
  decisionStatus?: DecisionStatus;
  decisionError?: string | null;
  note: string;
  isSample: boolean;
  sampleUrl?: string;
  exifSummary?: ExifFilterSummary;
  embedding: number[] | null;
  embeddingStatus: EmbeddingStatus;
  embeddingError: string | null;
}

export interface Album {
  id: string;
  name: string;
  description: string;
  sortOrder: number;
  createdAt: number;
}

export interface UiPreferences {
  gridDensity: GridDensity;
  aspectMode: AspectMode;
  sortBy: SortMode;
  duplicateThreshold: number;
  glassEnabled: boolean;
  glassOpacity: number; // 35 - 95 (%)
  glassBlur: number;    // 0 - 32 (px)
}

export interface DuplicateCluster {
  id: string;
  itemIds: string[];
  maxSimilarity: number;
  avgSimilarity: number;
  pairScores: Array<{ a: string; b: string; score: number }>;
}

export interface UndoSnapshotItem {
  id: string;
  status: MediaStatus;
  favorite: boolean;
  albumIds: string[];
  title: string;
  note: string;
  tags: string[];
  pendingTags?: string[];
}

export interface UndoEntry {
  id: string;
  label: string;
  kind: "update" | "delete" | "restore";
  previousItems: UndoSnapshotItem[];
  deletedRecords?: MediaItem[];
}

export interface ExportManifest {
  version: 1;
  app: "Folio";
  exportedAt: string;
  includesThumbnails: boolean;
  albums: Album[];
  items: Array<
    MediaItem & {
      thumbnailDataUrl?: string;
    }
  >;
}
