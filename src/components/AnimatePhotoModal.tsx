import { useEffect } from "react";
import { Film, X } from "lucide-react";
import { useI18n } from "../lib/i18n";
import type { MediaItem } from "../types/media";
import { AnimatePhotoPanel } from "./AnimatePhotoPanel";

interface AnimatePhotoModalProps {
  open: boolean;
  item: MediaItem;
  thumbnailUrl: string | null;
  loadSourceBlob: (item: MediaItem) => Promise<Blob | null>;
  onSaveToLibrary: (payload: {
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
  onClose: () => void;
}

export function AnimatePhotoModal({
  open,
  item,
  thumbnailUrl,
  loadSourceBlob,
  onSaveToLibrary,
  onClose,
}: AnimatePhotoModalProps) {
  const { t } = useI18n();

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="animate-photo-modal-title"
      onClick={onClose}
    >
      <div
        className="folio-section-enter flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-xl border border-[#2F333E] bg-[#181A1F] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 border-b border-[#262930] px-5 py-3.5">
          <div className="flex items-center gap-2 min-w-0">
            <Film className="h-4 w-4 shrink-0 text-[#F2B705]" />
            <h2
              id="animate-photo-modal-title"
              className="font-display text-sm font-semibold text-[#F2F3F5] truncate"
            >
              {t.animateModalTitle}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.dismiss}
            className="rounded-lg p-1 text-[#9499A3] hover:bg-[#22252C] hover:text-[#F2F3F5] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4">
          <AnimatePhotoPanel
            sourceItem={item}
            sourceBlobLoader={loadSourceBlob}
            thumbnailUrl={thumbnailUrl}
            onSaveToLibrary={onSaveToLibrary}
            compact
          />
        </div>
      </div>
    </div>
  );
}
