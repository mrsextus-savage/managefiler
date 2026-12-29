import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, Loader2, RotateCcw, SlidersHorizontal } from "lucide-react";
import { useI18n } from "../lib/i18n";
import type { ExifFilterState, IsoRangeFilter, MediaItem, SortMode } from "../types/media";

interface ExifFilterDropdownProps {
  items: MediaItem[];
  filter: ExifFilterState;
  sortBy: SortMode;
  scanningCount: number;
  onFilterChange: (next: ExifFilterState) => void;
  onSortByChange: (mode: SortMode) => void;
  onReset: () => void;
}

export const EMPTY_EXIF_FILTER: ExifFilterState = {
  make: "all",
  aperture: "all",
  isoRange: "all",
};

export function countActiveExifFilters(filter: ExifFilterState): number {
  let count = 0;
  if (filter.make !== "all") count += 1;
  if (filter.aperture !== "all") count += 1;
  if (filter.isoRange !== "all") count += 1;
  return count;
}

export function matchesExifFilter(item: MediaItem, filter: ExifFilterState): boolean {
  const summary = item.exifSummary;

  if (filter.make !== "all") {
    if (filter.make === "unknown") {
      if (summary?.make) return false;
    } else if (summary?.make !== filter.make) {
      return false;
    }
  }

  if (filter.aperture !== "all") {
    const f = summary?.aperture;
    if (filter.aperture === "unknown") {
      if (f !== undefined) return false;
    } else if (filter.aperture.startsWith("val:")) {
      const target = Number(filter.aperture.slice(4));
      if (f === undefined || Math.abs(f - target) > 0.05) return false;
    } else {
      if (f === undefined) return false;
      if (filter.aperture === "wide" && f > 2.0) return false;
      if (filter.aperture === "fast" && (f <= 2.0 || f > 4.0)) return false;
      if (filter.aperture === "mid" && (f <= 4.0 || f > 8.0)) return false;
      if (filter.aperture === "narrow" && f <= 8.0) return false;
    }
  }

  if (filter.isoRange !== "all") {
    const iso = summary?.iso;
    if (filter.isoRange === "unknown") {
      if (iso !== undefined) return false;
    } else {
      if (iso === undefined) return false;
      if (filter.isoRange === "low" && iso > 200) return false;
      if (filter.isoRange === "mid" && (iso <= 200 || iso > 800)) return false;
      if (filter.isoRange === "high" && (iso <= 800 || iso > 3200)) return false;
      if (filter.isoRange === "very_high" && iso <= 3200) return false;
    }
  }

  return true;
}

function formatApertureOption(value: number): string {
  const rounded = value >= 10 ? value.toFixed(0) : Number(value.toFixed(1)).toString();
  return `f/${rounded}`;
}

export function ExifFilterDropdown({
  items,
  filter,
  sortBy,
  scanningCount,
  onFilterChange,
  onSortByChange,
  onReset,
}: ExifFilterDropdownProps) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
      }
    };

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const facets = useMemo(() => {
    const makeCounts = new Map<string, number>();
    const apertureCounts = new Map<number, number>();
    let unknownMake = 0;
    let unknownAperture = 0;
    let unknownIso = 0;

    const apertureBuckets = { wide: 0, fast: 0, mid: 0, narrow: 0 };
    const isoBuckets = { low: 0, mid: 0, high: 0, very_high: 0 };

    let hasAnyExif = false;

    for (const item of items) {
      const s = item.exifSummary;
      if (s?.make) {
        hasAnyExif = true;
        makeCounts.set(s.make, (makeCounts.get(s.make) ?? 0) + 1);
      } else {
        unknownMake += 1;
      }

      if (s?.aperture !== undefined) {
        hasAnyExif = true;
        const f = Number(s.aperture.toFixed(1));
        apertureCounts.set(f, (apertureCounts.get(f) ?? 0) + 1);
        if (f <= 2.0) apertureBuckets.wide += 1;
        else if (f <= 4.0) apertureBuckets.fast += 1;
        else if (f <= 8.0) apertureBuckets.mid += 1;
        else apertureBuckets.narrow += 1;
      } else {
        unknownAperture += 1;
      }

      if (s?.iso !== undefined) {
        hasAnyExif = true;
        const iso = s.iso;
        if (iso <= 200) isoBuckets.low += 1;
        else if (iso <= 800) isoBuckets.mid += 1;
        else if (iso <= 3200) isoBuckets.high += 1;
        else isoBuckets.very_high += 1;
      } else {
        unknownIso += 1;
      }
    }

    const sortedMakes = Array.from(makeCounts.entries()).sort((a, b) =>
      a[0].localeCompare(b[0])
    );
    const sortedApertures = Array.from(apertureCounts.entries()).sort((a, b) => a[0] - b[0]);

    return {
      hasAnyExif,
      sortedMakes,
      unknownMake,
      sortedApertures,
      apertureBuckets,
      unknownAperture,
      isoBuckets,
      unknownIso,
    };
  }, [items]);

  const activeCount = countActiveExifFilters(filter);
  const isExifSortActive = sortBy === "camera" || sortBy === "aperture" || sortBy === "iso";
  const hasAnythingActive = activeCount > 0 || isExifSortActive;

  const sortQuickButtons: Array<{ mode: SortMode; label: string }> = [
    { mode: "camera", label: t.sortCamera.replace(/^[^:]+:\s*/, "") },
    { mode: "aperture", label: t.sortAperture.replace(/^[^:]+:\s*/, "") },
    { mode: "iso", label: t.sortIso.replace(/^[^:]+:\s*/, "") },
  ];

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => setOpen((prev) => !prev)}
        className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
          activeCount > 0 || open
            ? "border-[#F2B705]/60 bg-[#1B1D23] text-[#F2F3F5]"
            : "border-[#262930] bg-[#111214] text-[#E4E6EB] hover:border-[#3A3F4B]"
        }`}
      >
        <SlidersHorizontal
          className={`h-3.5 w-3.5 ${activeCount > 0 ? "text-[#F2B705]" : "text-[#9499A3]"}`}
        />
        <span>{t.exifFilterButton}</span>
        {activeCount > 0 && (
          <span className="font-mono text-[11px] font-semibold text-[#F2B705] tabular-nums">
            · {activeCount}
          </span>
        )}
        <ChevronDown
          className={`h-3.5 w-3.5 text-[#9499A3] transition-transform ${open ? "rotate-180" : ""}`}
        />
      </button>

      {open && (
        <div
          role="dialog"
          aria-label={t.exifFilterHeading}
          className="absolute left-0 top-full z-30 mt-2 w-[300px] sm:w-[320px] rounded-xl border border-[#2E323D] bg-[#181A1F] p-4 shadow-2xl"
        >
          <div className="mb-3 flex items-center justify-between gap-2 border-b border-[#262930] pb-2.5">
            <h2 className="font-display text-xs font-semibold uppercase tracking-wide text-[#F2F3F5]">
              {t.exifFilterHeading}
            </h2>
            {hasAnythingActive && (
              <button
                type="button"
                onClick={onReset}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-[#F2B705] hover:underline cursor-pointer"
              >
                <RotateCcw className="h-3 w-3" />
                <span>{t.exifFilterReset}</span>
              </button>
            )}
          </div>

          <div className="flex flex-col gap-3">
            {/* Camera Manufacturer */}
            <label className="flex flex-col gap-1">
              <span className="text-[11px] font-medium text-[#9499A3]">
                {t.exifFilterMakeLabel}
              </span>
              <select
                value={filter.make}
                onChange={(e) => onFilterChange({ ...filter, make: e.target.value })}
                className="rounded-lg border border-[#2A2D36] bg-[#111214] px-2.5 py-1.5 text-xs text-[#F2F3F5] focus:border-[#F2B705] focus:outline-none cursor-pointer"
              >
                <option value="all">{t.exifFilterAllMakes}</option>
                {facets.sortedMakes.map(([make, count]) => (
                  <option key={make} value={make}>
                    {make} ({count})
                  </option>
                ))}
                {facets.unknownMake > 0 && (
                  <option value="unknown">
                    {t.exifFilterUnknown} ({facets.unknownMake})
                  </option>
                )}
              </select>
            </label>

            {/* Lens Aperture */}
            <label className="flex flex-col gap-1">
              <span className="text-[11px] font-medium text-[#9499A3]">
                {t.exifFilterApertureLabel}
              </span>
              <select
                value={filter.aperture}
                onChange={(e) => onFilterChange({ ...filter, aperture: e.target.value })}
                className="rounded-lg border border-[#2A2D36] bg-[#111214] px-2.5 py-1.5 text-xs text-[#F2F3F5] focus:border-[#F2B705] focus:outline-none cursor-pointer"
              >
                <option value="all">{t.exifFilterAllApertures}</option>
                <option value="wide">
                  {t.exifApertureWide} ({facets.apertureBuckets.wide})
                </option>
                <option value="fast">
                  {t.exifApertureFast} ({facets.apertureBuckets.fast})
                </option>
                <option value="mid">
                  {t.exifApertureMid} ({facets.apertureBuckets.mid})
                </option>
                <option value="narrow">
                  {t.exifApertureNarrow} ({facets.apertureBuckets.narrow})
                </option>
                {facets.sortedApertures.length > 0 && (
                  <optgroup label={t.exifApertureExactGroup}>
                    {facets.sortedApertures.map(([fVal, count]) => (
                      <option key={fVal} value={`val:${fVal}`}>
                        {formatApertureOption(fVal)} ({count})
                      </option>
                    ))}
                  </optgroup>
                )}
                {facets.unknownAperture > 0 && (
                  <option value="unknown">
                    {t.exifFilterUnknown} ({facets.unknownAperture})
                  </option>
                )}
              </select>
            </label>

            {/* ISO Range */}
            <label className="flex flex-col gap-1">
              <span className="text-[11px] font-medium text-[#9499A3]">
                {t.exifFilterIsoLabel}
              </span>
              <select
                value={filter.isoRange}
                onChange={(e) =>
                  onFilterChange({ ...filter, isoRange: e.target.value as IsoRangeFilter })
                }
                className="rounded-lg border border-[#2A2D36] bg-[#111214] px-2.5 py-1.5 text-xs text-[#F2F3F5] focus:border-[#F2B705] focus:outline-none cursor-pointer"
              >
                <option value="all">{t.exifFilterAllIso}</option>
                <option value="low">
                  {t.exifIsoLow} ({facets.isoBuckets.low})
                </option>
                <option value="mid">
                  {t.exifIsoMid} ({facets.isoBuckets.mid})
                </option>
                <option value="high">
                  {t.exifIsoHigh} ({facets.isoBuckets.high})
                </option>
                <option value="very_high">
                  {t.exifIsoVeryHigh} ({facets.isoBuckets.very_high})
                </option>
                {facets.unknownIso > 0 && (
                  <option value="unknown">
                    {t.exifFilterUnknown} ({facets.unknownIso})
                  </option>
                )}
              </select>
            </label>

            {/* Quick Sort by EXIF */}
            <div className="border-t border-[#262930] pt-3">
              <span className="mb-1.5 block text-[11px] font-medium text-[#9499A3]">
                {t.exifFilterSortLabel}
              </span>
              <div className="grid grid-cols-3 gap-1.5">
                {sortQuickButtons.map((btn) => {
                  const active = sortBy === btn.mode;
                  return (
                    <button
                      key={btn.mode}
                      type="button"
                      onClick={() => onSortByChange(active ? "newest" : btn.mode)}
                      className={`rounded-lg border px-2 py-1.5 text-[11px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                        active
                          ? "border-[#F2B705]/70 bg-[#252831] text-[#F2B705]"
                          : "border-[#262930] bg-[#111214] text-[#C5C9D1] hover:border-[#3A3F4B] hover:text-[#F2F3F5]"
                      }`}
                    >
                      {btn.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {scanningCount > 0 && (
              <div className="flex items-center gap-2 text-[11px] text-[#F2B705]">
                <Loader2 className="h-3 w-3 animate-spin" />
                <span className="font-mono tabular-nums">
                  {t.exifFilterScanning(scanningCount)}
                </span>
              </div>
            )}

            {!facets.hasAnyExif && scanningCount === 0 && (
              <p className="border-t border-[#262930] pt-2.5 text-[11px] leading-relaxed text-[#9499A3]">
                {t.exifFilterNoDataNote}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
