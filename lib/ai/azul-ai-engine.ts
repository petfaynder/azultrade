import { siteInstructions } from "@/lib/seo/site-profile";
import {
  callLiteLlmChat,
  callLiteLlmEmbedding,
  type AzulAiRole,
  type LiteLlmCallResult,
} from "./litellm-client";
import { listAzulRules, searchAzulSeoMemories } from "./azul-pgvector";
import { AZUL_B2B_PLAYBOOKS, ensureDefaultGovernanceSeeded } from "./azul-governance";
import {
  checkAzulB2bCompliance,
  type B2bComplianceReport,
} from "./b2b-export-compliance";

export { AZUL_B2B_PLAYBOOKS };

export interface RunAzulAiParams {
  playbookKey: keyof typeof AZUL_B2B_PLAYBOOKS | string;
  roleOverride?: AzulAiRole;
  explicitModels?: Array<{ alias: string; provider: string }>;
  excludeProviders?: string[];
  siloSlug?: string;
  clusterName?: string;
  userPrompt: string;
  extraSystemPrompt?: string;
  temperature?: number;
  maxTokens?: number;
  expectJson?: boolean;
  independentProbe?: boolean;
  allowedCertifications?: string[];
  enforceCompliance?: boolean;
  checkClientSecrets?: boolean;
}

export interface RunAzulAiResult extends LiteLlmCallResult {
  compliance: B2bComplianceReport;
  injectedRulesCount: number;
  injectedMemoriesCount: number;
}

export function extractJsonFromAiText<T = Record<string, unknown>>(raw: string): T | null {
  if (!raw) return null;
  const cleaned = raw
    .trim()
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/```\s*$/i, "")
    .trim();

  const tryParse = (s: string): T | null => {
    try {
      return JSON.parse(s) as T;
    } catch {
      try {
        const sanitized = s.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, " ");
        return JSON.parse(sanitized) as T;
      } catch {
        return null;
      }
    }
  };

  const direct = tryParse(cleaned);
  if (direct) return direct;

  const startObj = cleaned.indexOf("{");
  const endObj = cleaned.lastIndexOf("}");
  if (startObj >= 0 && endObj > startObj) {
    const sub = tryParse(cleaned.slice(startObj, endObj + 1));
    if (sub) return sub;
  }

  const startArr = cleaned.indexOf("[");
  const endArr = cleaned.lastIndexOf("]");
  if (startArr >= 0 && endArr > startArr) {
    const sub = tryParse(cleaned.slice(startArr, endArr + 1));
    if (sub) return sub;
  }

  return null;
}

/**
 * SINGLE-GATEWAY AZUL AI ENGINE (`runAzulAI`)
 * 1. Injects 3-tier B2B Export Constitution DO/DONT rules + GOOD/BAD calibration examples
 * 2. Injects 768-dim pgvector RANK_WIN / WILDCARD_WIN / GOOGLE_SEO_UPDATE memories
 * 3. Enforces hard Fail-Closed Layer-A Compliance (Supplier Confidentiality Shield + Fake Cert Guard + Cross-Domain Guard)
 */
export async function runAzulAI(params: RunAzulAiParams): Promise<RunAzulAiResult> {
  if (!params.independentProbe) {
    await ensureDefaultGovernanceSeeded();
  }

  const playbook = AZUL_B2B_PLAYBOOKS[params.playbookKey];
  const role: AzulAiRole = params.roleOverride || playbook?.role || "chat-model";
  const activeSilo = params.siloSlug || params.clusterName;

  const rules = params.independentProbe
    ? []
    : await listAzulRules(activeSilo || params.playbookKey).catch(() => []);

  let memoriesBlock = "";
  let injectedMemoriesCount = 0;
  if (!params.independentProbe) {
    try {
      const emb = await callLiteLlmEmbedding(`${activeSilo || ""} ${params.userPrompt.slice(0, 400)}`);
      const memories = (
        await searchAzulSeoMemories({
          queryEmbedding: emb.embedding,
          siloSlug: activeSilo,
          limit: 10,
        })
      )
        .filter((m) => ["RANK_WIN", "WILDCARD_WIN", "GOOGLE_SEO_UPDATE"].includes(m.category))
        .slice(0, 5);

      injectedMemoriesCount = memories.length;
      if (memories.length > 0) {
        memoriesBlock = [
          "=== VERIFIED AZUL B2B SEO & GEO FIELD MEMORY (PGVECTOR) ===",
          ...memories.map((m, i) => `${i + 1}. [${m.category} / ${m.siloSlug}] ${m.summary}`),
        ].join("\n");
      }
    } catch {
      // non-blocking
    }
  }

  const doRules = rules.filter((r) => r.ruleType === "DO" || r.ruleType === "THRESHOLD");
  const dontRules = rules.filter((r) => r.ruleType === "DONT" || r.ruleType === "EXCLUSION");
  const goodExamples = rules.filter((r) => r.ruleType === "GOOD_EXAMPLE").slice(0, 3);
  const badExamples = rules.filter((r) => r.ruleType === "BAD_EXAMPLE").slice(0, 3);

  const systemParts: string[] = [
    "CRITICAL DIRECTIVE: Never invent fake statistics, fake ISO/FDA/UL certifications, or reveal internal Turkish supplier factory names. Represent all consolidated products under Azul Global Trade (https://www.azulglobaltrade.com).",
    "",
    playbook?.systemPrompt || AZUL_B2B_PLAYBOOKS.silo_engineering_guide.systemPrompt,
    siteInstructions(),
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
      "=== LOW-PERFORMING PATTERNS (AVOID) ===",
      ...badExamples.map((b) => `- ${b.title}: ${b.content}`)
    );
  }
  if (memoriesBlock) systemParts.push("", memoriesBlock);
  if (params.extraSystemPrompt) systemParts.push("", params.extraSystemPrompt);

  const systemPrompt = params.independentProbe
    ? params.extraSystemPrompt || "Answer objectively and concisely."
    : systemParts.join("\n");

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

  const enforce = params.enforceCompliance !== false;
  let finalCall = firstCall;
  let compliance = enforce
    ? await checkAzulB2bCompliance(firstCall.text, {
        allowedCertifications: params.allowedCertifications,
        checkClientSecrets: params.checkClientSecrets,
      })
    : { passed: true, violations: [] };

  for (let attempt = 0; enforce && !compliance.passed && attempt < 2; attempt++) {
    const violationNotes = compliance.violations
      .map((v) => `- [${v.code}] "${v.matched}" -> ${v.advice}`)
      .join("\n");
    const retry = await callLiteLlmChat({
      role,
      explicitModels: params.explicitModels,
      excludeProviders: params.excludeProviders,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: params.userPrompt },
        { role: "assistant", content: finalCall.text },
        {
          role: "user",
          content: `COMPLIANCE GATE REJECTION — Remove or fix every violation below immediately while keeping the exact requested output format:\n${violationNotes}`,
        },
      ],
      temperature: 0.2,
      maxTokens: params.maxTokens,
      expectJson: params.expectJson,
    });
    if (!retry.ok) break;
    finalCall = retry;
    compliance = await checkAzulB2bCompliance(retry.text, {
      allowedCertifications: params.allowedCertifications,
      checkClientSecrets: params.checkClientSecrets,
    });
  }

  // HARD FAIL-CLOSED GATE: Never return ok:true if a manufacturer leak or compliance violation remains
  if (enforce && !compliance.passed) {
    return {
      ...finalCall,
      ok: false,
      text: "",
      error: `B2B Anayasa / Gizlilik Kalkanı engeli: ${compliance.violations
        .slice(0, 3)
        .map((v) => v.matched)
        .join(", ")}`,
      compliance,
      injectedRulesCount: rules.length,
      injectedMemoriesCount,
    };
  }

  return {
    ...finalCall,
    compliance,
    injectedRulesCount: rules.length,
    injectedMemoriesCount,
  };
}
