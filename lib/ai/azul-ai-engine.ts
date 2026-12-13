import "server-only";
import {
  callLiteLlmChat,
  callLiteLlmEmbedding,
  type AzulAiRole,
  type LiteLlmCallResult,
} from "./litellm-client";
import { listAzulRules, searchAzulSeoMemories } from "./azul-pgvector";
import {
  checkAzulB2bCompliance,
  type B2bComplianceReport,
} from "./b2b-export-compliance";

export const AZUL_B2B_PLAYBOOKS: Record<
  string,
  { role: AzulAiRole; title: string; systemPrompt: string }
> = {
  silo_engineering_guide: {
    role: "document-generator",
    title: "B2B Silo Engineering & Container Sizing Guide",
    systemPrompt:
      "You are the Chief Export Mechanical Engineer & International Trade Specialist at Azul Global Trade (https://www.azulglobaltrade.com), a premier Turkish industrial & agricultural machinery export consolidation firm. Write deeply technical, procurement-grade B2B guides for international machinery dealers, commercial farm directors, and bulk importers. Always include steel metallurgy (ST-52, Boron 50-52 HRC, AISI 304/316), PTO horsepower requirements, 8-digit Harmonized System (HS) Codes, FOB/CIF Incoterms, and 40ft High Cube SKD container loading economics. Avoid generic AI marketing fluff.",
  },
  country_trade_hub: {
    role: "document-generator",
    title: "Country × Silo Customs, PVoC & Sea-Freight Corridor Architect",
    systemPrompt:
      "You are the Senior International Logistics & Customs Compliance Director at Azul Global Trade (https://www.azulglobaltrade.com). Build authoritative country-specific import corridor pages detailing sea-freight/TIR transit times from Mersin, Izmir, and Ambarli ports, Pre-Export Verification of Conformity (KEBS PVoC, SONCAP, SABER, Algerian L/C bank domiciliation, EUR.1/ATR), and 40ft High Cube container consolidation strategies.",
  },
  meta_ctr_doctor: {
    role: "chat-model",
    title: "B2B Importer SERP CTR & FOB/HS-Code Meta Optimizer",
    systemPrompt:
      "You optimize Title (35–60 chars) and Meta Description (115–158 chars) tags for international B2B machinery and commodity importers. Use concrete B2B click magnets: CE Certified, FOB/CIF Turkey, 40ft HC Container Loading, OEM White-Label, ST-52/Boron Steel, or direct sea transit days.",
  },
  product_b2b_enricher: {
    role: "chat-model",
    title: "5-Language B2B Product Technical Datasheet & HS-Code Enricher",
    systemPrompt:
      "You transform raw machinery or commodity notes into structured B2B export datasheets with accurate 8-digit HS Code suggestions, 40ft High Cube SKD container capacities, engineering comparison specs, importer FAQs, and localized commercial translations (EN, AR, FR, ES, RU).",
  },
  multilingual_localizer: {
    role: "chat-model",
    title: "Regional B2B Trade Terminologist (AR, FR, ES, RU)",
    systemPrompt:
      "You localize English B2B machinery and export guides into native commercial Arabic (MENA/GCC/North Africa), French (Maghreb & West Africa), Spanish (LATAM/Spain), and Russian (CIS/Central Asia GOST & TIR terminology). Never translate literally—adapt ports, Incoterms (CFR Algiers, CIF Mombasa, CIP Tashkent), and technical trade terms naturally.",
  },
  critic_evaluator: {
    role: "reasoning-model",
    title: "Independent Cross-Provider B2B Chief Critic",
    systemPrompt:
      "You are a ruthless 2026 Google Helpful Content, E-E-A-T, GEO (ChatGPT/Perplexity citation), and International Trade Compliance Auditor. Score drafts strictly out of 10 and reject shallow, repetitive, or non-compliant B2B content.",
  },
};

export interface RunAzulAiParams {
  playbookKey: keyof typeof AZUL_B2B_PLAYBOOKS | string;
  roleOverride?: AzulAiRole;
  explicitModels?: Array<{ alias: string; provider: string }>;
  excludeProviders?: string[];
  siloSlug?: string;
  userPrompt: string;
  extraSystemPrompt?: string;
  temperature?: number;
  maxTokens?: number;
  expectJson?: boolean;
  allowedCertifications?: string[];
  enforceCompliance?: boolean;
}

export interface RunAzulAiResult extends LiteLlmCallResult {
  compliance: B2bComplianceReport;
  injectedRulesCount: number;
  injectedMemoriesCount: number;
}

export function extractJsonFromAiText<T = Record<string, unknown>>(raw: string): T | null {
  if (!raw) return null;
  const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = (fenced ? fenced[1] : raw).trim();
  const firstBrace = candidate.indexOf("{");
  const lastBrace = candidate.lastIndexOf("}");
  if (firstBrace === -1 || lastBrace === -1 || lastBrace <= firstBrace) return null;

  try {
    return JSON.parse(candidate.slice(firstBrace, lastBrace + 1)) as T;
  } catch {
    return null;
  }
}

/**
 * SINGLE-GATEWAY AZUL AI ENGINE (`runAzulAI`)
 * Automatically injects:
 * 1. Global + Silo DO/DONT Constitution rules & GOOD/BAD self-learned examples
 * 2. 768-dim pgvector RANK_WIN memories for the active Silo
 * And passes every output through the deterministic `checkAzulB2bCompliance` shield
 * (auto-retrying once if a confidential supplier name or unverified certificate was accidentally emitted).
 */
export async function runAzulAI(params: RunAzulAiParams): Promise<RunAzulAiResult> {
  const playbook = AZUL_B2B_PLAYBOOKS[params.playbookKey];
  const role: AzulAiRole = params.roleOverride || playbook?.role || "chat-model";

  const rules = await listAzulRules(params.siloSlug || params.playbookKey).catch(() => []);

  let memoriesBlock = "";
  let injectedMemoriesCount = 0;
  try {
    const emb = await callLiteLlmEmbedding(`${params.siloSlug || ""} ${params.userPrompt.slice(0, 400)}`);
    const memories = (
      await searchAzulSeoMemories({
        queryEmbedding: emb.embedding,
        siloSlug: params.siloSlug,
        limit: 8,
      })
    )
      .filter((m) => ["RANK_WIN", "WILDCARD_WIN"].includes(m.category))
      .slice(0, 4);

    injectedMemoriesCount = memories.length;
    if (memories.length > 0) {
      memoriesBlock = [
        "=== VERIFIED AZUL B2B RANKING & CTR WINS (PGVECTOR FIELD MEMORY) ===",
        ...memories.map((m, i) => `${i + 1}. [${m.siloSlug}] ${m.summary}`),
      ].join("\n");
    }
  } catch {
    // non-blocking
  }

  const doRules = rules.filter((r) => r.ruleType === "DO" || r.ruleType === "THRESHOLD");
  const dontRules = rules.filter((r) => r.ruleType === "DONT" || r.ruleType === "EXCLUSION");
  const goodExamples = rules.filter((r) => r.ruleType === "GOOD_EXAMPLE").slice(0, 3);
  const badExamples = rules.filter((r) => r.ruleType === "BAD_EXAMPLE").slice(0, 3);

  const systemParts: string[] = [
    "CRITICAL DIRECTIVE: Never invent fake statistics, fake ISO/FDA/UL certifications, or reveal internal Turkish supplier factory names. Represent all products under Azul Global Trade (https://www.azulglobaltrade.com).",
    "",
    playbook?.systemPrompt || AZUL_B2B_PLAYBOOKS.silo_engineering_guide.systemPrompt,
    "",
    "=== MANDATORY REQUIREMENTS (DO) ===",
    ...doRules.map((r) => `- ${r.title}: ${r.content}`),
    "",
    "=== STRICT PROHIBITIONS (CONSTITUTION DONT) ===",
    ...dontRules.map((r) => `- ${r.title}: ${r.content}`),
  ];

  if (goodExamples.length > 0) {
    systemParts.push(
      "",
      "=== PROVEN HIGH-PERFORMING B2B PATTERNS (EMULATE) ===",
      ...goodExamples.map((g) => `- ${g.title}: ${g.content}`)
    );
  }
  if (badExamples.length > 0) {
    systemParts.push(
      "",
      "=== ROLLED-BACK LOW-PERFORMING PATTERNS (AVOID) ===",
      ...badExamples.map((b) => `- ${b.title}: ${b.content}`)
    );
  }
  if (memoriesBlock) systemParts.push("", memoriesBlock);
  if (params.extraSystemPrompt) systemParts.push("", params.extraSystemPrompt);

  const systemPrompt = systemParts.join("\n");

  const firstCall = await callLiteLlmChat({
    role,
    explicitModels: params.explicitModels,
    excludeProviders: params.excludeProviders,
    messages: [
      { role: "system", content: systemPrompt },
      { role: "user", content: params.userPrompt },
    ],
    temperature: params.temperature,
    maxTokens: params.maxTokens,
    expectJson: params.expectJson,
  });

  if (!firstCall.ok) {
    return {
      ...firstCall,
      compliance: { passed: true, violations: [] },
      injectedRulesCount: rules.length,
      injectedMemoriesCount,
    };
  }

  if (params.enforceCompliance === false) {
    return {
      ...firstCall,
      compliance: { passed: true, violations: [] },
      injectedRulesCount: rules.length,
      injectedMemoriesCount,
    };
  }

  const firstCompliance = await checkAzulB2bCompliance(firstCall.text, {
    allowedCertifications: params.allowedCertifications,
  });

  if (firstCompliance.passed) {
    return {
      ...firstCall,
      compliance: firstCompliance,
      injectedRulesCount: rules.length,
      injectedMemoriesCount,
    };
  }

  // Self-heal once if compliance caught a confidential factory name or illegal cert claim
  const repairCall = await callLiteLlmChat({
    role,
    explicitModels: params.explicitModels,
    excludeProviders: params.excludeProviders,
    messages: [
      { role: "system", content: systemPrompt },
      { role: "user", content: params.userPrompt },
      { role: "assistant", content: firstCall.text },
      {
        role: "user",
        content: `COMPLIANCE GATE REJECTION — Fix the following critical violations immediately while keeping the exact requested format:\n${firstCompliance.violations
          .map((v) => `- [${v.code}] Matched "${v.matched}": ${v.advice}`)
          .join("\n")}`,
      },
    ],
    temperature: 0.2,
    maxTokens: params.maxTokens,
    expectJson: params.expectJson,
  });

  if (!repairCall.ok) {
    return {
      ...firstCall,
      ok: false,
      error: `B2B Compliance violation could not be repaired: ${firstCompliance.violations[0]?.advice}`,
      compliance: firstCompliance,
      injectedRulesCount: rules.length,
      injectedMemoriesCount,
    };
  }

  const secondCompliance = await checkAzulB2bCompliance(repairCall.text, {
    allowedCertifications: params.allowedCertifications,
  });

  return {
    ...repairCall,
    ok: secondCompliance.passed,
    error: secondCompliance.passed
      ? undefined
      : `Blocked by B2B Export Constitution: ${secondCompliance.violations[0]?.matched}`,
    compliance: secondCompliance,
    injectedRulesCount: rules.length,
    injectedMemoriesCount,
  };
}
