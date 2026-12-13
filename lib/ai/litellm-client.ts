import "server-only";
import crypto from "crypto";
import { prisma, isDatabaseConfigured } from "@/lib/db";

export type AzulAiRole =
  | "document-generator"
  | "reasoning-model"
  | "chat-model"
  | "fast-model"
  | "embedding-model";

export interface RoleFallbackChain {
  role: AzulAiRole;
  label: string;
  candidates: Array<{
    alias: string;
    provider: "anthropic" | "google" | "nvidia" | "groq" | "cloudflare";
  }>;
}

/**
 * Shared Dokploy Multi-Provider LiteLLM Gateway (`botas-litellm:4000`)
 * Guarantees automatic millisecond failover across Anthropic Claude, NVIDIA, Google Gemini, Groq, and Cloudflare.
 */
export const AZUL_ROLE_CHAINS: Record<AzulAiRole, RoleFallbackChain> = {
  "document-generator": {
    role: "document-generator",
    label: "Chief B2B Export Engineering Editor (Guides, Country Hubs, Product Specs)",
    candidates: [
      { alias: "claude-sonnet-5", provider: "anthropic" },
      { alias: "claude-opus-5", provider: "anthropic" },
      { alias: "document-generator", provider: "nvidia" },
      { alias: "groq-qwen3.8-27b", provider: "groq" },
      { alias: "gemini-3.5-flash-lite", provider: "google" },
      { alias: "chat-model", provider: "google" },
      { alias: "groq-gpt-oss-120b", provider: "groq" },
      { alias: "cf-gpt-oss-120b", provider: "cloudflare" },
    ],
  },
  "reasoning-model": {
    role: "reasoning-model",
    label: "Chief Export Strategist & SEO Council Judge",
    candidates: [
      { alias: "claude-opus-5", provider: "anthropic" },
      { alias: "claude-sonnet-5", provider: "anthropic" },
      { alias: "reasoning-model", provider: "nvidia" },
      { alias: "document-generator", provider: "nvidia" },
      { alias: "groq-qwen3.8-27b", provider: "groq" },
      { alias: "gemini-3.5-flash-lite", provider: "google" },
      { alias: "cf-gpt-oss-120b", provider: "cloudflare" },
    ],
  },
  "chat-model": {
    role: "chat-model",
    label: "Technical SEO, HS-Code Matrix, Meta CTR & Multilingual Localizer",
    candidates: [
      { alias: "claude-sonnet-5", provider: "anthropic" },
      { alias: "gemini-3.5-flash-lite", provider: "google" },
      { alias: "groq-qwen3.8-27b", provider: "groq" },
      { alias: "chat-model", provider: "google" },
      { alias: "fast-model", provider: "nvidia" },
      { alias: "groq-gpt-oss-120b", provider: "groq" },
    ],
  },
  "fast-model": {
    role: "fast-model",
    label: "High-Throughput Batch Enricher",
    candidates: [
      { alias: "fast-model", provider: "nvidia" },
      { alias: "groq-qwen3.8-27b", provider: "groq" },
      { alias: "gemini-3.5-flash-lite", provider: "google" },
      { alias: "groq-gpt-oss-120b", provider: "groq" },
      { alias: "cf-gemma-4-26b", provider: "cloudflare" },
    ],
  },
  "embedding-model": {
    role: "embedding-model",
    label: "768-Dim pgvector Silo Memory & Cannibalization Guard",
    candidates: [{ alias: "embedding-model", provider: "nvidia" }],
  },
};

export interface LiteLlmChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface LiteLlmCallResult {
  ok: boolean;
  text: string;
  modelUsed: string;
  provider: string;
  promptTokens: number;
  completionTokens: number;
  latencyMs: number;
  error?: string;
}

export async function getLiteLlmRuntimeConfig(): Promise<{
  baseUrl: string;
  apiKey: string;
  configured: boolean;
}> {
  let baseUrl = (process.env.LITELLM_BASE_URL || "http://botas-litellm:4000").replace(/\/$/, "");
  let apiKey = (process.env.LITELLM_API_KEY || "").trim();

  if (isDatabaseConfigured()) {
    try {
      const row = await prisma.siteSetting.findUnique({ where: { key: "seo.autopilot" } });
      const cfg = row?.valueJson as { litellmBaseUrl?: string; litellmApiKey?: string } | null;
      if (cfg?.litellmBaseUrl) baseUrl = cfg.litellmBaseUrl.replace(/\/$/, "");
      if (cfg?.litellmApiKey) apiKey = cfg.litellmApiKey.trim();
    } catch {
      // ignore
    }
  }

  return {
    baseUrl,
    apiKey,
    configured: apiKey.length > 5,
  };
}

export function hasDegenerateRepetitionLoop(text: string): boolean {
  if (!text || text.length < 300) return false;
  const sentences = text
    .split(/[.!?\n]+/)
    .map((s) => s.trim().toLowerCase())
    .filter((s) => s.length > 35);
  if (sentences.length < 6) return false;

  const freq = new Map<string, number>();
  for (const s of sentences) {
    const c = (freq.get(s) || 0) + 1;
    if (c >= 4) return true;
    freq.set(s, c);
  }
  return false;
}

export async function callLiteLlmChat(params: {
  role?: AzulAiRole;
  explicitModels?: Array<{ alias: string; provider: string }>;
  excludeProviders?: string[];
  messages: LiteLlmChatMessage[];
  temperature?: number;
  maxTokens?: number;
  expectJson?: boolean;
}): Promise<LiteLlmCallResult> {
  const cfg = await getLiteLlmRuntimeConfig();
  if (!cfg.configured) {
    return {
      ok: false,
      text: "",
      modelUsed: "none",
      provider: "none",
      promptTokens: 0,
      completionTokens: 0,
      latencyMs: 0,
      error: "LITELLM_API_KEY is not configured yet (set in .env or /admin/seo-command).",
    };
  }

  const excluded = new Set((params.excludeProviders || []).map((p) => p.toLowerCase()));
  const rawCandidates =
    params.explicitModels && params.explicitModels.length > 0
      ? params.explicitModels
      : AZUL_ROLE_CHAINS[params.role || "chat-model"].candidates;

  const candidates = rawCandidates.filter((c) => !excluded.has(c.provider.toLowerCase()));
  let lastError = "No available candidate models.";

  for (const cand of candidates) {
    const start = Date.now();
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 55_000);

      const res = await fetch(`${cfg.baseUrl}/v1/chat/completions`, {
        method: "POST",
        signal: ctrl.signal,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${cfg.apiKey}`,
        },
        body: JSON.stringify({
          model: cand.alias,
          messages: params.messages,
          temperature: params.temperature ?? 0.35,
          max_tokens: params.maxTokens ?? 4096,
          ...(params.expectJson ? { response_format: { type: "json_object" } } : {}),
        }),
      });
      clearTimeout(timer);

      if (!res.ok) {
        const errBody = await res.text().catch(() => "");
        lastError = `${cand.alias} HTTP ${res.status}: ${errBody.slice(0, 180)}`;
        continue;
      }

      const data = await res.json();
      const text = String(data?.choices?.[0]?.message?.content || "").trim();
      if (!text || hasDegenerateRepetitionLoop(text)) {
        lastError = `${cand.alias} returned empty or repetitive loop output.`;
        continue;
      }

      return {
        ok: true,
        text,
        modelUsed: cand.alias,
        provider: cand.provider,
        promptTokens: Number(data?.usage?.prompt_tokens || 0),
        completionTokens: Number(data?.usage?.completion_tokens || 0),
        latencyMs: Date.now() - start,
      };
    } catch (err: unknown) {
      lastError = `${cand.alias} exception: ${err instanceof Error ? err.message : "timeout"}`;
    }
  }

  return {
    ok: false,
    text: "",
    modelUsed: "failed",
    provider: "none",
    promptTokens: 0,
    completionTokens: 0,
    latencyMs: 0,
    error: lastError,
  };
}

/**
 * Generates 768-dim vector via LiteLLM embedding-model, with deterministic SHA-hash projection fallback
 * if the embedding container is temporarily unreachable.
 */
export async function callLiteLlmEmbedding(text: string): Promise<{
  ok: boolean;
  embedding: number[];
  mode: "litellm" | "deterministic-fallback";
}> {
  const clean = (text || "").trim().slice(0, 4000);
  const cfg = await getLiteLlmRuntimeConfig();

  if (cfg.configured && clean.length > 0) {
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 12_000);
      const res = await fetch(`${cfg.baseUrl}/v1/embeddings`, {
        method: "POST",
        signal: ctrl.signal,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${cfg.apiKey}`,
        },
        body: JSON.stringify({
          model: "embedding-model",
          input: clean,
        }),
      });
      clearTimeout(timer);
      if (res.ok) {
        const data = await res.json();
        const vec = data?.data?.[0]?.embedding;
        if (Array.isArray(vec) && vec.length >= 256) {
          const norm768 = vec.slice(0, 768).map(Number);
          while (norm768.length < 768) norm768.push(0);
          return { ok: true, embedding: norm768, mode: "litellm" };
        }
      }
    } catch {
      // fall through to deterministic vector
    }
  }

  // Deterministic 768-dim bag-of-trigrams projection so offline dev tests never crash
  const vec = new Array<number>(768).fill(0);
  const tokens = clean.toLowerCase().split(/\s+/).filter(Boolean);
  for (const tok of tokens) {
    const hash = crypto.createHash("sha256").update(tok).digest();
    const idx = hash.readUInt16BE(0) % 768;
    const sign = (hash[2] & 1) === 0 ? 1 : -1;
    vec[idx] += sign;
  }
  const mag = Math.sqrt(vec.reduce((s, v) => s + v * v, 0)) || 1;
  return {
    ok: false,
    embedding: vec.map((v) => v / mag),
    mode: "deterministic-fallback",
  };
}
