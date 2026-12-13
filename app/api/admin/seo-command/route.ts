import { NextResponse, type NextRequest } from "next/server";
import { requireAdminApiAuth } from "@/lib/auth";
import { prisma, isDatabaseConfigured } from "@/lib/db";
import {
  getConfidentialManufacturerNames,
  getCountryTradeHubs,
  getProducts,
  getSilos,
} from "@/lib/database";
import { getB2bSeoConfig, saveB2bSeoConfig } from "@/lib/seo/seo-data-providers";
import {
  generateAndPublishSiloGuide,
  runB2bAutopilotShift,
  runDeepB2bSiteAudit,
} from "@/lib/seo/seo-autopilot-engine";
import { runExportCouncilDebate } from "@/lib/ai/seo-council";
import { ensureAzulPgVectorSchema, listAzulRules } from "@/lib/ai/azul-pgvector";
import { getLiteLlmRuntimeConfig } from "@/lib/ai/litellm-client";

export async function GET(request: NextRequest) {
  const auth = await requireAdminApiAuth(request);
  if (!auth.ok) return auth.response;

  const [config, litellm, pgvector, silos, products, hubs, rules, confidentialNames, audit] =
    await Promise.all([
      getB2bSeoConfig(),
      getLiteLlmRuntimeConfig(),
      ensureAzulPgVectorSchema(),
      getSilos("en"),
      getProducts({ include_seo: true, includeInternalSecrets: true }),
      getCountryTradeHubs(),
      listAzulRules(),
      getConfidentialManufacturerNames(),
      runDeepB2bSiteAudit(),
    ]);

  let recentCouncilSessions: unknown[] = [];
  let recentActions: unknown[] = [];
  let keywordTargets: unknown[] = [];

  if (isDatabaseConfigured()) {
    [recentCouncilSessions, recentActions, keywordTargets] = await Promise.all([
      prisma.seoCouncilSession.findMany({ orderBy: { createdAt: "desc" }, take: 8 }).catch(() => []),
      prisma.seoAutonomousAction.findMany({ orderBy: { createdAt: "desc" }, take: 12 }).catch(() => []),
      prisma.seoKeywordTarget.findMany({ orderBy: { opportunityScore: "desc" }, take: 15 }).catch(() => []),
    ]);
  }

  return NextResponse.json({
    config: {
      ...config,
      litellmApiKey: config.litellmApiKey ? "••••••••" + config.litellmApiKey.slice(-4) : "",
      dataForSeoPassword: config.dataForSeoPassword ? "••••••••" : "",
      gscServiceAccountJson: config.gscServiceAccountJson ? "[CONFIGURED]" : "",
    },
    health: {
      databaseConnected: isDatabaseConfigured(),
      litellmConfigured: litellm.configured,
      litellmBaseUrl: litellm.baseUrl,
      pgvectorMode: pgvector.mode,
      pgvectorOk: pgvector.ok,
    },
    silos,
    audit,
    confidentialShieldCount: confidentialNames.length,
    productsSummary: products.map((p) => ({
      id: p.id,
      name: p.name,
      slug: p.slug,
      silo_slug: p.silo_slug,
      hs_code: p.hs_code,
      container_capacity: p.container_capacity,
      hide_manufacturer: p.hide_manufacturer,
      internal_manufacturer_name: p.internal_manufacturer_name,
      public_brand_name: p.public_brand_name,
      seo_score: p.seo_score,
    })),
    countryHubs: hubs,
    rules,
    recentCouncilSessions,
    recentActions,
    keywordTargets,
  });
}

export async function POST(request: NextRequest) {
  const auth = await requireAdminApiAuth(request);
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();
    const { action } = body;

    if (action === "save_config") {
      const payload = { ...body.config };
      // Avoid overwriting masked secrets
      if (String(payload.litellmApiKey || "").startsWith("••••")) delete payload.litellmApiKey;
      if (String(payload.dataForSeoPassword || "").startsWith("••••")) delete payload.dataForSeoPassword;
      if (payload.gscServiceAccountJson === "[CONFIGURED]") delete payload.gscServiceAccountJson;

      const saved = await saveB2bSeoConfig(payload);
      return NextResponse.json({ ok: true, saved });
    }

    if (action === "run_audit") {
      const audit = await runDeepB2bSiteAudit();
      return NextResponse.json({ ok: true, audit });
    }

    if (action === "generate_guide") {
      const res = await generateAndPublishSiloGuide({
        siloSlug: body.siloSlug,
        topic: body.topic,
      });
      return NextResponse.json(res);
    }

    if (action === "run_council_debate") {
      const res = await runExportCouncilDebate({
        focusSiloSlug: body.siloSlug || "agricultural-machinery",
        marketContext: body.marketContext,
      });
      return NextResponse.json(res);
    }

    if (action === "run_daily_shift") {
      const res = await runB2bAutopilotShift("seo_daily");
      return NextResponse.json(res);
    }

    return NextResponse.json({ error: "Unknown command action" }, { status: 400 });
  } catch (error: unknown) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Command execution failed" },
      { status: 500 }
    );
  }
}
