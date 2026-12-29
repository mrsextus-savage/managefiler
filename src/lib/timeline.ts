import type { MediaItem } from "../types/media";

export interface TimelineDateGroup {
  dateKey: string; // YYYY-MM-DD (local time)
  year: number;
  timestamp: number;
  items: MediaItem[];
}

export interface TimelineYearGroup {
  year: number;
  totalCount: number;
  dates: TimelineDateGroup[];
}

export function getCaptureTimestamp(item: MediaItem): number {
  const exifTs = item.exifSummary?.captureTimestamp;
  if (typeof exifTs === "number" && Number.isFinite(exifTs) && exifTs > 0) {
    return exifTs;
  }
  return item.createdAt;
}

export function toLocalDateKey(timestamp: number): string {
  const d = new Date(timestamp);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function getCaptureYear(item: MediaItem): number {
  return new Date(getCaptureTimestamp(item)).getFullYear();
}

export function formatDateKeyLabel(dateKey: string, dateLocale: string, compact = false): string {
  const match = dateKey.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return dateKey;
  const dt = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  if (Number.isNaN(dt.getTime())) return dateKey;
  return new Intl.DateTimeFormat(dateLocale, {
    day: "numeric",
    month: compact ? "short" : "long",
    ...(compact ? {} : { year: "numeric" }),
  }).format(dt);
}

export function groupItemsByYearAndDate(
  items: MediaItem[],
  direction: "desc" | "asc" = "desc"
): TimelineYearGroup[] {
  const yearMap = new Map<number, Map<string, TimelineDateGroup>>();

  for (const item of items) {
    const ts = getCaptureTimestamp(item);
    const d = new Date(ts);
    const year = d.getFullYear();
    const dateKey = toLocalDateKey(ts);

    let datesMap = yearMap.get(year);
    if (!datesMap) {
      datesMap = new Map<string, TimelineDateGroup>();
      yearMap.set(year, datesMap);
    }

    let group = datesMap.get(dateKey);
    if (!group) {
      group = {
        dateKey,
        year,
        timestamp: ts,
        items: [],
      };
      datesMap.set(dateKey, group);
    }
    group.items.push(item);
  }

  const mult = direction === "asc" ? 1 : -1;
  const years = Array.from(yearMap.entries())
    .sort((a, b) => (a[0] - b[0]) * mult)
    .map(([year, datesMap]) => {
      const dates = Array.from(datesMap.values())
        .sort((a, b) => a.dateKey.localeCompare(b.dateKey) * mult)
        .map((dateGroup) => ({
          ...dateGroup,
          items: [...dateGroup.items].sort(
            (a, b) => (getCaptureTimestamp(a) - getCaptureTimestamp(b)) * mult
          ),
        }));
      const totalCount = dates.reduce((acc, g) => acc + g.items.length, 0);
      return { year, totalCount, dates };
    });

  return years;
}
