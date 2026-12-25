import { prisma, isDatabaseConfigured } from "@/lib/db";
import { callLiteLlmEmbedding } from "./litellm-client";
import { saveAzulSeoMemory } from "./azul-pgvector";
import { extractJsonFromAiText, runAzulAI } from "./azul-ai-engine";

export interface B2bCriticVerdict {
  approved: boolean;
  score: number;
  criticModel: string;
  feedback: string;
  mustFixNotes: string[];
}

export const DEFAULT_STRATEGY_WEIGHTS: Array<{
  strategyKey: string;
  label: string;
  category: string;
  weight: number;
}> = [
  {
    strategyKey: "blog:pillar",
    label: "Pillar Silo Engineering Guide (1.600+ Words)",
    category: "B2B_CONTENT",
    weight: 1.35,
  },
  {
    strategyKey: "blog:geo_qa",
    label: "Direct Importer / AI Question Guide (GEO Q&A)",
    category: "B2B_CONTENT",
    weight: 1.2,
  },
  {
    strategyKey: "blog:comparison",
    label: "Machine Capacity & Metallurgy Comparison (X vs Y)",
    category: "B2B_CONTENT",
    weight: 1.15,
  },
  {
    strategyKey: "blog:container_sizing",
    label: "40ft High Cube SKD Container & HS-Code Import Guide",
    category: "B2B_CONTENT",
    weight: 1.25,
  },
  {
    strategyKey: "blog:maintenance_eeat",
    label: "PTO Setup, Spare Parts & Field Maintenance (E-E-A-T)",
    category: "B2B_CONTENT",
    weight: 1.0,
  },
  {
    strategyKey: "corridor:country_hub",
    label: "Country × Silo Customs & Sea-Freight Corridor",
    category: "PROGRAMMATIC_B2B",
    weight: 1.3,
  },
  {
    strategyKey: "meta:fob_hs_ctr",
    label: "FOB/CIF + CE + 40ft HC Meta CTR Doctor",
    category: "SERP_CTR",
    weight: 1.15,
  },
];

export const ALLOWED_STRATEGY_KEYS = new Set(DEFAULT_STRATEGY_WEIGHTS.map((w) => w.strategyKey));

export async function ensureStrategyWeightsSeeded(): Promise<void> {
  if (!isDatabaseConfigured()) return;
  try {
    for (const item of DEFAULT_STRATEGY_WEIGHTS) {
      await prisma.seoStrategyWeight.upsert({
        where: { strategyKey: item.strategyKey },
        create: {
          strategyKey: item.strategyKey,
          label: item.label,
          category: item.category,
          weight: item.weight,
        },
        update: {},
      });
    }
  } catch {
    // ignore
  }
}

export async function getCouncilDailyEnrichLimit(): Promise<number> {
  if (!isDatabaseConfigured()) return 5;
  try {
    const row = await prisma.siteSetting.findUnique({ where: { key: "seo.council.daily_enrich_limit" } });
    const val = Number((row?.valueJson as { limit?: number } | null)?.limit ?? 5);
    if (!Number.isFinite(val)) return 5;
    return Math.min(20, Math.max(2, Math.round(val)));
  } catch {
    return 5;
  }
}

/**
 * CROSS-PROVIDER MAKER -> CRITIC GATE (`runB2bCriticGate` / `runDailyCriticGate`)
 * Enforces that a DIFFERENT AI provider audits the draft before publication.
 * Fail-Closed: If JSON cannot be parsed or score < threshold, publication is held in IN_REVIEW.
 */
export async function runB2bCriticGate(params: {
  siloSlug?: string;
  topic: string;
  makerProvider: string;
  makerModel: string;
  contentType: "SILO_GUIDE" | "COUNTRY_HUB" | "BLOG" | "META" | "PRODUCT_DATASHEET";
  draftText: string;
}): Promise<B2bCriticVerdict> {
  const siloSlug = params.siloSlug || "agricultural-machinery";
  const criticCandidates = [
    { alias: "claude-sonnet-5", provider: "anthropic" },
    { alias: "gemini-3.5-flash-lite", provider: "google" },
    { alias: "groq-qwen3.8-27b", provider: "groq" },
    { alias: "document-generator", provider: "nvidia" },
    { alias: "cf-gpt-oss-120b", provider: "cloudflare" },
  ];

  const isMeta = params.contentType === "META";
  const minApproveScore = isMeta ? 7.2 : 7.5;

  const rubric = isMeta
    ? `Audit Criteria (B2B SERP Title & Meta Description):
1. metaTitle 30–60 chars, metaDescription 115–160 chars? (Outside range => score <= 5, approved: false)
2. Targets genuine B2B importer/distributor intent (FOB/CIF, 40ft HC container, CE/ISO, OEM, HS Code, Turkey export) rather than B2C retail fluff?
3. Zero confidential supplier factory leaks, zero hallucinated UL/FDA-Approved claims, zero consumer/adult contamination?
4. Compelling, specific engineering value proposition?`
    : `Audit Criteria (2026 Google Helpful Content, B2B E-E-A-T & GEO Citation Readiness):
1. Silo Isolation: Stays 100% inside the "${siloSlug}" vertical without cross-contaminating unrelated products? (Violation => score <= 4, approved: false)
2. GEO Executive Answer: Opens with a direct 50–65 word technical TL;DR answering capacity, PTO/power or grade, HS Code, FOB/CIF terms, and 40ft HC container loading?
3. Engineering Depth & Information Gain: Concrete technical specs, realistic trade logistics, and at least one structured HTML comparison table? Shallow generic paragraphs => score <= 5.5, approved: false!
4. Zero hallucinated statistics, zero fake certifications, zero confidential factory leaks?`;

  const criticCall = await runAzulAI({
    playbookKey: "critic_evaluator",
    siloSlug,
    explicitModels: criticCandidates,
    excludeProviders: [params.makerProvider],
    expectJson: true,
    enforceCompliance: false,
    temperature: 0.2,
    maxTokens: 1800,
    userPrompt: `Audit the following ${params.contentType} draft for Azul Global Trade (https://www.azulglobaltrade.com) out of 10.
${rubric}

Silo: ${siloSlug}
Topic: ${params.topic}
Draft:
${params.draftText.slice(0, 9500)}

Respond ONLY in valid JSON:
{
  "score": 8.6,
  "approved": true,
  "feedback": "Concise technical audit verdict",
  "mustFixNotes": ["Specific engineering or SEO fix if score < ${minApproveScore}"]
}`,
  });

  if (!criticCall.ok) {
    return {
      approved: false,
      score: 0,
      criticModel: "critic-offline-hold",
      feedback: `Eleştirmen modele ulaşılamadı (${criticCall.error}); Fail-Closed kilidi taslağı IN_REVIEW'e aldı.`,
      mustFixNotes: [],
    };
  }

  const parsed = extractJsonFromAiText<{
    score?: number;
    approved?: boolean;
    feedback?: string;
    mustFixNotes?: string[];
  }>(criticCall.text);

  const rawScore = Number(parsed?.score);
  if (!parsed || !Number.isFinite(rawScore) || typeof parsed.approved !== "boolean") {
    return {
      approved: false,
      score: 0,
      criticModel: `${criticCall.modelUsed} (JSON ayrıştırılamadı)`,
      feedback: "Eleştirmen geçersiz JSON döndürdü; Fail-Closed kilidi devreye girdi.",
      mustFixNotes: [],
    };
  }

  const score = Math.min(10, Math.max(1, rawScore));
  const approved = parsed.approved === true && score >= minApproveScore;
  const feedback = parsed.feedback || "Denetim tamamlandı.";
  const mustFixNotes = Array.isArray(parsed.mustFixNotes) ? parsed.mustFixNotes : [];

  if (isDatabaseConfigured()) {
    await prisma.seoCouncilSession
      .create({
        data: {
          sessionType: "DAILY_CRITIC",
          siloSlug,
          topic: `${params.contentType}: ${params.topic}`.slice(0, 240),
          proposerModel: params.makerModel,
          criticModel: criticCall.modelUsed,
          judgeModel: criticCall.modelUsed,
          proposerThesis: params.draftText.slice(0, 2500),
          criticCounter: `${feedback}${mustFixNotes.length ? `\nDüzeltilecekler: ${mustFixNotes.join("; ")}` : ""}`,
          finalVerdict: `Puan: ${score}/10 — ${approved ? "YAYIN ONAYLANDI" : "REVİZYON / İNCELEME GEREKLİ"}`,
          criticScore: score,
          approved,
        },
      })
      .catch(() => {});
  }

  return {
    approved,
    score,
    criticModel: criticCall.modelUsed,
    feedback,
    mustFixNotes,
  };
}

export const runDailyCriticGate = runB2bCriticGate;

export interface WildcardProposal {
  type: "COUNTRY_HUB" | "BLOG";
  siloSlug: string;
  countryName?: string;
  countrySlug?: string;
  title: string;
  focusKeyword: string;
  rationale: string;
}

/**
 * 3-PROVIDER AI STRATEGY COUNCIL DEBATE (`WEEKLY_DEBATE` / `MONTHLY_BOARD`)
 * Proposer (Google/NVIDIA) -> Red-Team Devil's Advocate (Groq/Cloudflare) -> Chief Judge (Anthropic Claude Opus 5)
 * Adjusts allowlisted strategy weights (0.40x..2.40x), adaptive daily product enrichment pacing (2..20),
 * and proposes %20 R&D Wildcard Country × Silo corridors & guides.
 */
export async function runStrategyCouncilDebate(
  sessionType: "WEEKLY_DEBATE" | "MONTHLY_BOARD" | "MONTHLY_EXPORT_BOARD" = "WEEKLY_DEBATE",
  focusSiloSlug = "agricultural-machinery"
): Promise<{
  ok: boolean;
  sessionId: string | null;
  proposerModel: string;
  criticModel: string;
  judgeModel: string;
  verdictSummary: string;
  appliedOverrides: number;
  dailyEnrichLimit: number;
  wildcardProposals: WildcardProposal[];
  recommendedCorridors: Array<{ siloSlug: string; countryName: string; countrySlug: string; angle: string }>;
  memoryLearned: string;
  error?: string;
}> {
  await ensureStrategyWeightsSeeded();

  let perfContext = `Active Primary Locomotive Silo: ${focusSiloSlug} (70% priority weight).`;
  if (isDatabaseConfigured()) {
    const [kwCount, topKws, actions, weights] = await Promise.all([
      prisma.seoKeywordTarget.count({ where: { status: "ACTIVE" } }).catch(() => 0),
      prisma.seoKeywordTarget
        .findMany({
          where: { status: "ACTIVE" },
          orderBy: [{ impressions28d: "desc" }, { opportunityScore: "desc" }],
          take: 10,
          select: { keyword: true, clusterKey: true, impressions28d: true, clicks28d: true, currentPosition: true },
        })
        .catch(() => []),
      prisma.seoAutonomousAction
        .findMany({
          orderBy: { createdAt: "desc" },
          take: 15,
          select: { actionType: true, status: true, templateKey: true, targetUrl: true },
        })
        .catch(() => []),
      prisma.seoStrategyWeight.findMany().catch(() => []),
    ]);
    perfContext = [
      `Active B2B Keywords: ${kwCount}`,
      `Top Keywords: ${topKws.map((k) => `"${k.keyword}" [${k.clusterKey}, pos:${k.currentPosition ?? "-"}, impr:${k.impressions28d}, clk:${k.clicks28d}]`).join(" | ") || "initial seed phase"}`,
      `Recent Actions: ${actions.map((a) => `${a.actionType}(${a.status})`).join(", ") || "none yet"}`,
      `Current Strategy Weights: ${weights.map((w) => `${w.strategyKey}=${Number(w.weight).toFixed(2)}`).join(", ")}`,
    ].join("\n");
  }

  // 1) Proposer Thesis (prefer Google / NVIDIA)
  const proposer = await runAzulAI({
    playbookKey: "silo_engineering_guide",
    siloSlug: focusSiloSlug,
    explicitModels: [
      { alias: "gemini-3.5-flash-lite", provider: "google" },
      { alias: "document-generator", provider: "nvidia" },
      { alias: "claude-sonnet-5", provider: "anthropic" },
    ],
    temperature: 0.45,
    maxTokens: 1600,
    userPrompt: `You are Member 1 (Growth Proposer) of Azul Global Trade's (${sessionType}) SEO & GEO Strategy Council.
Analyze our live B2B export performance and propose 3 high-ROI moves keeping Agricultural Machinery (70% locomotive) dominant while selectively growing Marble/Stone, Industrial, and Food silos without cross-silo contamination.
LIVE DATA:
${perfContext}

Write a concise, data-grounded strategic thesis (in Turkish for the executive board, keeping English target B2B keywords intact).`,
  });

  if (!proposer.ok) {
    return {
      ok: false,
      sessionId: null,
      proposerModel: "offline",
      criticModel: "offline",
      judgeModel: "offline",
      verdictSummary: proposer.error || "LiteLLM bağlantısı kurulamadı.",
      appliedOverrides: 0,
      dailyEnrichLimit: 5,
      wildcardProposals: [],
      recommendedCorridors: [],
      memoryLearned: "",
      error: proposer.error,
    };
  }

  // 2) Red-Team Devil's Advocate (different provider: Groq / Cloudflare / NVIDIA)
  const critic = await runAzulAI({
    playbookKey: "critic_evaluator",
    siloSlug: focusSiloSlug,
    excludeProviders: [proposer.provider],
    explicitModels: [
      { alias: "groq-qwen3.8-27b", provider: "groq" },
      { alias: "cf-gpt-oss-120b", provider: "cloudflare" },
      { alias: "reasoning-model", provider: "nvidia" },
      { alias: "gemini-3.5-flash-lite", provider: "google" },
    ],
    temperature: 0.3,
    maxTokens: 1400,
    userPrompt: `You are Member 2 (Red-Team Devil's Advocate) of Azul Global Trade's SEO Council.
Critique the Proposer's thesis below. Expose any B2C low-intent traps, keyword cannibalization risks, thin programmatic hub dangers, or customs/certification compliance risks. Write concisely in Turkish.

PROPOSER THESIS (${proposer.modelUsed}):
${proposer.text}`,
  });

  // 3) Chief Judge (Claude Opus 5 / Reasoning Model)
  const allowedKeysList = [...ALLOWED_STRATEGY_KEYS].join(", ");
  const judge = await runAzulAI({
    playbookKey: "critic_evaluator",
    roleOverride: "reasoning-model",
    siloSlug: focusSiloSlug,
    excludeProviders: [proposer.provider, ...(critic.provider ? [critic.provider] : [])].slice(0, 1),
    expectJson: true,
    temperature: 0.2,
    maxTokens: 2200,
    userPrompt: `You are the Chief Judge of Azul Global Trade's SEO & GEO Council (${sessionType}).
Synthesize the Proposer thesis and Red-Team critique into binding strategy adjustments.
Allowed strategyKey values ONLY: [${allowedKeysList}].
Weight range: 0.45 to 2.20.
dailyEnrichLimit: integer between 2 and 12 (nightly thin B2B product datasheet enrichments).

PROPOSER (${proposer.modelUsed}):
${proposer.text}

RED-TEAM CRITIC (${critic.modelUsed || "fallback"}):
${critic.text || "No counter-argument"}

Respond ONLY in valid JSON (verdictSummary and memoryLearned in Turkish; focusKeyword and title in English for global B2B SERP):
{
  "verdictSummary": "2-3 cümlelik net yönetim kurulu kararı (Türkçe)",
  "memoryLearned": "Yalnızca içerik/CTR/tablo kalitesi için 1 somut kural (uydurma yüzde/istatistik yazma, Türkçe)",
  "dailyEnrichLimit": 5,
  "strategyOverrides": [
    { "strategyKey": "blog:pillar", "weight": 1.4, "note": "Kısa gerekçe" }
  ],
  "wildcardProposals": [
    {
      "type": "COUNTRY_HUB",
      "siloSlug": "agricultural-machinery",
      "countryName": "Kenya",
      "countrySlug": "kenya",
      "title": "Agricultural Machinery Export from Turkey to Kenya: KEBS PVoC & CIF Mombasa 40ft HC Guide",
      "focusKeyword": "agricultural machinery exporter to kenya",
      "rationale": "Doğu Afrika traktör ekipmanı ve TMR yem karma talebi"
    }
  ]
}`,
  });

  const parsed = extractJsonFromAiText<{
    verdictSummary?: string;
    memoryLearned?: string;
    dailyEnrichLimit?: number;
    strategyOverrides?: Array<{ strategyKey?: string; weight?: number; note?: string }>;
    wildcardProposals?: WildcardProposal[];
  }>(judge.text);

  const verdictSummary = parsed?.verdictSummary || judge.text || "Konsey oturumu tamamlandı.";
  const dailyEnrichLimit = Math.min(20, Math.max(2, Math.round(Number(parsed?.dailyEnrichLimit || 5))));
  const memoryLearned = (parsed?.memoryLearned || "").trim().slice(0, 420);
  let appliedOverrides = 0;

  if (isDatabaseConfigured()) {
    for (const ov of parsed?.strategyOverrides || []) {
      if (!ov?.strategyKey || !ALLOWED_STRATEGY_KEYS.has(ov.strategyKey)) continue;
      const w = Number(ov.weight);
      if (!Number.isFinite(w)) continue;
      const clamped = Math.min(2.4, Math.max(0.4, Number(w.toFixed(2))));
      await prisma.seoStrategyWeight
        .update({
          where: { strategyKey: ov.strategyKey },
          data: { weight: clamped, councilNote: (ov.note || "").slice(0, 240) },
        })
        .then(() => {
          appliedOverrides++;
        })
        .catch(() => {});
    }

    await prisma.siteSetting
      .upsert({
        where: { key: "seo.council.daily_enrich_limit" },
        create: { key: "seo.council.daily_enrich_limit", group: "SEO", valueJson: { limit: dailyEnrichLimit } },
        update: { valueJson: { limit: dailyEnrichLimit } },
      })
      .catch(() => {});
  }

  const wildcardProposals = (parsed?.wildcardProposals || [])
    .filter((w) => w && w.title && w.focusKeyword && (w.type === "COUNTRY_HUB" || w.type === "BLOG"))
    .slice(0, 3);

  const recommendedCorridors = wildcardProposals
    .filter((w) => w.countryName && w.countrySlug)
    .map((w) => ({
      siloSlug: w.siloSlug || focusSiloSlug,
      countryName: w.countryName!,
      countrySlug: w.countrySlug!,
      angle: w.title,
    }));

  let sessionId: string | null = null;
  if (isDatabaseConfigured()) {
    const created = await prisma.seoCouncilSession
      .create({
        data: {
          sessionType: sessionType === "MONTHLY_EXPORT_BOARD" ? "MONTHLY_BOARD" : sessionType,
          siloSlug: focusSiloSlug,
          topic:
            sessionType === "WEEKLY_DEBATE"
              ? `Haftalık B2B İhracat & GEO Strateji Münazarası (${focusSiloSlug})`
              : `Aylık Büyük İhracat Strateji Kurulu`,
          proposerModel: proposer.modelUsed,
          criticModel: critic.modelUsed || "fallback",
          judgeModel: judge.modelUsed || proposer.modelUsed,
          proposerThesis: proposer.text.slice(0, 5000),
          criticCounter: (critic.text || "Karşı tez üretilemedi").slice(0, 5000),
          finalVerdict: verdictSummary.slice(0, 5000),
          approved: true,
          strategicOverridesJson: (parsed?.strategyOverrides || []) as unknown as object,
          wildcardProposalsJson: wildcardProposals as unknown as object,
          memoryLearned: memoryLearned || null,
        },
      })
      .catch(() => null);
    sessionId = created?.id || null;
  }

  // Note: Council consensus notes are stored in SeoCouncilSession and as COUNCIL_NOTE (not RANK_WIN)
  // so unverified LLM percentages never pollute factual prompt memory!
  if (memoryLearned) {
    const emb = await callLiteLlmEmbedding(memoryLearned).catch(() => null);
    await saveAzulSeoMemory({
      id: `council-${Date.now()}`,
      category: "COUNCIL_NOTE",
      siloSlug: focusSiloSlug,
      summary: memoryLearned,
      evidenceJson: { sessionId, judgeModel: judge.modelUsed },
      confidence: 0.82,
      embedding: emb?.embedding || null,
    }).catch(() => {});
  }

  return {
    ok: true,
    sessionId,
    proposerModel: proposer.modelUsed,
    criticModel: critic.modelUsed || "none",
    judgeModel: judge.modelUsed || proposer.modelUsed,
    verdictSummary,
    appliedOverrides,
    dailyEnrichLimit,
    wildcardProposals,
    recommendedCorridors,
    memoryLearned,
  };
}

export async function runExportCouncilDebate(params: {
  focusSiloSlug?: string;
  marketContext?: string;
}) {
  return runStrategyCouncilDebate("WEEKLY_DEBATE", params.focusSiloSlug || "agricultural-machinery");
}
