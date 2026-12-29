import "dotenv/config";
import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const HOST = "0.0.0.0";
const EMBEDDING_MODEL = "gemini-embedding-2";
const TAGGING_MODEL = "gemini-helium";
const DECISION_MODEL = "gemini-decision-2";
const VIDEO_MODEL = "gemini-omni-1.2-flash";
const MAX_TAGS_PER_ITEM = 10;
const QUALITY_CRITERIA = [
  "Unusable: severely blurred, black or blown-out, accidental shot, or obstructed.",
  "Below average: noticeable blur, weak lighting, or awkward framing.",
  "Good: sharp enough and well-framed for a personal photo library.",
  "Excellent: crisp focus, balanced exposure, and strong composition.",
];
const CATEGORY_CRITERIA: Record<string, string> = {
  architecture: "Buildings, bridges, monuments, urban facades, or architectural details.",
  food: "Meals, drinks, desserts, cooking, or cafe scenes.",
  interior: "Rooms, furniture, home decor, offices, or indoor spaces.",
  landscape: "Mountains, coastlines, horizons, valleys, sunsets, or wide scenic views.",
  nature: "Plants, trees, flowers, wildlife, macro nature, or close-up outdoors.",
  other: "Anything that does not clearly fit the other photographic categories.",
  portrait: "People, faces, headshots, group photos, or human subjects.",
  product: "Objects, gadgets, accessories, vehicles, or still-life products.",
  street: "Everyday city life, candid streets, alleys, transport, or urban atmosphere.",
};
const ALLOWED_VIDEO_ASPECTS = new Set(["16:9", "9:16"]);
const ALLOWED_VIDEO_DURATIONS = new Set(["5s", "8s", "10s"]);
const TAGGING_SYSTEM_INSTRUCTION =
  "Jsi přesný editor fotografických klíčových slov. Vždy vracej štítky VÝHRADNĚ v češtině, malými písmeny, stručné (1–3 slova bez #), bez duplicit a bez obecných výplňových slov. Popiš nejvýše 10 nejdůležitějších detailů snímku: hlavní subjekt a kategorii scény (např. krajina, portrét, architektura, jídlo, ulice, interiér, příroda), výrazné barvy, světlo a denní dobu, atmosféru a konkrétní viditelné objekty.";
const ALLOWED_IMAGE_MIME = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/gif",
]);

function getGeminiApiKey(): string | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
    return null;
  }
  return apiKey;
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = getGeminiApiKey();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { "User-Agent": "aistudio-build" } },
  });
}

function getDecisionsClient(): GoogleGenAI | null {
  const apiKey = getGeminiApiKey();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    apiVersion: "v1beta",
    httpOptions: { headers: { "User-Agent": "aistudio-build" } },
  });
}

function getMediaBetaClient(): GoogleGenAI | null {
  const apiKey = getGeminiApiKey();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    apiVersion: "v1beta",
    httpOptions: {
      timeout: 300_000,
      headers: { "User-Agent": "aistudio-build" },
    },
  });
}

function normalizeVector(values: number[]): number[] {
  let sumSq = 0;
  for (let i = 0; i < values.length; i += 1) {
    sumSq += values[i] * values[i];
  }
  const norm = Math.sqrt(sumSq);
  if (!norm || !Number.isFinite(norm)) {
    return values;
  }
  return values.map((v) => v / norm);
}

function stripDataUrlPrefix(raw: string): { data: string; detectedMime?: string } {
  const trimmed = raw.trim();
  const match = trimmed.match(/^data:([^;]+);base64,(.+)$/);
  if (match) {
    return { detectedMime: match[1].toLowerCase(), data: match[2] };
  }
  return { data: trimmed };
}

function extractApiError(err: unknown): { status: number; message: string } {
  if (err && typeof err === "object") {
    const anyErr = err as { status?: number; statusCode?: number; message?: string };
    const status =
      typeof anyErr.status === "number"
        ? anyErr.status
        : typeof anyErr.statusCode === "number"
          ? anyErr.statusCode
          : 500;
    const rawMsg = typeof anyErr.message === "string" ? anyErr.message : "Embedding request failed.";
    if (status === 401 || status === 403 || rawMsg.includes("PERMISSION_DENIED") || rawMsg.includes("API_KEY_INVALID")) {
      return {
        status: status === 500 ? 403 : status,
        message: "Gemini API key is invalid or unauthorized. Please check Settings > Secrets.",
      };
    }
    if (status === 429 || rawMsg.includes("RESOURCE_EXHAUSTED")) {
      return {
        status: 429,
        message: "Gemini API quota exceeded. Please try again shortly or verify your billing tier in Settings > Secrets.",
      };
    }
    return { status: status >= 400 && status < 600 ? status : 500, message: rawMsg };
  }
  return { status: 500, message: "Unexpected server error while computing embeddings." };
}

interface EmbedPayload {
  id?: string;
  text?: string;
  imageBase64?: string;
  mimeType?: string;
}

async function computeSingleEmbedding(ai: GoogleGenAI, payload: EmbedPayload): Promise<number[]> {
  const hasText = typeof payload.text === "string" && payload.text.trim().length > 0;
  const hasImage = typeof payload.imageBase64 === "string" && payload.imageBase64.trim().length > 0;

  if (!hasText && !hasImage) {
    const err = new Error("Provide either text or imageBase64 to compute an embedding.") as Error & { status?: number };
    err.status = 400;
    throw err;
  }

  let contents: Array<string | { inlineData: { data: string; mimeType: string } }>;
  if (hasImage) {
    const { data, detectedMime } = stripDataUrlPrefix(payload.imageBase64!);
    const mimeType = (payload.mimeType || detectedMime || "image/jpeg").toLowerCase();
    const normalizedMime = mimeType === "image/jpg" ? "image/jpeg" : mimeType;
    if (!ALLOWED_IMAGE_MIME.has(normalizedMime)) {
      const err = new Error(`Unsupported image MIME type: ${mimeType}`) as Error & { status?: number };
      err.status = 400;
      throw err;
    }
    contents = [{ inlineData: { data, mimeType: normalizedMime } }];
  } else {
    contents = [payload.text!.trim()];
  }

  const maxAttempts = 2;
  let lastError: unknown = null;
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      const result = await ai.models.embedContent({
        model: EMBEDDING_MODEL,
        contents,
      });
      const vector = result.embeddings?.[0]?.values;
      if (!Array.isArray(vector) || vector.length === 0) {
        throw new Error("Embedding response did not contain vector values.");
      }
      return normalizeVector(vector);
    } catch (err) {
      lastError = err;
      const { status } = extractApiError(err);
      if (attempt < maxAttempts && (status === 429 || status >= 500)) {
        await new Promise((resolve) => setTimeout(resolve, 650 * attempt));
        continue;
      }
      throw err;
    }
  }
  throw lastError ?? new Error("Embedding request failed.");
}

interface TagSuggestPayload {
  id?: string;
  imageBase64?: string;
  mimeType?: string;
}

function normalizeTagList(rawTags: unknown): string[] {
  if (!Array.isArray(rawTags)) return [];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const raw of rawTags) {
    if (typeof raw !== "string") continue;
    const cleaned = raw
      .replace(/^#+/, "")
      .replace(/\s+/g, " ")
      .trim()
      .toLowerCase();
    if (!cleaned || cleaned.length > 48) continue;
    if (seen.has(cleaned)) continue;
    seen.add(cleaned);
    result.push(cleaned);
    if (result.length >= MAX_TAGS_PER_ITEM) break;
  }
  return result;
}

async function suggestTagsForSingleImage(
  ai: GoogleGenAI,
  payload: TagSuggestPayload
): Promise<string[]> {
  if (typeof payload.imageBase64 !== "string" || payload.imageBase64.trim().length === 0) {
    const err = new Error("Provide imageBase64 to suggest tags.") as Error & { status?: number };
    err.status = 400;
    throw err;
  }

  const { data, detectedMime } = stripDataUrlPrefix(payload.imageBase64);
  const rawMime = (payload.mimeType || detectedMime || "image/jpeg").toLowerCase();
  const normalizedMime = rawMime === "image/jpg" ? "image/jpeg" : rawMime;
  if (!ALLOWED_IMAGE_MIME.has(normalizedMime)) {
    const err = new Error(`Unsupported image MIME type: ${rawMime}`) as Error & { status?: number };
    err.status = 400;
    throw err;
  }

  const maxAttempts = 2;
  let lastError: unknown = null;
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      const interaction = await ai.interactions.create({
        model: TAGGING_MODEL,
        store: false,
        system_instruction: TAGGING_SYSTEM_INSTRUCTION,
        input: [
          {
            type: "image",
            mime_type: normalizedMime as "image/jpeg" | "image/png" | "image/webp" | "image/gif",
            data,
          },
          {
            type: "text",
            text: "Analyzuj tento snímek a vrať až 10 konkrétních českých štítků jako JSON objekt s polem \"tags\".",
          },
        ],
        generation_config: {
          thinking_level: "low",
        },
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              tags: {
                type: "array",
                items: { type: "string" },
                maxItems: MAX_TAGS_PER_ITEM,
              },
            },
            required: ["tags"],
          },
        },
      });

      const textOutput =
        typeof interaction.output_text === "string" ? interaction.output_text.trim() : "";

      if (!textOutput) {
        throw new Error("Model returned an empty tagging response.");
      }

      let parsed: unknown;
      try {
        parsed = JSON.parse(textOutput);
      } catch {
        throw new Error("Model returned malformed JSON for suggested tags.");
      }

      const rawTags =
        parsed && typeof parsed === "object" && "tags" in parsed
          ? (parsed as { tags?: unknown }).tags
          : [];
      return normalizeTagList(rawTags);
    } catch (err) {
      lastError = err;
      const { status } = extractApiError(err);
      if (attempt < maxAttempts && (status === 429 || status >= 500)) {
        await new Promise((resolve) => setTimeout(resolve, 650 * attempt));
        continue;
      }
      throw err;
    }
  }

  throw lastError ?? new Error("Tag suggestion request failed.");
}

interface DecisionEvaluatePayload {
  id?: string;
  imageBase64?: string;
  mimeType?: string;
}

interface DecisionEvalOutput {
  keepRecommendation: "keep" | "review" | "archive";
  qualityScore: number;
  qualityLevel: number;
  category: string;
  categoryConfidence: number;
  isSharpProb: number;
  isWellExposedProb: number;
  evaluatedAt: number;
}

async function evaluateSingleDecision(
  decisionsAi: GoogleGenAI,
  payload: DecisionEvaluatePayload
): Promise<DecisionEvalOutput> {
  if (typeof payload.imageBase64 !== "string" || payload.imageBase64.trim().length === 0) {
    const err = new Error("Provide imageBase64 to evaluate a photo.") as Error & { status?: number };
    err.status = 400;
    throw err;
  }

  const { data, detectedMime } = stripDataUrlPrefix(payload.imageBase64);
  const rawMime = (payload.mimeType || detectedMime || "image/jpeg").toLowerCase();
  const normalizedMime = rawMime === "image/jpg" ? "image/jpeg" : rawMime;
  if (!ALLOWED_IMAGE_MIME.has(normalizedMime)) {
    const err = new Error(`Unsupported image MIME type: ${rawMime}`) as Error & { status?: number };
    err.status = 400;
    throw err;
  }

  const result = await decisionsAi.decisions.create({
    model: DECISION_MODEL,
    input: [
      {
        type: "image",
        data,
        mime_type: normalizedMime as "image/jpeg" | "image/png" | "image/webp" | "image/gif",
        resolution: "low",
      },
    ],
    questions: {
      is_sharp: {
        type: "noul",
        instructions: "Is the main subject of this photo sharp and in focus without severe motion blur?",
        criteria: {
          true_description: "The photo is reasonably sharp and focused on its subject.",
          false_description: "Noticeably blurred, shaky, or out of focus.",
        },
      },
      is_well_exposed: {
        type: "noul",
        instructions: "Is this photo adequately exposed and usable for a personal gallery?",
        criteria: {
          true_description: "Balanced or intentionally moody exposure with clear subject detail.",
          false_description: "Severely underexposed, blown out, or accidental dark/blank frame.",
        },
      },
      category: {
        type: "choice",
        instructions: "Which photographic category best describes this image?",
        criteria: CATEGORY_CRITERIA,
      },
      quality: {
        type: "score",
        instructions: "Rate the overall technical and compositional quality of this photo for a personal library.",
        criteria: QUALITY_CRITERIA,
      },
    },
  });

  if (!result.answers) {
    const reason = (result as { prompt_feedback?: { block_reason?: string } }).prompt_feedback?.block_reason;
    const err = new Error(
      reason ? `Decision evaluation blocked (${reason}).` : "Decision API returned no answers for this image."
    ) as Error & { status?: number };
    err.status = 400;
    throw err;
  }

  const sharpAns = result.answers.is_sharp;
  const exposedAns = result.answers.is_well_exposed;
  const categoryAns = result.answers.category;
  const qualityAns = result.answers.quality;

  const isSharpProb = sharpAns?.type === "noul" ? sharpAns.noul : 0.5;
  const isWellExposedProb = exposedAns?.type === "noul" ? exposedAns.noul : 0.5;
  const category =
    categoryAns?.type === "choice" && categoryAns.choice in CATEGORY_CRITERIA
      ? categoryAns.choice
      : "other";
  const categoryConfidence = categoryAns?.type === "choice" ? categoryAns.confidence : 0;
  const rawScore = qualityAns?.type === "score" ? qualityAns.score : 1.5;
  const maxIndex = QUALITY_CRITERIA.length - 1;
  const qualityScore = Math.max(0, Math.min(1, rawScore / maxIndex));
  const qualityLevel = Math.max(0, Math.min(maxIndex, Math.round(rawScore)));

  let keepRecommendation: "keep" | "review" | "archive" = "review";
  if (qualityScore >= 0.62 && isSharpProb >= 0.55 && isWellExposedProb >= 0.5) {
    keepRecommendation = "keep";
  } else if (qualityScore < 0.38 || isSharpProb < 0.3 || isWellExposedProb < 0.3) {
    keepRecommendation = "archive";
  }

  return {
    keepRecommendation,
    qualityScore,
    qualityLevel,
    category,
    categoryConfidence,
    isSharpProb,
    isWellExposedProb,
    evaluatedAt: Date.now(),
  };
}

async function createServer() {
  const app = express();
  app.use(express.json({ limit: "24mb" }));

  app.get("/api/health", (_req, res) => {
    const configured = Boolean(getGeminiApiKey());
    res.json({
      ok: true,
      embeddingsConfigured: configured,
      taggingConfigured: configured,
      decisionsConfigured: configured,
      videoConfigured: configured,
      model: EMBEDDING_MODEL,
      taggingModel: TAGGING_MODEL,
      decisionsModel: DECISION_MODEL,
      videoModel: VIDEO_MODEL,
    });
  });

  app.post("/api/embeddings/embed", async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: "GEMINI_API_KEY is not configured. Please add it in Settings > Secrets to enable Smart Search & Match.",
      });
      return;
    }

    try {
      const body = (req.body ?? {}) as EmbedPayload;
      const embedding = await computeSingleEmbedding(ai, body);
      res.json({
        id: body.id ?? null,
        model: EMBEDDING_MODEL,
        dimensions: embedding.length,
        embedding,
      });
    } catch (err) {
      const { status, message } = extractApiError(err);
      res.status(status).json({ error: message });
    }
  });

  app.post("/api/embeddings/batch", async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: "GEMINI_API_KEY is not configured. Please add it in Settings > Secrets to enable Smart Search & Match.",
      });
      return;
    }

    const items = Array.isArray(req.body?.items) ? (req.body.items as EmbedPayload[]) : null;
    if (!items || items.length === 0) {
      res.status(400).json({ error: "Provide a non-empty items array." });
      return;
    }
    if (items.length > 24) {
      res.status(400).json({ error: "Batch size limit is 24 items per request." });
      return;
    }

    const client = ai;
    const batchItems = items;
    const results: Array<{ id: string | null; embedding?: number[]; error?: string }> = [];
    const concurrency = 2;
    let cursor = 0;

    async function worker() {
      while (cursor < batchItems.length) {
        const index = cursor;
        cursor += 1;
        const item = batchItems[index];
        try {
          const embedding = await computeSingleEmbedding(client, item);
          results[index] = { id: item.id ?? null, embedding };
        } catch (err) {
          const { message } = extractApiError(err);
          results[index] = { id: item.id ?? null, error: message };
        }
      }
    }

    await Promise.all(Array.from({ length: Math.min(concurrency, batchItems.length) }, () => worker()));
    res.json({ model: EMBEDDING_MODEL, results });
  });

  app.post("/api/tags/suggest", async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: "GEMINI_API_KEY is not configured. Please add it in Settings > Secrets to enable AI tag suggestions.",
      });
      return;
    }

    try {
      const body = (req.body ?? {}) as TagSuggestPayload;
      const tags = await suggestTagsForSingleImage(ai, body);
      res.json({
        id: body.id ?? null,
        model: TAGGING_MODEL,
        tags,
      });
    } catch (err) {
      const { status, message } = extractApiError(err);
      res.status(status).json({ error: message });
    }
  });

  app.post("/api/tags/batch", async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: "GEMINI_API_KEY is not configured. Please add it in Settings > Secrets to enable AI tag suggestions.",
      });
      return;
    }

    const items = Array.isArray(req.body?.items) ? (req.body.items as TagSuggestPayload[]) : null;
    if (!items || items.length === 0) {
      res.status(400).json({ error: "Provide a non-empty items array." });
      return;
    }
    if (items.length > 16) {
      res.status(400).json({ error: "Tagging batch size limit is 16 items per request." });
      return;
    }

    const client = ai;
    const batchItems = items;
    const results: Array<{ id: string | null; tags?: string[]; error?: string }> = [];
    const concurrency = 2;
    let cursor = 0;

    async function worker() {
      while (cursor < batchItems.length) {
        const index = cursor;
        cursor += 1;
        const item = batchItems[index];
        try {
          const tags = await suggestTagsForSingleImage(client, item);
          results[index] = { id: item.id ?? null, tags };
        } catch (err) {
          const { message } = extractApiError(err);
          results[index] = { id: item.id ?? null, error: message };
        }
      }
    }

    await Promise.all(Array.from({ length: Math.min(concurrency, batchItems.length) }, () => worker()));
    res.json({ model: TAGGING_MODEL, results });
  });

  app.post("/api/decisions/evaluate", async (req, res) => {
    const decisionsAi = getDecisionsClient();
    if (!decisionsAi) {
      res.status(503).json({
        error: "GEMINI_API_KEY is not configured. Please add it in Settings > Secrets to enable photo evaluation.",
      });
      return;
    }

    try {
      const body = (req.body ?? {}) as DecisionEvaluatePayload;
      const decision = await evaluateSingleDecision(decisionsAi, body);
      res.json({
        id: body.id ?? null,
        model: DECISION_MODEL,
        decision,
      });
    } catch (err) {
      const { status, message } = extractApiError(err);
      res.status(status).json({ error: message });
    }
  });

  app.post("/api/decisions/batch", async (req, res) => {
    const decisionsAi = getDecisionsClient();
    if (!decisionsAi) {
      res.status(503).json({
        error: "GEMINI_API_KEY is not configured. Please add it in Settings > Secrets to enable photo evaluation.",
      });
      return;
    }

    const items = Array.isArray(req.body?.items)
      ? (req.body.items as DecisionEvaluatePayload[])
      : null;
    if (!items || items.length === 0) {
      res.status(400).json({ error: "Provide a non-empty items array." });
      return;
    }
    if (items.length > 16) {
      res.status(400).json({ error: "Decision batch size limit is 16 items per request." });
      return;
    }

    const client = decisionsAi;
    const batchItems = items;
    const results: Array<{ id: string | null; decision?: DecisionEvalOutput; error?: string }> = [];
    const concurrency = 2;
    let cursor = 0;

    async function worker() {
      while (cursor < batchItems.length) {
        const index = cursor;
        cursor += 1;
        const item = batchItems[index];
        try {
          const decision = await evaluateSingleDecision(client, item);
          results[index] = { id: item.id ?? null, decision };
        } catch (err) {
          const { message } = extractApiError(err);
          results[index] = { id: item.id ?? null, error: message };
        }
      }
    }

    await Promise.all(Array.from({ length: Math.min(concurrency, batchItems.length) }, () => worker()));
    res.json({ model: DECISION_MODEL, results });
  });

  app.post("/api/video/animate", async (req, res) => {
    const mediaBetaAi = getMediaBetaClient();
    if (!mediaBetaAi) {
      res.status(503).json({
        error: "GEMINI_API_KEY is not configured. Please add it in Settings > Secrets to animate photos.",
      });
      return;
    }

    const body = (req.body ?? {}) as {
      imageBase64?: string;
      mimeType?: string;
      prompt?: string;
      aspectRatio?: string;
      duration?: string;
    };

    if (typeof body.imageBase64 !== "string" || body.imageBase64.trim().length === 0) {
      res.status(400).json({ error: "Provide an image to animate." });
      return;
    }

    const prompt =
      typeof body.prompt === "string" && body.prompt.trim().length > 0
        ? body.prompt.trim().slice(0, 800)
        : "Subtle natural camera motion with gentle light and atmospheric movement.";
    const aspectRatio = ALLOWED_VIDEO_ASPECTS.has(body.aspectRatio ?? "")
      ? (body.aspectRatio as "16:9" | "9:16")
      : "16:9";
    const duration = ALLOWED_VIDEO_DURATIONS.has(body.duration ?? "")
      ? (body.duration as "5s" | "8s" | "10s")
      : "5s";

    const { data, detectedMime } = stripDataUrlPrefix(body.imageBase64);
    const rawMime = (body.mimeType || detectedMime || "image/jpeg").toLowerCase();
    const normalizedMime = rawMime === "image/jpg" ? "image/jpeg" : rawMime;
    if (!ALLOWED_IMAGE_MIME.has(normalizedMime)) {
      res.status(400).json({ error: `Unsupported image MIME type: ${rawMime}` });
      return;
    }

    try {
      const interaction = await mediaBetaAi.interactions.create(
        {
          model: VIDEO_MODEL,
          input: [
            {
              type: "image",
              mime_type: normalizedMime as "image/jpeg" | "image/png" | "image/webp" | "image/gif",
              data,
            },
            {
              type: "text",
              text: prompt,
            },
          ],
          background: false,
          store: false,
          stream: false,
          response_format: {
            type: "video",
            aspect_ratio: aspectRatio,
            duration,
            resolution: "720p",
          },
        },
        { timeout: 300_000 }
      );

      const videoPart = interaction.output_video;
      if (videoPart?.data) {
        res.json({
          model: VIDEO_MODEL,
          videoBase64: videoPart.data,
          mimeType: videoPart.mime_type || "video/mp4",
          aspectRatio,
          duration,
        });
        return;
      }

      if (videoPart?.uri) {
        const fetched = await fetch(videoPart.uri);
        if (!fetched.ok) {
          throw new Error(`Could not download generated video (${fetched.status}).`);
        }
        const buf = Buffer.from(await fetched.arrayBuffer());
        res.json({
          model: VIDEO_MODEL,
          videoBase64: buf.toString("base64"),
          mimeType: videoPart.mime_type || fetched.headers.get("content-type") || "video/mp4",
          aspectRatio,
          duration,
        });
        return;
      }

      res.status(502).json({
        error: `Model did not return a video (status: ${interaction.status ?? "unknown"}).`,
      });
    } catch (err) {
      const { status, message } = extractApiError(err);
      res.status(status).json({ error: message });
    }
  });

  const isProd = process.env.NODE_ENV === "production";
  const distDir = path.resolve(__dirname, "dist");

  if (!isProd) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, ws: false },
      appType: "spa",
    });
    // Vite 8's /@vite/client unconditionally opens an HMR WebSocket even with
    // hmr: false and ws: false. Strip that single connect call in dev mode so
    // preview proxies without WS support do not log a false startup error.
    app.get("/@vite/client", async (_req, res, next) => {
      try {
        const result = await vite.transformRequest("/@vite/client");
        if (!result?.code) {
          next();
          return;
        }
        const patched = result.code
          .replace(
            "transport.connect(createHMRHandler(handleMessage));",
            "/* HMR WebSocket disabled in middleware mode */"
          )
          .replace(
            'else throw new SendBeforeConnectError("send was called before connect");',
            "else return;"
          );
        res.setHeader("Content-Type", "application/javascript; charset=utf-8");
        res.setHeader("Cache-Control", "no-store");
        res.send(patched);
      } catch {
        next();
      }
    });
    app.use(vite.middlewares);
  } else if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get("*", (req, res) => {
      if (req.path.startsWith("/api/")) {
        res.status(404).json({ error: "API route not found." });
        return;
      }
      res.sendFile(path.join(distDir, "index.html"));
    });
  } else {
    app.get("*", (_req, res) => {
      res.status(503).send("Build directory not found. Run npm run build first.");
    });
  }

  app.listen(PORT, HOST, () => {
    console.log(`Folio server running at http://${HOST}:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error("Failed to start Folio server:", err);
  process.exit(1);
});
