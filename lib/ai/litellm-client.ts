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

export const AZUL_ROLE_CHAINS: Record<AzulAiRole, RoleFallbackChain> = {
  "document-generator": {
    role: "document-generator",
    label: "B2B İhracat Baş Editörü (Mühendislik Rehberi, Ülke Koridoru, PR & Ürün)",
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
    label: "Baş İhracat Stratejisti & SEO Konsey Başhakemi",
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
    label: "Teknik SEO, GTİP/HS Kodu, Meta CTR & 5 Dil Lokalizasyon Uzmanı",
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
    label: "Yüksek Hızlı Katalog & Veri Zenginleştirici",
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
    label: "768-Boyutlu pgvector Silo Hafıza & Yamyamlık Bekçisi",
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

export interface StepAiModelStat {
  model: string;
  ok: number;
  fail: number;
  lastError?: string;
}

// Circuit breaker cooldown state per model alias
const modelCooldownUntil = new Map<string, number>();
let softBudgetCooldownUntil = 0;

// Per-step AI call trace buffer (used by seo-run-log.ts)
let activeStepTrace: Map<string, StepAiModelStat> | null = null;

export function beginStepAiTrace(): void {
  activeStepTrace = new Map();
}

export function endStepAiTrace(): StepAiModelStat[] {
  if (!activeStepTrace) return [];
  const out = [...activeStepTrace.values()];
  activeStepTrace = null;
  return out;
}

function recordTrace(model: string, ok: boolean, err?: string) {
  if (!activeStepTrace) return;
  const cur = activeStepTrace.get(model) || { model, ok: 0, fail: 0 };
  if (ok) cur.ok += 1;
  else {
    cur.fail += 1;
    if (err) cur.lastError = err.slice(0, 180);
  }
  activeStepTrace.set(model, cur);
}

export function getCircuitBreakerSnapshot(): Array<{ alias: string; remainingSec: number }> {
  const now = Date.now();
  const out: Array<{ alias: string; remainingSec: number }> = [];
  for (const [alias, until] of modelCooldownUntil.entries()) {
    if (until > now) {
      out.push({ alias, remainingSec: Math.ceil((until - now) / 1000) });
    } else {
      modelCooldownUntil.delete(alias);
    }
  }
  return out.sort((a, b) => b.remainingSec - a.remainingSec);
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
      if (cfg?.litellmApiKey && !cfg.litellmApiKey.startsWith("••••")) {
        apiKey = cfg.litellmApiKey.trim();
      }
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
  responseFormatJson?: boolean;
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
      error: "LITELLM_API_KEY tanımlı değil (.env veya /admin/seo-command üzerinden ayarlayın).",
    };
  }

  const now = Date.now();
  const excluded = new Set((params.excludeProviders || []).map((p) => p.toLowerCase()));
  const rawCandidates =
    params.explicitModels && params.explicitModels.length > 0
      ? params.explicitModels
      : AZUL_ROLE_CHAINS[params.role || "chat-model"].candidates;

  const filteredByProvider = rawCandidates.filter((c) => !excluded.has(c.provider.toLowerCase()));
  const readyCandidates = filteredByProvider.filter((c) => (modelCooldownUntil.get(c.alias) || 0) <= now);
  const candidates = readyCandidates.length > 0 ? readyCandidates : filteredByProvider;

  // If soft budget cooldown active, move expensive Opus down unless explicitly requested
  const ordered =
    softBudgetCooldownUntil > now && !params.explicitModels
      ? [...candidates].sort((a, b) => (a.alias === "claude-opus-5" ? 1 : b.alias === "claude-opus-5" ? -1 : 0))
      : candidates;

  let lastError = "Kullanılabilir aday model bulunamadı.";
  const wantJson = Boolean(params.expectJson || params.responseFormatJson);

  for (const cand of ordered) {
    const start = Date.now();
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 65_000);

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
          ...(wantJson ? { response_format: { type: "json_object" } } : {}),
        }),
      });
      clearTimeout(timer);

      if (!res.ok) {
        const errBody = await res.text().catch(() => "");
        lastError = `${cand.alias} HTTP ${res.status}: ${errBody.slice(0, 180)}`;
        recordTrace(cand.alias, false, lastError);
        if (res.status === 429 || res.status === 503 || /quota|rate.?limit|budget/i.test(errBody)) {
          modelCooldownUntil.set(cand.alias, Date.now() + 10 * 60_000);
          if (/budget/i.test(errBody)) softBudgetCooldownUntil = Date.now() + 30 * 60_000;
        }
        continue;
      }

      const data = await res.json();
      const text = String(data?.choices?.[0]?.message?.content || "").trim();
      if (!text || hasDegenerateRepetitionLoop(text)) {
        lastError = `${cand.alias} boş veya tekrar döngülü çıktı üretti.`;
        recordTrace(cand.alias, false, lastError);
        continue;
      }

      recordTrace(cand.alias, true);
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
      lastError = `${cand.alias} hata: ${err instanceof Error ? err.message : "zaman aşımı"}`;
      recordTrace(cand.alias, false, lastError);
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

export async function callLiteLlmWhisperTr(
  audioBlob: Blob,
  filename = "voice.webm"
): Promise<{ ok: boolean; text: string; error?: string }> {
  const cfg = await getLiteLlmRuntimeConfig();
  if (!cfg.configured) {
    return { ok: false, text: "", error: "LITELLM_API_KEY tanımlı değil." };
  }
  try {
    const fd = new FormData();
    fd.append("file", audioBlob, filename);
    fd.append("model", "whisper-tr");
    fd.append("language", "tr");

    const res = await fetch(`${cfg.baseUrl}/v1/audio/transcriptions`, {
      method: "POST",
      signal: AbortSignal.timeout(30_000),
      headers: { Authorization: `Bearer ${cfg.apiKey}` },
      body: fd,
    });
    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      return { ok: false, text: "", error: `Whisper HTTP ${res.status}: ${errText.slice(0, 140)}` };
    }
    const data = (await res.json()) as { text?: string };
    const clean = (data.text || "").trim();
    if (!clean) return { ok: false, text: "", error: "Ses kaydında konuşma algılanamadı." };
    return { ok: true, text: clean };
  } catch (err) {
    return { ok: false, text: "", error: err instanceof Error ? err.message : String(err) };
  }
}

export async function listLiteLlmModels(): Promise<{
  reachable: boolean;
  models: string[];
  providerBreakdown: Record<string, number>;
}> {
  const cfg = await getLiteLlmRuntimeConfig();
  if (!cfg.configured) {
    return { reachable: false, models: [], providerBreakdown: {} };
  }
  try {
    const res = await fetch(`${cfg.baseUrl}/v1/models`, {
      signal: AbortSignal.timeout(7_000),
      headers: { Authorization: `Bearer ${cfg.apiKey}` },
      cache: "no-store",
    });
    if (!res.ok) return { reachable: false, models: [], providerBreakdown: {} };
    const json = (await res.json()) as { data?: Array<{ id?: string; owned_by?: string }> };
    const items = json.data || [];
    const models = items.map((m) => String(m.id || "")).filter(Boolean);
    const providerBreakdown: Record<string, number> = {};
    for (const m of items) {
      const id = String(m.id || "").toLowerCase();
      let prov = String(m.owned_by || "").toLowerCase();
      if (!prov || prov === "openai" || prov === "litellm") {
        if (id.includes("claude")) prov = "anthropic";
        else if (id.includes("gemini") || id.includes("gemma")) prov = "google";
        else if (id.includes("groq")) prov = "groq";
        else if (id.startsWith("cf-")) prov = "cloudflare";
        else prov = "nvidia";
      }
      providerBreakdown[prov] = (providerBreakdown[prov] || 0) + 1;
    }
    return { reachable: true, models, providerBreakdown };
  } catch {
    return { reachable: false, models: [], providerBreakdown: {} };
  }
}

export interface LiteLlmQuotaSnapshot {
  connected: boolean;
  keyAlias: string | null;
  spendUsd: number;
  maxBudgetUsd: number | null;
  remainingBudgetUsd: number | null;
  budgetResetAt: string | null;
  rpmLimit: number | null;
  tpmLimit: number | null;
  softBudgetCooldown: boolean;
  modelSpend: Array<{ model: string; spendUsd: number }>;
  circuitBreaker: Array<{ alias: string; remainingSec: number }>;
  error?: string;
}

export async function fetchLiteLlmQuotaSnapshot(): Promise<LiteLlmQuotaSnapshot> {
  const cfg = await getLiteLlmRuntimeConfig();
  const circuitBreaker = getCircuitBreakerSnapshot();
  if (!cfg.configured) {
    return {
      connected: false,
      keyAlias: null,
      spendUsd: 0,
      maxBudgetUsd: null,
      remainingBudgetUsd: null,
      budgetResetAt: null,
      rpmLimit: null,
      tpmLimit: null,
      softBudgetCooldown: false,
      modelSpend: [],
      circuitBreaker,
      error: "LITELLM_API_KEY tanımlı değil.",
    };
  }
  try {
    const res = await fetch(`${cfg.baseUrl}/key/info`, {
      signal: AbortSignal.timeout(7_000),
      headers: { Authorization: `Bearer ${cfg.apiKey}` },
      cache: "no-store",
    });
    if (!res.ok) {
      return {
        connected: false,
        keyAlias: null,
        spendUsd: 0,
        maxBudgetUsd: null,
        remainingBudgetUsd: null,
        budgetResetAt: null,
        rpmLimit: null,
        tpmLimit: null,
        softBudgetCooldown: softBudgetCooldownUntil > Date.now(),
        modelSpend: [],
        circuitBreaker,
        error: `HTTP ${res.status}`,
      };
    }
    const json = (await res.json()) as {
      info?: {
        key_alias?: string;
        spend?: number;
        max_budget?: number | null;
        budget_reset_at?: string | null;
        rpm_limit?: number | null;
        tpm_limit?: number | null;
        model_spend?: Record<string, number>;
      };
    };
    const info = json.info || {};
    const spendUsd = Number(info.spend || 0);
    const maxBudgetUsd = info.max_budget != null ? Number(info.max_budget) : null;
    const remainingBudgetUsd =
      maxBudgetUsd != null ? Math.max(0, Number((maxBudgetUsd - spendUsd).toFixed(4))) : null;
    if (maxBudgetUsd != null && remainingBudgetUsd != null && remainingBudgetUsd < maxBudgetUsd * 0.1) {
      softBudgetCooldownUntil = Date.now() + 15 * 60_000;
    }
    const modelSpend = Object.entries(info.model_spend || {})
      .map(([model, s]) => ({ model, spendUsd: Number(s || 0) }))
      .filter((m) => m.spendUsd > 0)
      .sort((a, b) => b.spendUsd - a.spendUsd)
      .slice(0, 12);

    return {
      connected: true,
      keyAlias: info.key_alias || "azul-litellm",
      spendUsd,
      maxBudgetUsd,
      remainingBudgetUsd,
      budgetResetAt: info.budget_reset_at || null,
      rpmLimit: info.rpm_limit ?? null,
      tpmLimit: info.tpm_limit ?? null,
      softBudgetCooldown: softBudgetCooldownUntil > Date.now(),
      modelSpend,
      circuitBreaker,
    };
  } catch (err) {
    return {
      connected: false,
      keyAlias: null,
      spendUsd: 0,
      maxBudgetUsd: null,
      remainingBudgetUsd: null,
      budgetResetAt: null,
      rpmLimit: null,
      tpmLimit: null,
      softBudgetCooldown: softBudgetCooldownUntil > Date.now(),
      modelSpend: [],
      circuitBreaker,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}
