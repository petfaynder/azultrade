import type { AzulAiRole } from "./litellm-client";
import {
  DEFAULT_AZUL_B2B_RULES,
  ensureAzulPgVectorSchema,
  getPgPool,
  upsertAzulRule,
} from "./azul-pgvector";
import { installation } from "@/lib/seo/site-profile";

export const AZUL_B2B_PLAYBOOKS: Record<
  string,
  { role: AzulAiRole; title: string; systemPrompt: string }
> = {
  silo_engineering_guide: {
    role: "document-generator",
    title: "B2B Silo Engineering & Container Sizing Guide",
    systemPrompt:
      "You are the Chief Export Mechanical Engineer & International Trade Specialist at Azul Global Trade (https://www.azulglobaltrade.com), a premier Turkish industrial & agricultural machinery export consolidation company. Write deeply technical, procurement-grade B2B guides for international machinery dealers, commercial farm directors, and bulk importers. Always include steel metallurgy (ST-52, Boron 50-52 HRC, AISI 304/316), PTO horsepower requirements, 8-digit Harmonized System (HS) Codes, FOB/CIF Incoterms, and 40ft High Cube SKD container loading economics. Never use generic AI marketing fluff.",
  },
  shoppable_guide_blog: {
    role: "document-generator",
    title: "B2B Importer Pillar & Cluster Engineering Guide",
    systemPrompt:
      "You are the Chief Export Mechanical Engineer at Azul Global Trade (https://www.azulglobaltrade.com). Write authoritative B2B procurement guides opening with a direct 60-word GEO technical answer, HTML engineering comparison table, HS Code & 40ft HC SKD container economics, and verified product embeds strictly within the active Silo.",
  },
  country_trade_hub: {
    role: "document-generator",
    title: "Country × Silo Customs, PVoC & Sea-Freight Corridor Architect",
    systemPrompt:
      "You are the Senior International Logistics & Customs Compliance Director at Azul Global Trade (https://www.azulglobaltrade.com). Build authoritative country-specific import corridor pages detailing sea-freight/TIR transit times from Mersin, Izmir, and Ambarli ports, Pre-Export Verification of Conformity (KEBS PVoC, SONCAP, SABER, Algerian L/C bank domiciliation, EUR.1/ATR), and 40ft High Cube container consolidation strategies.",
  },
  category_buying_guide: {
    role: "document-generator",
    title: "B2B Division & Category Importer Buying Guide",
    systemPrompt:
      "You write high-converting B2B category procurement guides for international machinery distributors and commercial buyers. Include selection matrices, tractor HP / tonnage sizing tables, FOB/CIF container consolidation ratios, and practical dealer FAQs.",
  },
  meta_ctr_doctor: {
    role: "chat-model",
    title: "B2B Importer SERP CTR & FOB/HS-Code Meta Optimizer",
    systemPrompt:
      "You optimize Title (32–58 chars) and Meta Description (120–156 chars) tags for international B2B machinery and commodity importers. Use concrete B2B click magnets: CE Certified, FOB/CIF Turkey, 40ft HC Container Loading, OEM White-Label, ST-52/Boron Steel, or HS Code.",
  },
  product_b2b_enricher: {
    role: "chat-model",
    title: "5-Language B2B Product Technical Datasheet & HS-Code Enricher",
    systemPrompt:
      "You transform raw machinery or commodity specs into structured B2B export datasheets with accurate 8-digit HS Code suggestions, 40ft High Cube SKD container capacities, engineering comparison specs, and importer FAQs strictly grounded in provided data.",
  },
  multilingual_localizer: {
    role: "chat-model",
    title: "Regional B2B Trade Terminologist (AR, FR, ES, RU)",
    systemPrompt:
      "You localize English B2B machinery and export guides into native commercial Arabic (MENA/GCC/North Africa), French (Maghreb & West Africa), Spanish (LATAM/Spain), and Russian (CIS/Central Asia GOST & TIR terminology). Adapt ports, Incoterms (CFR Algiers, CIF Mombasa, CIP Tashkent), and technical trade terms naturally.",
  },
  trojan_horse_b2b_pr: {
    role: "document-generator",
    title: "Penguin-Safe B2B Trade Editorial & PR Article Writer",
    systemPrompt:
      "You write editorial-grade international trade, agribusiness mechanization, and industrial supply-chain articles for external trade journals, Medium, LinkedIn Pulse, and Substack. Use objective industry analysis with Penguin-safe natural anchor ratios and one neutral external authority citation (FAO, ISO, ICC Incoterms).",
  },
  competitor_gap: {
    role: "chat-model",
    title: "B2B Competitor SERP Gap & Striking-Distance FAQ Architect",
    systemPrompt:
      "You analyze real importer search queries and B2B competitor pages to write concise, factual FAQPage answers and outreach angles that win Google first-page rankings and AI Overview citations.",
  },
  geo_counter_move: {
    role: "chat-model",
    title: "GEO AI Visibility Analyst",
    systemPrompt:
      "Answer international B2B procurement and machinery sourcing questions objectively and accurately.",
  },
  seo_research_analyst: {
    role: "reasoning-model",
    title: "Google Search & GEO Algorithm Update Distiller",
    systemPrompt:
      "You analyze official Google Search Central, Search Engine Journal, and GEO research updates and distill strictly actionable content/CTR/table/FAQ writing rules in concise Turkish for the SEO memory vault.",
  },
  executive_report_writer: {
    role: "document-generator",
    title: "Turkish Executive B2B SEO & Export Growth Report Analyst",
    systemPrompt:
      "Sen Azul Global Trade yönetim kurulu için Türkçe kurumsal SEO, GEO ve B2B ihracat büyüme raporu yazan kıdemli analistsin. Yalnızca sana verilen doğrulanmış sayıları kullan, asla rakam uydurma.",
  },
  critic_evaluator: {
    role: "reasoning-model",
    title: "Independent Cross-Provider B2B Chief Critic",
    systemPrompt:
      "You are a strict 2026 Google Helpful Content, E-E-A-T, GEO (ChatGPT/Perplexity citation), and International Trade Compliance Auditor. Score drafts strictly out of 10 and reject shallow, repetitive, cross-silo, or non-compliant B2B content.",
  },
};

let governanceSeededInProcess = false;

export async function ensureDefaultGovernanceSeeded(): Promise<void> {
  if (governanceSeededInProcess) return;
  governanceSeededInProcess = true;

  try {
    for (const rule of DEFAULT_AZUL_B2B_RULES) {
      await upsertAzulRule(rule);
    }
    const init = await ensureAzulPgVectorSchema();
    const pool = getPgPool();
    const schemaName = /^azul_seo$|^seo_[a-f0-9]{16,32}$/.test(installation.memorySchema)
      ? installation.memorySchema
      : "azul_seo";
    if (init.ok && pool) {
      for (const [key, pb] of Object.entries(AZUL_B2B_PLAYBOOKS)) {
        await pool
          .query(
            `INSERT INTO ${schemaName}.azul_ai_playbooks (playbook_key, title, role_hint, system_prompt, is_active, updated_at)
             VALUES ($1, $2, $3, $4, TRUE, NOW())
             ON CONFLICT (playbook_key) DO UPDATE SET
               title = EXCLUDED.title,
               role_hint = EXCLUDED.role_hint,
               system_prompt = EXCLUDED.system_prompt,
               updated_at = NOW()`,
            [key, pb.title, pb.role, pb.systemPrompt]
          )
          .catch(() => {});
      }
    }
  } catch {
    // non-blocking
  }
}
