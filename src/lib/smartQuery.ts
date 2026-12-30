import type { MediaItem } from "../types/media";

export function evaluateNaturalLanguageSmartQuery(item: MediaItem, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;

  const tokens = q.split(/\s+/).filter(Boolean);
  
  // Specific checks
  const isVideo = item.mediaType === "video";
  const isFavorite = item.favorite;
  const isPick = item.status === "pick";
  const qualityScore = item.decision?.qualityScore ?? 0;
  const category = (item.decision?.category ?? item.tags[0] ?? "").toLowerCase();
  const title = item.title.toLowerCase();
  const note = item.note.toLowerCase();
  const tagsStr = item.tags.join(" ").toLowerCase();

  for (const token of tokens) {
    if (token === "video" || token === "videos" || token === "film") {
      if (!isVideo) return false;
    } else if (token === "image" || token === "photo" || token === "photos" || token === "pictures") {
      if (isVideo) return false;
    } else if (token === "favorite" || token === "favorites" || token === "heart") {
      if (!isFavorite) return false;
    } else if (token === "pick" || token === "picks" || token === "selected") {
      if (!isPick) return false;
    } else if (token === "high-quality" || token === "hd" || token === "sharp" || token === "quality") {
      if (qualityScore < 0.65) return false;
    } else {
      // General token match across title, note, category, tags
      const matched =
        title.includes(token) ||
        note.includes(token) ||
        category.includes(token) ||
        tagsStr.includes(token);
      if (!matched) return false;
    }
  }

  return true;
}
