import type { DecisionResult } from "../types/media";

export interface EmbeddingResponse {
  id: string | null;
  model: string;
  dimensions: number;
  embedding: number[];
}

export interface BatchEmbeddingItemResult {
  id: string | null;
  embedding?: number[];
  error?: string;
}

export interface HealthResponse {
  ok: boolean;
  embeddingsConfigured: boolean;
  taggingConfigured?: boolean;
  decisionsConfigured?: boolean;
  videoConfigured?: boolean;
  model: string;
  taggingModel?: string;
  decisionsModel?: string;
  videoModel?: string;
}

export interface TagSuggestResponse {
  id: string | null;
  model: string;
  tags: string[];
}

export interface BatchTagSuggestItemResult {
  id: string | null;
  tags?: string[];
  error?: string;
}

export interface DecisionEvaluateResponse {
  id: string | null;
  model: string;
  decision: DecisionResult;
}

export interface BatchDecisionItemResult {
  id: string | null;
  decision?: DecisionResult;
  error?: string;
}

export interface AnimateVideoResponse {
  model: string;
  videoBase64: string;
  mimeType: string;
  aspectRatio: "16:9" | "9:16";
  duration: "5s" | "8s" | "10s";
}

async function parseErrorMessage(res: Response): Promise<string> {
  try {
    const data = (await res.json()) as { error?: string };
    if (data?.error) return data.error;
  } catch {
    // Fall back to HTTP status text
  }
  return res.statusText || `Request failed (${res.status})`;
}

export async function fetchEmbeddingHealth(): Promise<HealthResponse> {
  const res = await fetch("/api/health");
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res));
  }
  return res.json() as Promise<HealthResponse>;
}

export async function embedTextQuery(text: string): Promise<number[]> {
  const res = await fetch("/api/embeddings/embed", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text }),
  });
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res));
  }
  const data = (await res.json()) as EmbeddingResponse;
  return data.embedding;
}

export async function embedMediaImage(
  id: string,
  imageDataUrl: string,
  mimeType = "image/jpeg"
): Promise<number[]> {
  const res = await fetch("/api/embeddings/embed", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ id, imageBase64: imageDataUrl, mimeType }),
  });
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res));
  }
  const data = (await res.json()) as EmbeddingResponse;
  return data.embedding;
}

export async function embedMediaBatch(
  items: Array<{ id: string; imageBase64: string; mimeType: string }>
): Promise<BatchEmbeddingItemResult[]> {
  const res = await fetch("/api/embeddings/batch", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ items }),
  });
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res));
  }
  const data = (await res.json()) as { results: BatchEmbeddingItemResult[] };
  return data.results;
}

export async function suggestTagsForImage(
  id: string,
  imageDataUrl: string,
  mimeType = "image/jpeg"
): Promise<string[]> {
  const res = await fetch("/api/tags/suggest", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ id, imageBase64: imageDataUrl, mimeType }),
  });
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res));
  }
  const data = (await res.json()) as TagSuggestResponse;
  return data.tags;
}

export async function suggestTagsBatch(
  items: Array<{ id: string; imageBase64: string; mimeType: string }>
): Promise<BatchTagSuggestItemResult[]> {
  const res = await fetch("/api/tags/batch", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ items }),
  });
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res));
  }
  const data = (await res.json()) as { results: BatchTagSuggestItemResult[] };
  return data.results;
}

export async function evaluateDecisionForImage(
  id: string,
  imageDataUrl: string,
  mimeType = "image/jpeg"
): Promise<DecisionResult> {
  const res = await fetch("/api/decisions/evaluate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ id, imageBase64: imageDataUrl, mimeType }),
  });
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res));
  }
  const data = (await res.json()) as DecisionEvaluateResponse;
  return data.decision;
}

export async function evaluateDecisionsBatch(
  items: Array<{ id: string; imageBase64: string; mimeType: string }>
): Promise<BatchDecisionItemResult[]> {
  const res = await fetch("/api/decisions/batch", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ items }),
  });
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res));
  }
  const data = (await res.json()) as { results: BatchDecisionItemResult[] };
  return data.results;
}

export async function animateImageToVideo(payload: {
  imageBase64: string;
  mimeType: string;
  prompt: string;
  aspectRatio: "16:9" | "9:16";
  duration: "5s" | "8s" | "10s";
}): Promise<AnimateVideoResponse> {
  const res = await fetch("/api/video/animate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res));
  }
  return res.json() as Promise<AnimateVideoResponse>;
}
