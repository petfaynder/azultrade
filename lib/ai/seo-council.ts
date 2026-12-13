import "server-only";
import { prisma, isDatabaseConfigured } from "@/lib/db";
import { extractJsonFromAiText, runAzulAI } from "./azul-ai-engine";

export interface B2bCriticVerdict {
  approved: boolean;
  score: number;
  criticModel: string;
  feedback: string;
  mustFixNotes: string[];
}

/**
 * CROSS-PROVIDER MAKER -> CRITIC GATE (`runB2bCriticGate`)
 * Enforces that a DIFFERENT AI provider audits the draft before publication.
 * Fail-Closed: If JSON cannot be parsed or score < threshold (7.8 for guides/hubs, 7.2 for meta), publication is halted.
 */
export async function runB2bCriticGate(params: {
  siloSlug: string;
  topic: string;
  makerProvider: string;
  makerModel: string;
  contentType: "SILO_GUIDE" | "COUNTRY_HUB" | "META" | "PRODUCT_DATASHEET";
  draftText: string;
}): Promise<B2bCriticVerdict> {
  const criticCandidates = [
    { alias: "claude-sonnet-5", provider: "anthropic" },
    { alias: "gemini-3.5-flash-lite", provider: "google" },
    { alias: "groq-qwen3.8-27b", provider: "groq" },
    { alias: "document-generator", provider: "nvidia" },
    { alias: "cf-gpt-oss-120b", provider: "cloudflare" },
  ];

  const isMeta = params.contentType === "META";
  const minApproveScore = isMeta ? 7.2 : 7.8;

  const rubric = isMeta
    ? `Audit Criteria (B2B SERP Title & Meta Description):
1. metaTitle 32–62 chars, metaDescription 115–160 chars? (Outside range => score <= 5, approved: false)
2. Targets genuine B2B importer/distributor intent (FOB/CIF, 40ft container, CE/ISO, OEM, HS Code, Turkey export) rather than B2C retail fluff?
3. Zero confidential supplier leaks, zero hallucinated UL/FDA-Approved claims?
4. Compelling, specific engineering value proposition?`
    : `Audit Criteria (2026 Google Helpful Content, B2B E-E-A-T & GEO Citation Readiness):
1. Silo Isolation: Stays 100% inside the "${params.siloSlug}" vertical without cross-contaminating unrelated products? (Violation => score <= 4, approved: false)
2. GEO Executive Answer: Opens with a direct 50–65 word technical TL;DR answering capacity, PTO/power, HS Code, FOB/CIF terms, and 40' HC container loading?
3. Engineering Depth & Information Gain: Minimum 950+ words (for guides/hubs), concrete metallurgy/component facts (ST-52, Boron steel, AISI 304, planetary gearboxes, PVoC/EUR.1), and at least one structured HTML comparison table? Shallow 2-sentence paragraphs => score <= 5.5, approved: false!
4. Zero hallucinated statistics, zero fake certifications, zero confidential factory leaks?`;

  const criticCall = await runAzulAI({
    playbookKey: "critic_evaluator",
    siloSlug: params.siloSlug,
    explicitModels: criticCandidates,
    excludeProviders: [params.makerProvider],
    expectJson: true,
    enforceCompliance: false,
    temperature: 0.2,
    maxTokens: 2000,
    userPrompt: `Audit the following ${params.contentType} draft for Azul Global Trade (https://www.azulglobaltrade.com) out of 10.
${rubric}

Silo: ${params.siloSlug}
Topic: ${params.topic}
Draft:
${params.draftText.slice(0, 10000)}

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
      feedback: `Critic model unreachable (${criticCall.error}); Fail-Closed safety held draft in IN_REVIEW.`,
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
      criticModel: `${criticCall.modelUsed} (unparseable)`,
      feedback: "Critic returned invalid JSON; Fail-Closed held draft.",
      mustFixNotes: [],
    };
  }

  const score = Math.min(10, Math.max(1, rawScore));
  const approved = parsed.approved === true && score >= minApproveScore;
  const feedback = parsed.feedback || "Audit complete.";
  const mustFixNotes = Array.isArray(parsed.mustFixNotes) ? parsed.mustFixNotes : [];

  if (isDatabaseConfigured()) {
    await prisma.seoCouncilSession
      .create({
        data: {
          sessionType: "DAILY_CRITIC",
          siloSlug: params.siloSlug,
          topic: `${params.contentType}: ${params.topic}`.slice(0, 240),
          proposerModel: params.makerModel,
          criticModel: criticCall.modelUsed,
          judgeModel: criticCall.modelUsed,
          proposerThesis: params.draftText.slice(0, 2500),
          criticCounter: `${feedback}${mustFixNotes.length ? `\nMust Fix: ${mustFixNotes.join("; ")}` : ""}`,
          finalVerdict: `Score: ${score}/10 — ${approved ? "APPROVED FOR LIVE SSR" : "REVISION REQUIRED"}`,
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

/**
 * 3-MODEL STRATEGIC EXPORT COUNCIL DEBATE (Proposer vs. Skeptic Critic vs. Chief Judge)
 * Allocates SEO priority across Silos (keeping Agricultural Machinery as primary locomotive)
 * and proposes high-ROI Country × Silo corridors.
 */
export async function runExportCouncilDebate(params: {
  focusSiloSlug?: string;
  marketContext?: string;
}): Promise<{
  ok: boolean;
  proposerModel: string;
  criticModel: string;
  judgeModel: string;
  verdictSummary: string;
  recommendedCorridors: Array<{ siloSlug: string; countryName: string; countrySlug: string; angle: string }>;
}> {
  const siloSlug = params.focusSiloSlug || "agricultural-machinery";

  const proposer = await runAzulAI({
    playbookKey: "silo_engineering_guide",
    roleOverride: "document-generator",
    siloSlug,
    temperature: 0.45,
    maxTokens: 1800,
    userPrompt: `Propose 3 high-ROI B2B export SEO growth moves for Azul Global Trade focusing primarily on the "${siloSlug}" division (70% locomotive priority) and secondary divisions. Identify underserved importing countries (e.g., East/West Africa, Maghreb, CIS, LATAM) and container-consolidation keyword angles.\nContext: ${params.marketContext || "Global Turkish machinery export expansion"}`,
  });

  if (!proposer.ok) {
    return {
      ok: false,
      proposerModel: "offline",
      criticModel: "offline",
      judgeModel: "offline",
      verdictSummary: proposer.error || "LiteLLM not configured.",
      recommendedCorridors: [],
    };
  }

  const critic = await runAzulAI({
    playbookKey: "critic_evaluator",
    siloSlug,
    excludeProviders: [proposer.provider],
    temperature: 0.3,
    maxTokens: 1500,
    userPrompt: `Challenge the following B2B Export SEO proposal. Point out any low-margin B2C keyword traps, customs/shipping blind spots, or silo cannibalization risks:\n\n${proposer.text}`,
  });

  const judge = await runAzulAI({
    playbookKey: "critic_evaluator",
    roleOverride: "reasoning-model",
    siloSlug,
    expectJson: true,
    temperature: 0.2,
    maxTokens: 2000,
    userPrompt: `Synthesize the Proposer thesis and Critic counter-arguments into an actionable B2B Export SEO Council Verdict JSON:

PROPOSER (${proposer.modelUsed}):
${proposer.text}

CRITIC (${critic.modelUsed}):
${critic.text}

Return ONLY valid JSON:
{
  "verdictSummary": "Executive strategic decision",
  "memoryToSave": "One durable B2B SEO rule learned",
  "recommendedCorridors": [
    { "siloSlug": "agricultural-machinery", "countryName": "Nigeria", "countrySlug": "nigeria", "angle": "SONCAP & CIF Tin Can Island 40ft HC Tillage/TMR Consolidation" }
  ]
}`,
  });

  const parsed = extractJsonFromAiText<{
    verdictSummary?: string;
    memoryToSave?: string;
    recommendedCorridors?: Array<{
      siloSlug: string;
      countryName: string;
      countrySlug: string;
      angle: string;
    }>;
  }>(judge.text);

  const verdictSummary = parsed?.verdictSummary || judge.text || "Council completed.";
  const recommendedCorridors = Array.isArray(parsed?.recommendedCorridors)
    ? parsed!.recommendedCorridors!
    : [];

  if (isDatabaseConfigured()) {
    await prisma.seoCouncilSession
      .create({
        data: {
          sessionType: "WEEKLY_DEBATE",
          siloSlug,
          topic: `Multi-Silo Export Expansion (${siloSlug})`,
          proposerModel: proposer.modelUsed,
          criticModel: critic.modelUsed || "fallback",
          judgeModel: judge.modelUsed || proposer.modelUsed,
          proposerThesis: proposer.text.slice(0, 4000),
          criticCounter: (critic.text || "No counter").slice(0, 4000),
          finalVerdict: verdictSummary,
          approved: true,
          strategicOverridesJson: recommendedCorridors as unknown as object,
          memoryLearned: parsed?.memoryToSave || null,
        },
      })
      .catch(() => {});
  }

  return {
    ok: true,
    proposerModel: proposer.modelUsed,
    criticModel: critic.modelUsed || "none",
    judgeModel: judge.modelUsed || proposer.modelUsed,
    verdictSummary,
    recommendedCorridors,
  };
}
