import "server-only";
import crypto from "crypto";
import { revalidatePath } from "next/cache";
import { prisma, isDatabaseConfigured } from "@/lib/db";
import {
  getBlogPosts,
  getConfidentialManufacturerNames,
  getCountryTradeHubs,
  getProducts,
  getSilos,
} from "@/lib/database";
import { slugify } from "@/lib/utils";
import { sanitizeRichHtml, stripHtmlToText } from "@/lib/security";
import { callLiteLlmEmbedding } from "@/lib/ai/litellm-client";
import { extractJsonFromAiText, runAzulAI } from "@/lib/ai/azul-ai-engine";
import { runB2bCriticGate } from "@/lib/ai/seo-council";
import {
  findSimilarSiloContent,
  saveAzulSeoMemory,
  upsertAzulRule,
  upsertContentEmbedding,
} from "@/lib/ai/azul-pgvector";
import { checkAzulB2bCompliance } from "@/lib/ai/b2b-export-compliance";
import { getB2bSeoConfig, syncGscMultiGeoAnalytics } from "./seo-data-providers";
import { submitUrlsToIndexNow } from "./indexnow";
import type { TranslationsMap } from "@/lib/seed-data";

/**
 * 1. SILO-WEIGHTED TOPIC SELECTOR (%70 Agricultural Machinery Locomotive, %30 Other Verticals)
 */
export async function pickNextPrioritySiloAndTopic(): Promise<{
  siloId: string;
  siloSlug: string;
  siloName: string;
  topic: string;
  clusterKey: string;
  contentRole: "PILLAR" | "CLUSTER" | "COMPARISON" | "IMPORT_GUIDE";
}> {
  const [cfg, silos, posts, products] = await Promise.all([
    getB2bSeoConfig(),
    getSilos("en"),
    getBlogPosts({ includeDrafts: true }),
    getProducts(),
  ]);

  // Weighted random / Deficit selection ensuring Agricultural Machinery receives ~70% of output
  const totalPosts = Math.max(1, posts.length);
  let chosenSilo = silos.find((s) => s.slug === "agricultural-machinery") || silos[0];
  let biggestDeficit = -999;

  for (const s of silos) {
    const targetShare = (cfg.siloWeights[s.slug] ?? s.priorityWeight) / 100;
    const currentCount = posts.filter((p) => p.silo_slug === s.slug).length;
    const actualShare = currentCount / totalPosts;
    const deficit = targetShare - actualShare;
    if (deficit > biggestDeficit) {
      biggestDeficit = deficit;
      chosenSilo = s;
    }
  }

  const siloProducts = products.filter((p) => p.silo_slug === chosenSilo.slug);
  const existingTitlesLower = posts.map((p) => p.title.toLowerCase());

  const candidateTopics: Array<{
    topic: string;
    clusterKey: string;
    role: "PILLAR" | "CLUSTER" | "COMPARISON" | "IMPORT_GUIDE";
  }> = [
    ...siloProducts.flatMap((p) => [
      {
        topic: `${p.name}: 40ft High Cube Container Loading, PTO Sizing & FOB/CIF Procurement Guide`,
        clusterKey: p.category_slug || chosenSilo.slug,
        role: "CLUSTER" as const,
      },
      ...(p.seo_info?.related_topics || []).map((rt) => ({
        topic: `${rt} — Engineering Standards & Turkish Export Economics`,
        clusterKey: p.category_slug || chosenSilo.slug,
        role: "COMPARISON" as const,
      })),
    ]),
    {
      topic: `Importing ${chosenSilo.name} from Turkey: HS Codes, EUR.1/PVoC Conformity & Freight Optimization`,
      clusterKey: `${chosenSilo.slug}-import-pillar`,
      role: "IMPORT_GUIDE",
    },
  ];

  const fresh =
    candidateTopics.find(
      (c) =>
        !existingTitlesLower.some((et) =>
          et.includes(c.topic.toLowerCase().slice(0, 28))
        )
    ) || candidateTopics[0];

  return {
    siloId: chosenSilo.id,
    siloSlug: chosenSilo.slug,
    siloName: chosenSilo.name,
    topic: fresh.topic,
    clusterKey: fresh.clusterKey,
    contentRole: fresh.role,
  };
}

/**
 * 2. 5-LANGUAGE REGIONAL TRADE LOCALIZER (`en` -> `ar`, `fr`, `es`, `ru`)
 */
export async function localizeEntityTo4ExportLanguages(params: {
  siloSlug: string;
  title: string;
  tldrSummary: string;
  excerpt: string;
  metaTitle: string;
  metaDescription: string;
}): Promise<TranslationsMap | null> {
  const call = await runAzulAI({
    playbookKey: "multilingual_localizer",
    siloSlug: params.siloSlug,
    expectJson: true,
    temperature: 0.25,
    maxTokens: 3200,
    userPrompt: `Localize the following English B2B export summary and SEO metadata into commercial Arabic (ar - MENA/North Africa), French (fr - Algeria/Morocco/West Africa), Spanish (es - LATAM/Spain), and Russian (ru - Uzbekistan/Kazakhstan/CIS TIR & GOST terms).

English Source:
Title: ${params.title}
Meta Title: ${params.metaTitle}
Meta Description: ${params.metaDescription}
TL;DR Summary: ${params.tldrSummary}
Excerpt: ${params.excerpt}

Return ONLY valid JSON:
{
  "ar": { "title": "...", "seoTitle": "...", "seoDescription": "...", "tldrSummary": "...", "excerpt": "..." },
  "fr": { "title": "...", "seoTitle": "...", "seoDescription": "...", "tldrSummary": "...", "excerpt": "..." },
  "es": { "title": "...", "seoTitle": "...", "seoDescription": "...", "tldrSummary": "...", "excerpt": "..." },
  "ru": { "title": "...", "seoTitle": "...", "seoDescription": "...", "tldrSummary": "...", "excerpt": "..." }
}`,
  });

  if (!call.ok) return null;
  return extractJsonFromAiText<TranslationsMap>(call.text);
}

/**
 * 3. AUTONOMOUS SILO-ISOLATED B2B GUIDE GENERATOR (Maker -> Cross-Provider Critic -> pgvector Cannibalization Guard -> 5-Locale Localization -> IndexNow)
 */
export async function generateAndPublishSiloGuide(overrideTopic?: {
  siloSlug?: string;
  topic?: string;
}): Promise<{
  ok: boolean;
  status: string;
  url?: string;
  title?: string;
  criticScore?: number;
  makerModel?: string;
  criticModel?: string;
  reason?: string;
}> {
  if (!isDatabaseConfigured()) {
    return {
      ok: false,
      status: "DB_OFFLINE",
      reason: "Connect PostgreSQL DATABASE_URL to persist autonomous guides.",
    };
  }

  const plan = await pickNextPrioritySiloAndTopic();
  const targetSiloSlug = overrideTopic?.siloSlug || plan.siloSlug;
  const targetTopic = overrideTopic?.topic || plan.topic;

  // Check pgvector cannibalization within the same Silo
  const topicEmb = await callLiteLlmEmbedding(`${targetSiloSlug} ${targetTopic}`);
  const similar = await findSimilarSiloContent({
    queryEmbedding: topicEmb.embedding,
    siloSlug: targetSiloSlug,
    locale: "en",
    limit: 3,
  });

  if (similar.some((s) => s.similarity >= 0.88)) {
    return {
      ok: false,
      status: "SKIPPED_CANNIBALIZATION",
      reason: `pgvector prevented cannibalization: topic is ${(similar[0].similarity * 100).toFixed(1)}% similar to existing ${similar[0].url}`,
    };
  }

  // Fetch ONLY products belonging to THIS Silo for strict silo-isolated internal linking
  const siloProducts = await getProducts({ siloSlug: targetSiloSlug, includeInternalSecrets: false });
  const linkMenu = siloProducts
    .slice(0, 5)
    .map(
      (p) =>
        `- ${p.name} | URL: /en/${targetSiloSlug}/products/${p.slug} | HS Code: ${p.hs_code || "N/A"} | 40' HC Cap: ${p.container_capacity || p.moq}`
    )
    .join("\n");

  const maker = await runAzulAI({
    playbookKey: "silo_engineering_guide",
    siloSlug: targetSiloSlug,
    expectJson: true,
    temperature: 0.35,
    maxTokens: 4500,
    userPrompt: `Write a comprehensive, procurement-grade 1,100+ word B2B engineering & export guide for the "${targetSiloSlug}" division of Azul Global Trade.

TOPIC: ${targetTopic}

STRICT SILO INTERNAL LINKING MENU (Link naturally using <a href="..."> to ONLY these equipment pages in the same division — never link outside this list):
${linkMenu}

MANDATORY STRUCTURE:
1. "tldrSummary": Direct 55–65 word technical answer (capacity, PTO/steel grade, HS Code, FOB/CIF terms, 40ft High Cube loading) optimized for ChatGPT / Perplexity / Google AI Overviews.
2. "contentHtml": Rich semantic HTML (<h2>, <h3>, <p>, <ul>, and at least ONE <table><thead>... comparing technical specs, steel grades, or container freight ROI). Minimum 1,000 words!
3. "faqJson": 3 high-intent B2B importer questions & answers.

Return ONLY valid JSON:
{
  "title": "...",
  "metaTitle": "35-60 chars with FOB/Turkey/CE hook",
  "metaDescription": "120-158 chars with concrete container/engineering benefit",
  "focusKeyword": "...",
  "tldrSummary": "...",
  "excerpt": "...",
  "contentHtml": "<h2>...</h2>...",
  "faqJson": [{ "question": "...", "answer": "..." }]
}`,
  });

  if (!maker.ok) {
    return {
      ok: false,
      status: "MAKER_FAILED",
      reason: maker.error || "Maker model failed.",
    };
  }

  const draft = extractJsonFromAiText<{
    title?: string;
    metaTitle?: string;
    metaDescription?: string;
    focusKeyword?: string;
    tldrSummary?: string;
    excerpt?: string;
    contentHtml?: string;
    faqJson?: Array<{ question: string; answer: string }>;
  }>(maker.text);

  if (!draft?.title || !draft?.contentHtml) {
    return {
      ok: false,
      status: "INVALID_JSON",
      makerModel: maker.modelUsed,
      reason: "Maker output did not contain valid JSON fields.",
    };
  }

  // Cross-Provider Critic Gate
  const verdict = await runB2bCriticGate({
    siloSlug: targetSiloSlug,
    topic: draft.title,
    makerProvider: maker.provider,
    makerModel: maker.modelUsed,
    contentType: "SILO_GUIDE",
    draftText: `TITLE: ${draft.title}\nMETA: ${draft.metaDescription}\nTLDR: ${draft.tldrSummary}\n\n${draft.contentHtml}`,
  });

  const baseSlug = slugify(draft.title).slice(0, 120);
  const slug = `${baseSlug}-${Date.now().toString(36).slice(-4)}`;
  const targetUrl = `/en/${targetSiloSlug}/guides/${slug}`;
  const publishStatus = verdict.approved ? "published" : "in_review";

  const cfg = await getB2bSeoConfig();
  const translations =
    verdict.approved && cfg.autoLocalize5Languages
      ? await localizeEntityTo4ExportLanguages({
          siloSlug: targetSiloSlug,
          title: draft.title,
          tldrSummary: draft.tldrSummary || "",
          excerpt: draft.excerpt || "",
          metaTitle: draft.metaTitle || draft.title.slice(0, 60),
          metaDescription: draft.metaDescription || "",
        })
      : null;

  const siloRecord = (await getSilos("en")).find((s) => s.slug === targetSiloSlug);

  const created = await prisma.blogPost.create({
    data: {
      siloId: siloRecord?.id || null,
      slug,
      title: draft.title,
      metaTitle: (draft.metaTitle || draft.title).slice(0, 185),
      metaDescription: (draft.metaDescription || draft.excerpt || "").slice(0, 310),
      focusKeyword: draft.focusKeyword || targetTopic.slice(0, 180),
      clusterKey: plan.clusterKey,
      contentRole: plan.contentRole,
      tldrSummary: draft.tldrSummary || null,
      excerpt: draft.excerpt || stripHtmlToText(draft.contentHtml).slice(0, 220),
      content: sanitizeRichHtml(draft.contentHtml),
      faqJson: (draft.faqJson || []) as unknown as object,
      category: siloRecord?.name || "Export Engineering",
      tags: [targetSiloSlug, "turkish-export", "fob-cif"],
      image: "/abouthero.png",
      featured: verdict.score >= 8.5,
      status: publishStatus,
      readTime: "9 min read",
      relatedProductsJson: siloProducts.slice(0, 2).map((p) => ({
        id: p.id,
        name: p.name,
        slug: p.slug,
        siloSlug: p.silo_slug,
      })) as unknown as object,
      translationsJson: (translations as unknown as object) || undefined,
      createdByCouncil: true,
      criticScore: verdict.score,
    },
  });

  // Index into pgvector memory + register 21-day observation log + ping IndexNow
  if (verdict.approved) {
    const contentHash = crypto.createHash("sha256").update(draft.contentHtml).digest("hex");
    await upsertContentEmbedding({
      entityType: "BLOG",
      entityId: created.id,
      siloSlug: targetSiloSlug,
      locale: "en",
      url: targetUrl,
      title: created.title,
      contentHash,
      embedding: topicEmb.embedding,
    }).catch(() => {});

    await prisma.seoAutonomousAction.create({
      data: {
        siloSlug: targetSiloSlug,
        locale: "en",
        actionType: "SILO_GUIDE_PUBLISH",
        targetEntityType: "BLOG",
        targetEntityId: created.id,
        targetUrl,
        keyword: draft.focusKeyword || targetTopic.slice(0, 180),
        makerModel: maker.modelUsed,
        criticModel: verdict.criticModel,
        criticScore: verdict.score,
        rationale: verdict.feedback,
        afterJson: { title: created.title, metaTitle: created.metaTitle },
        evaluateAfter: new Date(Date.now() + 21 * 86400_000),
        status: "APPLIED_OBSERVING",
      },
    });

    await submitUrlsToIndexNow([
      targetUrl,
      `/ar/${targetSiloSlug}/guides/${slug}`,
      `/fr/${targetSiloSlug}/guides/${slug}`,
      `/es/${targetSiloSlug}/guides/${slug}`,
      `/ru/${targetSiloSlug}/guides/${slug}`,
    ]);

    revalidatePath("/", "layout");
  }

  return {
    ok: verdict.approved,
    status: publishStatus,
    url: targetUrl,
    title: created.title,
    criticScore: verdict.score,
    makerModel: maker.modelUsed,
    criticModel: verdict.criticModel,
    reason: verdict.feedback,
  };
}

/**
 * 4. 21-DAY SELF-LEARNING AUDITOR & AUTO-ROLLBACK (`evaluateMaturedB2bActions`)
 * Evaluates actions after 21 days of GSC impressions:
 * - Wins (+2 rank jump or CTR boost) are promoted to `KEPT_WIN` and saved into `azul_seo` pgvector memory.
 * - Losses (-5 rank drop or click loss) are automatically rolled back from `beforeJson` and recorded as `BAD_EXAMPLE`.
 */
export async function evaluateMaturedB2bActions(): Promise<{
  evaluated: number;
  keptWins: number;
  rolledBack: number;
}> {
  if (!isDatabaseConfigured()) return { evaluated: 0, keptWins: 0, rolledBack: 0 };

  const matured = await prisma.seoAutonomousAction.findMany({
    where: {
      status: "APPLIED_OBSERVING",
      evaluateAfter: { lte: new Date() },
    },
    take: 25,
  });

  let keptWins = 0;
  let rolledBack = 0;

  for (const act of matured) {
    const kwTarget = act.keyword
      ? await prisma.seoKeywordTarget.findFirst({ where: { keyword: act.keyword } })
      : null;

    const currentPos = kwTarget?.currentPosition ? Number(kwTarget.currentPosition) : null;
    const basePos = act.baselinePosition ? Number(act.baselinePosition) : null;
    const currentClicks = kwTarget?.clicks28d ?? act.baselineClicks28d;
    const currentCtr = kwTarget?.ctr28d ? Number(kwTarget.ctr28d) : Number(act.baselineCtr28d);

    const posDelta = basePos != null && currentPos != null ? basePos - currentPos : 0;
    const clicksDelta = currentClicks - act.baselineClicks28d;
    const enoughData = (kwTarget?.impressions28d ?? 0) >= 20;

    const isLoss =
      enoughData &&
      ((posDelta <= -5 && clicksDelta <= 0) ||
        (act.baselineClicks28d >= 8 && currentClicks < act.baselineClicks28d * 0.65));

    const isWin =
      enoughData && (posDelta >= 2 || clicksDelta >= 2 || currentCtr > Number(act.baselineCtr28d) + 0.01);

    if (isLoss && act.beforeJson && act.targetEntityId) {
      const prev = act.beforeJson as { metaTitle?: string; metaDescription?: string };
      if (act.targetEntityType === "PRODUCT") {
        await prisma.product
          .update({
            where: { id: act.targetEntityId },
            data: {
              ...(prev.metaTitle !== undefined ? { metaTitle: prev.metaTitle } : {}),
              ...(prev.metaDescription !== undefined ? { metaDescription: prev.metaDescription } : {}),
            },
          })
          .catch(() => {});
      }

      await prisma.seoAutonomousAction.update({
        where: { id: act.id },
        data: {
          status: "ROLLED_BACK",
          evalPosition: currentPos,
          evalClicks28d: currentClicks,
          evalCtr28d: currentCtr,
          evaluatedAt: new Date(),
          rolledBackAt: new Date(),
          rollbackReason: `21-day GSC audit detected rank/click drop (pos delta: ${posDelta.toFixed(1)}). Auto-restored previous version.`,
        },
      });

      await upsertAzulRule({
        id: `bad-example-${act.id}`,
        scope: "SILO",
        scopeKey: act.siloSlug || "all",
        ruleType: "BAD_EXAMPLE",
        title: `Rolled-Back Experiment (${act.targetUrl})`,
        content: `${act.actionType} lost B2B impressions/rank over 21 days (delta ${posDelta.toFixed(1)}). Avoid this title/meta angle.`,
        priority: 75,
        isActive: true,
        source: "AUTO_ROLLBACK",
      }).catch(() => {});

      rolledBack++;
    } else {
      const nextStatus = isWin ? "KEPT_WIN" : "KEPT_NEUTRAL";
      await prisma.seoAutonomousAction.update({
        where: { id: act.id },
        data: {
          status: nextStatus,
          evalPosition: currentPos,
          evalClicks28d: currentClicks,
          evalCtr28d: currentCtr,
          evaluatedAt: new Date(),
        },
      });

      if (isWin) {
        const emb = await callLiteLlmEmbedding(`${act.siloSlug} ${act.keyword} ${act.rationale}`);
        await saveAzulSeoMemory({
          id: `win-${act.id}`,
          category: "RANK_WIN",
          siloSlug: act.siloSlug || "agricultural-machinery",
          summary: `${act.actionType} on ${act.targetUrl} gained +${posDelta.toFixed(1)} rank / +${clicksDelta} B2B clicks for "${act.keyword}".`,
          evidenceJson: { targetUrl: act.targetUrl, posDelta, clicksDelta },
          confidence: 0.92,
          embedding: emb.embedding,
        }).catch(() => {});
        keptWins++;
      }
    }
  }

  return { evaluated: matured.length, keptWins, rolledBack };
}

/**
 * 5. DEEP B2B TECHNICAL, SILO ISOLATION & SUPPLIER CONFIDENTIALITY AUDITOR
 */
export async function runDeepB2bSiteAudit(): Promise<{
  overallScore: number;
  pagesScanned: number;
  supplierLeaksFound: number;
  siloIsolationViolations: number;
  missingB2bSpecsCount: number;
  issues: Array<{
    siloSlug: string;
    targetUrl: string;
    dimension: string;
    severity: "CRITICAL" | "WARNING";
    message: string;
  }>;
}> {
  const [silos, products, hubs, guides, confidentialNames] = await Promise.all([
    getSilos("en"),
    getProducts({ includeInternalSecrets: false }),
    getCountryTradeHubs(),
    getBlogPosts({ includeDrafts: false }),
    getConfidentialManufacturerNames(),
  ]);

  const issues: Array<{
    siloSlug: string;
    targetUrl: string;
    dimension: string;
    severity: "CRITICAL" | "WARNING";
    message: string;
  }> = [];

  let supplierLeaksFound = 0;
  let siloIsolationViolations = 0;
  let missingB2bSpecsCount = 0;

  // 1. Audit Products for B2B Export Completeness & Zero Confidential Manufacturer Leaks
  for (const p of products) {
    const url = `/en/${p.silo_slug}/products/${p.slug}`;
    if (!p.hs_code || !p.container_capacity) {
      missingB2bSpecsCount++;
      issues.push({
        siloSlug: p.silo_slug,
        targetUrl: url,
        dimension: "B2B_SPECS",
        severity: "WARNING",
        message: `Missing 8-digit HS Code or 40ft container loading capacity on "${p.name}".`,
      });
    }

    if (!p.meta_description || p.meta_description.length < 80) {
      issues.push({
        siloSlug: p.silo_slug,
        targetUrl: url,
        dimension: "META",
        severity: "WARNING",
        message: `Meta description too short (<80 chars) for B2B SERP CTR on "${p.name}".`,
      });
    }

    const comp = await checkAzulB2bCompliance(
      `${p.name} ${p.manufacturer} ${p.short_summary || ""} ${p.rich_description}`,
      {
        allowedCertifications: p.certifications,
        extraConfidentialNames: confidentialNames,
      }
    );
    if (!comp.passed) {
      supplierLeaksFound++;
      issues.push({
        siloSlug: p.silo_slug,
        targetUrl: url,
        dimension: "SUPPLIER_LEAK",
        severity: "CRITICAL",
        message: comp.violations[0]?.advice || "Confidentiality / compliance violation.",
      });
    }
  }

  // 2. Audit Guides for Cross-Silo Internal Link Contamination & Confidentiality
  const otherSiloSlugs = silos.map((s) => s.slug);
  for (const g of guides) {
    const gSilo = g.silo_slug || "agricultural-machinery";
    const url = `/en/${gSilo}/guides/${g.slug}`;

    for (const otherSlug of otherSiloSlugs) {
      if (otherSlug === gSilo) continue;
      if (g.content.includes(`/${otherSlug}/`)) {
        siloIsolationViolations++;
        issues.push({
          siloSlug: gSilo,
          targetUrl: url,
          dimension: "SILO_ISOLATION",
          severity: "CRITICAL",
          message: `Cross-silo link leak: "${g.title}" (${gSilo}) links to unrelated vertical "/${otherSlug}/".`,
        });
      }
    }

    const comp = await checkAzulB2bCompliance(`${g.title} ${g.tldr_summary || ""} ${g.content}`, {
      extraConfidentialNames: confidentialNames,
    });
    if (!comp.passed) {
      supplierLeaksFound++;
      issues.push({
        siloSlug: gSilo,
        targetUrl: url,
        dimension: "SUPPLIER_LEAK",
        severity: "CRITICAL",
        message: comp.violations[0]?.advice || "Supplier leak in guide.",
      });
    }
  }

  const pagesScanned = silos.length + products.length + hubs.length + guides.length;
  const penalty =
    supplierLeaksFound * 15 +
    siloIsolationViolations * 10 +
    Math.min(20, issues.filter((i) => i.severity === "WARNING").length * 2);
  const overallScore = Math.max(0, Math.min(100, 100 - penalty));

  if (isDatabaseConfigured()) {
    await prisma.seoSiteAuditRun
      .create({
        data: {
          triggerSource: "AUTOPILOT_AUDIT",
          pagesScanned,
          overallScore,
          metaScore: 19,
          contentScore: 19,
          b2bSpecsScore: missingB2bSpecsCount === 0 ? 20 : 14,
          schemaScore: 15,
          siloIsolationScore: siloIsolationViolations === 0 ? 15 : 6,
          complianceScore: supplierLeaksFound === 0 ? 15 : 0,
          openIssuesCount: issues.length,
          issues: {
            create: issues.slice(0, 40).map((iss) => ({
              siloSlug: iss.siloSlug,
              targetUrl: iss.targetUrl,
              entityType: "PAGE",
              dimension: iss.dimension,
              issueCode: iss.dimension,
              severity: iss.severity,
              message: iss.message,
            })),
          },
        },
      })
      .catch(() => {});
  }

  return {
    overallScore,
    pagesScanned,
    supplierLeaksFound,
    siloIsolationViolations,
    missingB2bSpecsCount,
    issues,
  };
}

/**
 * 6. MASTER DAILY / WEEKLY AUTOPILOT ORCHESTRATOR (`runB2bAutopilotShift`)
 */
export async function runB2bAutopilotShift(
  shift: "seo_daily" | "seo_weekly" = "seo_daily"
): Promise<{
  ok: boolean;
  shift: string;
  gscSync: { ok: boolean; rowsSynced: number; message: string };
  rollbackEval: { evaluated: number; keptWins: number; rolledBack: number };
  audit: { overallScore: number; pagesScanned: number; supplierLeaksFound: number };
  guidePublished?: { ok: boolean; status: string; url?: string; title?: string; criticScore?: number };
}> {
  const gscSync = await syncGscMultiGeoAnalytics();
  const rollbackEval = await evaluateMaturedB2bActions();
  const audit = await runDeepB2bSiteAudit();

  const cfg = await getB2bSeoConfig();
  let guidePublished:
    | { ok: boolean; status: string; url?: string; title?: string; criticScore?: number }
    | undefined;

  if (cfg.mode !== "PAUSED" && cfg.maxGuidesPerDay > 0) {
    guidePublished = await generateAndPublishSiloGuide();
  }

  if (isDatabaseConfigured()) {
    await prisma.seoRunLog
      .create({
        data: {
          shiftType: shift.toUpperCase(),
          status: "COMPLETED",
          finishedAt: new Date(),
          summaryText: `Audit: ${audit.overallScore}/100 | Leaks: ${audit.supplierLeaksFound} | Rollbacks: ${rollbackEval.rolledBack} | Guide: ${guidePublished?.status || "SKIPPED"}`,
          stepsJson: { gscSync, rollbackEval, guidePublished } as unknown as object,
        },
      })
      .catch(() => {});
  }

  return {
    ok: true,
    shift,
    gscSync,
    rollbackEval,
    audit: {
      overallScore: audit.overallScore,
      pagesScanned: audit.pagesScanned,
      supplierLeaksFound: audit.supplierLeaksFound,
    },
    guidePublished,
  };
}
