import { useRef, useState, type ChangeEvent, type DragEvent } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileJson,
  Loader2,
  RefreshCw,
  Sparkles,
  Upload,
} from "lucide-react";
import { LanguageToggle, useI18n } from "../lib/i18n";
import { formatBytes } from "../lib/mediaProcessing";
import type { ExportManifest, MediaItem } from "../types/media";
import { GlassControls } from "./GlassControls";
import { PwaInstallCard } from "./PwaInstallCard";
import { StorageBreakdownCard } from "./StorageBreakdownCard";

interface ImportExportViewProps {
  items: MediaItem[];
  albumsCount: number;
  indexingCount: number;
  embeddingErrorMessage: string | null;
  aiTaggingCount: number;
  aiTagErrorMessage: string | null;
  glassEnabled: boolean;
  glassOpacity: number;
  glassBlur: number;
  onGlassChange: (patch: { glassEnabled?: boolean; glassOpacity?: number; glassBlur?: number }) => void;
  onImportFiles: (files: FileList | File[]) => void;
  onIndexPending: () => void;
  onScanUntaggedWithAi: () => void;
  onDismissAllLibraryPending: () => void;
  onExportManifest: (includeThumbnails: boolean) => Promise<void>;
  onImportManifest: (manifest: ExportManifest, mode: "merge" | "replace") => Promise<void>;
  onClearSamples: () => Promise<void>;
}

export function ImportExportView({
  items,
  albumsCount,
  indexingCount,
  embeddingErrorMessage,
  aiTaggingCount,
  aiTagErrorMessage,
  glassEnabled,
  glassOpacity,
  glassBlur,
  onGlassChange,
  onImportFiles,
  onIndexPending,
  onScanUntaggedWithAi,
  onDismissAllLibraryPending,
  onExportManifest,
  onImportManifest,
  onClearSamples,
}: ImportExportViewProps) {
  const { t, locale } = useI18n();
  const [dropActive, setDropActive] = useState(false);
  const [includeThumbnails, setIncludeThumbnails] = useState(true);
  const [importMode, setImportMode] = useState<"merge" | "replace">("merge");
  const [exporting, setExporting] = useState(false);
  const [manifestFeedback, setManifestFeedback] = useState<{
    kind: "ok" | "error";
    text: string;
  } | null>(null);

  const mediaInputRef = useRef<HTMLInputElement | null>(null);
  const manifestInputRef = useRef<HTMLInputElement | null>(null);

  const totalBytes = items.reduce((sum, i) => sum + i.sizeBytes, 0);
  const photoCount = items.filter((i) => i.mediaType === "image").length;
  const videoCount = items.filter((i) => i.mediaType === "video").length;
  const indexedCount = items.filter((i) => i.embedding && i.embedding.length > 0).length;
  const pendingOrFailed = items.length - indexedCount;
  const untaggedCount = items.filter((i) => i.tags.length === 0).length;
  const pendingTagsItemsCount = items.filter((i) => (i.pendingTags?.length ?? 0) > 0).length;
  const sampleCount = items.filter((i) => i.isSample).length;
  const storageSignature = `${items.length}:${totalBytes}:${indexedCount}:${sampleCount}`;

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDropActive(false);
    if (event.dataTransfer.files && event.dataTransfer.files.length > 0) {
      onImportFiles(event.dataTransfer.files);
    }
  };

  const handleManifestFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setManifestFeedback(null);

    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as Partial<ExportManifest>;
      if (!parsed || parsed.app !== "Folio" || !Array.isArray(parsed.items) || !Array.isArray(parsed.albums)) {
        throw new Error(
          locale === "cs"
            ? "Neplatný soubor zálohy. Vyberte JSON zálohu exportovanou z Folio."
            : "Invalid manifest file. Please choose a JSON backup exported from Folio."
        );
      }
      await onImportManifest(parsed as ExportManifest, importMode);
      setManifestFeedback({
        kind: "ok",
        text:
          locale === "cs"
            ? `Importováno ${parsed.items.length} záznamů a ${parsed.albums.length} alb.`
            : `Imported ${parsed.items.length} media records and ${parsed.albums.length} albums (${importMode}).`,
      });
    } catch (err) {
      setManifestFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Could not read manifest file.",
      });
    }
  };

  const handleExport = async () => {
    setExporting(true);
    setManifestFeedback(null);
    try {
      await onExportManifest(includeThumbnails);
      setManifestFeedback({
        kind: "ok",
        text: locale === "cs" ? "Záloha knihovny JSON byla vyexportována." : "Exported library manifest JSON backup.",
      });
    } catch (err) {
      setManifestFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Failed to export backup.",
      });
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="flex min-w-0 flex-1 flex-col overflow-y-auto bg-[#111214] px-4 py-6 md:px-8">
      <div className="mx-auto flex w-full max-w-4xl flex-col gap-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl">
            <h1 className="font-display text-xl font-semibold text-[#F2F3F5]">{t.importTitle}</h1>
            <p className="mt-1 text-sm text-[#9499A3]">{t.importSubtitle}</p>
          </div>
          <div className="flex flex-col items-end gap-1 shrink-0">
            <LanguageToggle />
            <span className="text-[11px] text-[#7D828D]">{t.languageHint}</span>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4 border-y border-[#262930] py-5 sm:grid-cols-4">
          <div>
            <p className="text-xs text-[#9499A3]">{t.totalMedia}</p>
            <p className="mt-1 font-mono text-2xl font-medium text-[#F2F3F5] tabular-nums">
              {items.length}
            </p>
            <p className="mt-0.5 font-mono text-[11px] text-[#7D828D] tabular-nums">
              {t.photosAndVideos(photoCount, videoCount)}
            </p>
          </div>
          <div>
            <p className="text-xs text-[#9499A3]">{t.albums}</p>
            <p className="mt-1 font-mono text-2xl font-medium text-[#F2F3F5] tabular-nums">
              {albumsCount}
            </p>
          </div>
          <div>
            <p className="text-xs text-[#9499A3]">{t.indexedForSearch}</p>
            <p className="mt-1 font-mono text-2xl font-medium text-[#F2B705] tabular-nums">
              {indexedCount}
              <span className="text-base text-[#7D828D]">/{items.length}</span>
            </p>
          </div>
          <div>
            <p className="text-xs text-[#9499A3]">{t.estimatedSize}</p>
            <p className="mt-1 font-mono text-2xl font-medium text-[#F2F3F5] tabular-nums">
              {formatBytes(totalBytes)}
            </p>
          </div>
        </div>

        <section>
          <h2 className="mb-3 font-display text-sm font-semibold text-[#F2F3F5]">
            {t.addPhotosVideos}
          </h2>
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDropActive(true);
            }}
            onDragLeave={() => setDropActive(false)}
            onDrop={handleDrop}
            onClick={() => mediaInputRef.current?.click()}
            className={`flex cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed px-6 py-12 text-center transition-colors ${
              dropActive
                ? "border-[#F2B705] bg-[#F2B705]/10"
                : "border-[#303440] bg-[#181A1F] hover:border-[#464C5C] hover:bg-[#1B1E24]"
            }`}
          >
            <Upload className={`mb-3 h-8 w-8 ${dropActive ? "text-[#F2B705]" : "text-[#9499A3]"}`} />
            <p className="text-sm font-medium text-[#F2F3F5]">{t.dropzoneTitle}</p>
            <p className="mt-1 text-xs text-[#9499A3]">{t.dropzoneSub}</p>
            <input
              ref={mediaInputRef}
              type="file"
              multiple
              accept="image/*,video/*"
              className="hidden"
              onChange={(e) => {
                if (e.target.files && e.target.files.length > 0) {
                  onImportFiles(e.target.files);
                }
                e.target.value = "";
              }}
            />
          </div>
        </section>

        <section className="flex flex-wrap items-center justify-between gap-4 border-t border-[#262930] pt-6">
          <div className="max-w-xl">
            <h2 className="font-display text-sm font-semibold text-[#F2F3F5]">
              {t.visualSearchIndex}
            </h2>
            <p className="mt-1 text-xs text-[#9499A3]">
              {pendingOrFailed > 0 ? t.indexPendingDesc(pendingOrFailed) : t.indexReadyDesc}
            </p>
            {embeddingErrorMessage && (
              <p className="mt-2 inline-flex items-center gap-1.5 text-xs text-[#FCA5A5]">
                <AlertCircle className="h-3.5 w-3.5 shrink-0 text-[#EF4444]" />
                <span>{embeddingErrorMessage}</span>
              </p>
            )}
          </div>
          <button
            type="button"
            disabled={indexingCount > 0 || pendingOrFailed === 0}
            onClick={onIndexPending}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#2F333E] bg-[#1F2229] px-4 py-2 text-xs font-medium text-[#F2F3F5] hover:bg-[#252831] disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap shrink-0"
          >
            {indexingCount > 0 ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin text-[#F2B705]" />
            ) : (
              <RefreshCw className="h-3.5 w-3.5" />
            )}
            <span>
              {indexingCount > 0
                ? t.indexing(indexingCount)
                : pendingOrFailed > 0
                  ? t.indexPendingCount(pendingOrFailed)
                  : t.upToDate}
            </span>
          </button>
        </section>

        <section className="flex flex-wrap items-center justify-between gap-4 border-t border-[#262930] pt-6">
          <div className="max-w-xl">
            <h2 className="font-display text-sm font-semibold text-[#F2F3F5]">
              {t.aiTagSectionTitle}
            </h2>
            <p className="mt-1 text-xs text-[#9499A3]">
              {t.aiTagSectionDesc(untaggedCount, pendingTagsItemsCount)}
            </p>
            {aiTagErrorMessage && (
              <p className="mt-2 inline-flex items-center gap-1.5 text-xs text-[#FCA5A5]">
                <AlertCircle className="h-3.5 w-3.5 shrink-0 text-[#EF4444]" />
                <span>
                  {t.aiTagErrorPrefix}: {aiTagErrorMessage}
                </span>
              </p>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {pendingTagsItemsCount > 0 && (
              <button
                type="button"
                onClick={onDismissAllLibraryPending}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#2F333E] bg-[#181A1F] px-3.5 py-2 text-xs font-medium text-[#C5C9D1] hover:text-[#EF4444] cursor-pointer whitespace-nowrap"
              >
                <span>{t.aiTagClearPendingBtn}</span>
              </button>
            )}
            <button
              type="button"
              disabled={aiTaggingCount > 0 || untaggedCount === 0}
              onClick={onScanUntaggedWithAi}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#F2B705]/40 bg-[#F2B705]/10 px-4 py-2 text-xs font-medium text-[#F2B705] hover:bg-[#F2B705]/20 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
            >
              {aiTaggingCount > 0 ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Sparkles className="h-3.5 w-3.5" />
              )}
              <span>
                {aiTaggingCount > 0
                  ? t.aiTagScanning(aiTaggingCount)
                  : untaggedCount > 0
                    ? t.aiTagScanUntaggedBtn(untaggedCount)
                    : t.aiTagAllTagged}
              </span>
            </button>
          </div>
        </section>

        <section className="grid grid-cols-1 gap-6 border-t border-[#262930] pt-6 md:grid-cols-2">
          <div className="flex flex-col gap-3 rounded-xl border border-[#262930] bg-[#181A1F] p-5">
            <div className="flex items-center gap-2">
              <Download className="h-4 w-4 text-[#F2B705]" />
              <h2 className="font-display text-sm font-semibold text-[#F2F3F5]">
                {t.exportWorkspaceTitle}
              </h2>
            </div>
            <p className="text-xs text-[#9499A3]">{t.exportWorkspaceDesc}</p>
            <label className="flex items-center gap-2 text-xs text-[#C5C9D1] cursor-pointer">
              <input
                type="checkbox"
                checked={includeThumbnails}
                onChange={(e) => setIncludeThumbnails(e.target.checked)}
                className="accent-[#F2B705]"
              />
              <span>{t.includeThumbs}</span>
            </label>
            <button
              type="button"
              disabled={exporting || items.length === 0}
              onClick={handleExport}
              className="mt-auto inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#F2B705] px-4 py-2 text-xs font-semibold text-[#111214] hover:bg-[#F5C533] disabled:opacity-45 cursor-pointer"
            >
              {exporting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FileJson className="h-3.5 w-3.5" />}
              <span>{t.exportJsonBackup}</span>
            </button>
          </div>

          <div className="flex flex-col gap-3 rounded-xl border border-[#262930] bg-[#181A1F] p-5">
            <div className="flex items-center gap-2">
              <Upload className="h-4 w-4 text-[#F2B705]" />
              <h2 className="font-display text-sm font-semibold text-[#F2F3F5]">
                {t.importBackupTitle}
              </h2>
            </div>
            <p className="text-xs text-[#9499A3]">{t.importBackupDesc}</p>
            <div className="inline-flex w-fit items-center rounded-lg border border-[#262930] bg-[#111214] p-0.5 text-xs">
              {(["merge", "replace"] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setImportMode(mode)}
                  className={`rounded-md px-3 py-1 font-medium transition-colors cursor-pointer ${
                    importMode === mode
                      ? "bg-[#252831] text-[#F2F3F5]"
                      : "text-[#9499A3] hover:text-[#F2F3F5]"
                  }`}
                >
                  {mode === "merge" ? t.modeMerge : t.modeReplace}
                </button>
              ))}
            </div>
            <input
              ref={manifestInputRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={handleManifestFile}
            />
            <button
              type="button"
              onClick={() => manifestInputRef.current?.click()}
              className="mt-auto inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#2F333E] bg-[#1F2229] px-4 py-2 text-xs font-medium text-[#F2F3F5] hover:bg-[#252831] cursor-pointer"
            >
              <FileJson className="h-3.5 w-3.5" />
              <span>{t.chooseJsonBackup}</span>
            </button>
          </div>
        </section>

        {manifestFeedback && (
          <div
            className={`flex items-center gap-2 rounded-lg border px-3.5 py-2.5 text-xs ${
              manifestFeedback.kind === "ok"
                ? "border-[#22C55E]/35 bg-[#22C55E]/10 text-[#86EFAC]"
                : "border-[#EF4444]/35 bg-[#EF4444]/10 text-[#FCA5A5]"
            }`}
          >
            {manifestFeedback.kind === "ok" ? (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-[#22C55E]" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0 text-[#EF4444]" />
            )}
            <span>{manifestFeedback.text}</span>
          </div>
        )}

        <StorageBreakdownCard
          itemsSignature={storageSignature}
          sampleCount={sampleCount}
          onClearSamples={onClearSamples}
        />

        <PwaInstallCard />

        <GlassControls
          enabled={glassEnabled}
          opacity={glassOpacity}
          blur={glassBlur}
          onChange={onGlassChange}
          variant="card"
        />
      </div>
    </div>
  );
}
