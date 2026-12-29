import type { DuplicateCluster, MediaItem } from "../types/media";

export function cosineSimilarity(a: number[], b: number[]): number {
  const len = Math.min(a.length, b.length);
  if (len === 0) return 0;

  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < len; i += 1) {
    const av = a[i];
    const bv = b[i];
    dot += av * bv;
    normA += av * av;
    normB += bv * bv;
  }

  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  if (!denom || !Number.isFinite(denom)) return 0;
  return Math.max(-1, Math.min(1, dot / denom));
}

export function rankByVector(
  items: MediaItem[],
  queryVector: number[],
  excludeId?: string
): Map<string, number> {
  const scores = new Map<string, number>();
  for (const item of items) {
    if (excludeId && item.id === excludeId) continue;
    if (!item.embedding || item.embedding.length === 0) continue;
    scores.set(item.id, cosineSimilarity(queryVector, item.embedding));
  }
  return scores;
}

export function findDuplicateClusters(
  items: MediaItem[],
  threshold: number
): DuplicateCluster[] {
  const indexed = items.filter(
    (item) => item.status !== "archive" && Array.isArray(item.embedding) && item.embedding.length > 0
  );
  const n = indexed.length;
  if (n < 2) return [];

  const parent = Array.from({ length: n }, (_, i) => i);
  const find = (x: number): number => {
    let cur = x;
    while (parent[cur] !== cur) {
      parent[cur] = parent[parent[cur]];
      cur = parent[cur];
    }
    return cur;
  };
  const union = (a: number, b: number) => {
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb) parent[rb] = ra;
  };

  const pairs: Array<{ ai: number; bi: number; score: number }> = [];
  for (let i = 0; i < n; i += 1) {
    for (let j = i + 1; j < n; j += 1) {
      const score = cosineSimilarity(indexed[i].embedding!, indexed[j].embedding!);
      if (score >= threshold) {
        union(i, j);
        pairs.push({ ai: i, bi: j, score });
      }
    }
  }

  if (pairs.length === 0) return [];

  const groups = new Map<number, number[]>();
  for (let i = 0; i < n; i += 1) {
    const root = find(i);
    const list = groups.get(root) ?? [];
    list.push(i);
    groups.set(root, list);
  }

  const clusters: DuplicateCluster[] = [];
  for (const [root, members] of groups.entries()) {
    if (members.length < 2) continue;
    const memberSet = new Set(members);
    const clusterPairs = pairs
      .filter((p) => memberSet.has(p.ai) && memberSet.has(p.bi))
      .map((p) => ({
        a: indexed[p.ai].id,
        b: indexed[p.bi].id,
        score: p.score,
      }));
    const maxSimilarity = clusterPairs.reduce((m, p) => Math.max(m, p.score), 0);
    const avgSimilarity =
      clusterPairs.reduce((sum, p) => sum + p.score, 0) / Math.max(1, clusterPairs.length);

    const sortedIds = [...members]
      .sort((a, b) => {
        const ia = indexed[a];
        const ib = indexed[b];
        if (ia.status === "pick" && ib.status !== "pick") return -1;
        if (ib.status === "pick" && ia.status !== "pick") return 1;
        const areaA = ia.width * ia.height;
        const areaB = ib.width * ib.height;
        if (areaB !== areaA) return areaB - areaA;
        return ib.sizeBytes - ia.sizeBytes;
      })
      .map((idx) => indexed[idx].id);

    clusters.push({
      id: `cluster-${indexed[root].id}`,
      itemIds: sortedIds,
      maxSimilarity,
      avgSimilarity,
      pairScores: clusterPairs,
    });
  }

  clusters.sort((a, b) => b.maxSimilarity - a.maxSimilarity || b.itemIds.length - a.itemIds.length);
  return clusters;
}

export function pickBestItemId(items: MediaItem[]): string | null {
  if (items.length === 0) return null;
  const sorted = [...items].sort((a, b) => {
    if (a.status === "pick" && b.status !== "pick") return -1;
    if (b.status === "pick" && a.status !== "pick") return 1;
    if (a.favorite && !b.favorite) return -1;
    if (b.favorite && !a.favorite) return 1;
    const areaDiff = b.width * b.height - a.width * a.height;
    if (areaDiff !== 0) return areaDiff;
    return b.sizeBytes - a.sizeBytes;
  });
  return sorted[0].id;
}
