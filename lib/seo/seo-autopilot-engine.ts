import { prisma, isDatabaseConfigured } from "@/lib/db";
import { slugify } from "@/lib/utils";
import {
  callLiteLlmEmbedding,
  hasDegenerateRepetitionLoop,
} from "@/lib/ai/litellm-client";
import { extractJsonFromAiText, runAzulAI } from "@/lib/ai/azul-ai-engine";
import { findSimilarContent } from "@/lib/ai/azul-pgvector";
import {
  getCouncilDailyEnrichLimit,
  runDailyCriticGate,
  runStrategyCouncilDebate,
} from "@/lib/ai/seo-council";
import { indexContentNow, reIndexAllAzulEmbeddings } from "@/lib/ai/model-watchdog";
import { defaultMetaTitle, geoQuestion, mentionsSite, preset, site } from "./site-profile";
import { aggregatePairs, pagePath, readDays } from "./seo-daily";
import { collectStandard, prepareStandard } from "./seo-standard";
import { fillTrackingPool } from "./seo-targets";
import {
  evaluateObservations,
  mayAppendInternalLinks,
  mayEdit,
  mayGenerate,
  suggest,
} from "./seo-review";
import {
  discoverCompetitorKeywordsWithDataForSeo,
  getSeoAutopilotConfig,
  isCommerciallyRelevantKeyword,
  probeChatGptWithWebSearch,
  runDualTrackKeywordMining,
  syncGscSearchAnalytics,
  syncSerpBearRankings,
} from "./seo-data-providers";
import {
  runDeepB2bSiteAudit,
  runDeepTechnicalSeoAudit,
} from "./seo-deep-auditor";
import {
  generatePenguinSafePrDraft,
  runBacklinkMonitorCheck,
} from "./seo-pr-outreach";
import { runLinkOpportunityScan } from "./seo-link-opportunities";
import { refreshImpactReport } from "./seo-impact";
import { runSiteHealthCheck } from "./seo-site-health";
import { runIndexMonitorCheck } from "./seo-index-monitor";
import {
  classifyTopic,
  planDailyBlog,
  refreshClusterLinks,
  registerBlogInCluster,
  type DailyBlogPlan,
} from "./seo-topic-clusters";
import { analyzeCompetitorContentGap } from "./competitor-content-analyzer";
import { verifyLivePublishedUrl } from "./seo-autonomous-agent";
import {
  beginRun,
  finishRun,
  releaseShift,
  runLoggedStep,
  tryAcquireShift,
  type SeoRunHandle,
} from "./seo-run-log";
import {
  containsContaminatedMeta,
  containsInternalTerms,
  findStalePhrase,
  gateLongContent,
  isThirdPartyRetailerKeyword,
  normalizeFusedKeyword,
  plainText,
  sanitizeInternalLinks,
  stripBrandSuffix,
  stripInternalTermsFromTitle,
  tooSimilarToRecent,
  validateMeta,
} from "./seo-content-quality";
import { submitUrlsToIndexNow } from "./indexnow";
import { generateAiSeoReport } from "./ai-report";

export { generateAiSeoReport, runDeepB2bSiteAudit };

let activeRun: SeoRunHandle | null = null;

async function safeStep<T>(
  fn: () => Promise<T>,
  fallback: T,
  name = "step",
  label = name,
  summarize?: (result: T) => string
): Promise<T> {
  if (activeRun) {
    return runLoggedStep(activeRun, name, label, fn, fallback, summarize);
  }
  try {
    return await fn();
  } catch {
    return fallback;
  }
}

async function runShift<T extends Record<string, unknown>>(
  task: string,
  body: (run: SeoRunHandle) => Promise<T>
): Promise<Record<string, unknown>> {
  const lock = tryAcquireShift(task);
  if (!lock.ok) {
    return {
      skipped: true,
      reason: `Başka bir SEO vardiyası çalışıyor (${lock.runningTask}, ${lock.sinceMinutes} dk önce başladı); çakışmayı önlemek için ${task} atlandı.`,
    };
  }
  const run = beginRun(task);
  activeRun = run;
  try {
    const result = await body(run);
    const record = await finishRun(run);
    return { runLogId: record.id, runStatus: record.status, ...result };
  } catch (err) {
    run.steps.push({
      name: "fatal",
      label: "Vardiya gövdesinde beklenmeyen hata",
      status: "FAILED",
      durationMs: 0,
      error: (err instanceof Error ? err.message : String(err)).slice(0, 400),
    });
    await finishRun(run);
    throw err;
  } finally {
    activeRun = null;
    releaseShift(task);
  }
}

export async function evaluateMaturedAutonomousActions() {
  return evaluateObservations();
}

export async function suggestRedirects() {
  if (!isDatabaseConfigured()) return { suggested: 0, skipped: 0 };
  const broken = await prisma.notFoundLog
    .findMany({
      where: { resolved: false, hitCount: { gte: 3 } },
      orderBy: { hitCount: "desc" },
      take: 40,
    })
    .catch(() => []);

  const JUNK_PATH_RE =
    /(^\/(wp-|xmlrpc|\.env|\.git|phpmyadmin|cgi-bin|vendor|admin|api\/)|\.(php|asp|aspx|jsp|env|git|sql|zip|bak)(\/|$))/i;
  let suggested = 0;
  let skipped = 0;

  for (const nf of broken) {
    if (suggested >= 10) break;
    if (!nf.path.startsWith("/") || !pagePath(nf.path) || JUNK_PATH_RE.test(nf.path)) {
      skipped++;
      continue;
    }

    let bestTarget: string | null = null;
    try {
      const cleanQuery = nf.path.replace(/[/\-_]+/g, " ").trim();
      const emb = await callLiteLlmEmbedding(cleanQuery);
      const matches = await findSimilarContent({ embedding: emb.embedding, limit: 1 });
      if (matches[0] && matches[0].similarity >= 0.55) {
        bestTarget = matches[0].url;
      }
    } catch {
      // ignore
    }

    if (!bestTarget || bestTarget === nf.path) {
      skipped++;
      continue;
    }

    const related = pagePath(bestTarget);
    if (!related || related === pagePath(nf.path)) {
      skipped++;
      continue;
    }
    await suggest({
      kind: "REDIRECT",
      url: nf.path,
      related,
      reason: `${nf.hitCount} kez 404 döndü.`,
      suggestion: "Hedefin aynı B2B ürün/silo ihtiyacını karşıladığını ve erişilebilir olduğunu doğrulayın.",
    });
    suggested++;
  }
  return { suggested, skipped };
}

/**
 * Daily Low-CTR Meta Doctor across all 5 B2B Page Types (SILO, CATEGORY, PRODUCT, COUNTRY_HUB, BLOG).
 * 21-day observation cooldown + Cross-Provider Maker->Critic Gate + Winner Page Protection.
 */
async function runDailyMetaCtrFixes(maxCount: number): Promise<{
  fixed: number;
  urls: string[];
  rejected?: number;
}> {
  if (!isDatabaseConfigured()) return { fixed: 0, urls: [], rejected: 0 };
  const now = new Date();
  const pool = await prisma.seoKeywordTarget.findMany({
    where: {
      status: "ACTIVE",
      targetUrl: { not: null },
      OR: [{ urlCooldownUntil: null }, { urlCooldownUntil: { lte: now } }],
    },
    orderBy: [{ opportunityScore: "desc" }, { impressions28d: "desc" }],
    take: Math.max(12, maxCount * 8),
  });

  const candidates = pool
    .filter((k) => !isThirdPartyRetailerKeyword(k.keyword) && isCommerciallyRelevantKeyword(k.keyword))
    .sort((a, b) => {
      const boost = (k: typeof a) => {
        const pos = k.currentPosition != null ? Number(k.currentPosition) : 99;
        return (
          (k.impressions28d >= 1 && pos >= 5 && pos <= 25 ? 1000 : 0) +
          (k.impressions28d || 0) * 10 +
          Number(k.opportunityScore || 0)
        );
      };
      return boost(b) - boost(a);
    });

  let fixed = 0;
  let rejected = 0;
  let attempts = 0;
  const urls: string[] = [];
  const shortCooldown = () => new Date(Date.now() + 2 * 86400000);

  for (const kw of candidates) {
    if (fixed >= maxCount || attempts >= maxCount * 2) break;
    const path = (kw.targetUrl || "").split("?")[0];
    let entityType: "SILO" | "CATEGORY" | "PRODUCT" | "COUNTRY_HUB" | "BLOG" | null = null;
    let entityId = "";
    let entityName = "";
    let siloSlug = kw.clusterKey || "agricultural-machinery";
    let oldMetaTitle: string | null = null;
    let oldMetaDesc: string | null = null;
    let pageContext = "";

    const parts = path.replace(/^\/+/, "").split("/");
    // Match canonical & alias paths:
    // - /en/[silo]/products/[slug] or /en/products/[slug]
    // - /en/[silo]/guides/[slug] or /en/blog/[slug]
    // - /en/[silo]/export-to/[country]
    // - /en/[silo]/category/[categorySlug] (or legacy /en/[silo]/[categorySlug])
    // - /en/[silo]
    const productSlugMatch =
      parts[0] === "en" && parts[1] === "products" && parts[2]
        ? parts[2]
        : parts[0] === "en" && parts[1] && parts[2] === "products" && parts[3]
          ? parts[3]
          : null;
    const blogSlugMatch =
      parts[0] === "en" && parts[1] === "blog" && parts[2]
        ? parts[2]
        : parts[0] === "en" && parts[1] && parts[2] === "guides" && parts[3]
          ? parts[3]
          : null;
    const categorySlugMatch =
      parts[0] === "en" && parts[1] && parts[2] === "category" && parts[3]
        ? parts[3]
        : parts[0] === "en" &&
            parts[1] &&
            parts[2] &&
            !["products", "blog", "guides", "export-to", "category"].includes(parts[2])
          ? parts[2]
          : null;

    if (productSlugMatch) {
      const row = await prisma.product.findUnique({
        where: { slug: productSlugMatch },
        include: { silo: { select: { slug: true } } },
      });
      if (row && !row.isSeoLocked && row.aiSeoStatus !== "LOCKED") {
        entityType = "PRODUCT";
        entityId = row.id;
        entityName = row.name;
        siloSlug = row.silo?.slug || siloSlug;
        oldMetaTitle = row.metaTitle;
        oldMetaDesc = row.metaDescription;
        pageContext = `${row.hsCode ? `HS ${row.hsCode}. ` : ""}${row.containerCapacity || ""} ${plainText(row.shortSummary || row.richDescription).slice(0, 280)}`;
      }
    } else if (blogSlugMatch) {
      const row = await prisma.blogPost.findUnique({
        where: { slug: blogSlugMatch },
        include: { silo: { select: { slug: true } } },
      });
      if (row && row.status === "published") {
        entityType = "BLOG";
        entityId = row.id;
        entityName = row.title;
        siloSlug = row.silo?.slug || siloSlug;
        oldMetaTitle = row.metaTitle;
        oldMetaDesc = row.metaDescription;
        pageContext = plainText(row.tldrSummary || row.excerpt).slice(0, 320);
      }
    } else if (parts[0] === "en" && parts[1] && parts[2] === "export-to" && parts[3]) {
      const siloRow = await prisma.silo.findUnique({ where: { slug: parts[1] } });
      if (siloRow) {
        const row = await prisma.countryTradeHub.findUnique({
          where: { siloId_countrySlug: { siloId: siloRow.id, countrySlug: parts[3] } },
        });
        if (row) {
          entityType = "COUNTRY_HUB";
          entityId = row.id;
          entityName = row.title;
          siloSlug = siloRow.slug;
          oldMetaTitle = row.metaTitle;
          oldMetaDesc = row.metaDescription;
          pageContext = plainText(row.tldrSummary || row.logisticsGuideHtml).slice(0, 320);
        }
      }
    } else if (categorySlugMatch) {
      const row = await prisma.category.findUnique({
        where: { slug: categorySlugMatch },
        include: { silo: { select: { slug: true } } },
      });
      if (row) {
        entityType = "CATEGORY";
        entityId = row.id;
        entityName = row.name;
        siloSlug = row.silo?.slug || parts[1];
        oldMetaTitle = row.seoTitle;
        oldMetaDesc = row.seoDescription;
        pageContext = plainText(row.buyingGuideHtml || row.description).slice(0, 320);
      }
    } else if (parts[0] === "en" && parts[1] && !parts[2]) {
      const row = await prisma.silo.findUnique({ where: { slug: parts[1] } });
      if (row) {
        entityType = "SILO";
        entityId = row.id;
        entityName = row.name;
        siloSlug = row.slug;
        oldMetaTitle = row.seoTitle;
        oldMetaDesc = row.seoDescription;
        pageContext = plainText(row.description || row.pillarHtml).slice(0, 320);
      }
    }

    if (!entityType || !entityId || !(await mayGenerate(path))) continue;
    attempts++;

    let valid: ReturnType<typeof validateMeta> | null = null;
    let usedModel = "";
    let usedProvider = "";
    let feedback = "";

    for (let round = 0; round < 2 && !valid?.ok; round++) {
      const aiRes = await runAzulAI({
        playbookKey: "meta_ctr_doctor",
        siloSlug,
        expectJson: true,
        maxTokens: 700,
        userPrompt: `Page Type: ${entityType} | Division: ${siloSlug} | Page Name: "${entityName}" | Target B2B Keyword: "${kw.keyword}"
Context: ${pageContext || "-"}
Current metaTitle: "${oldMetaTitle || ""}"
Current metaDescription: "${oldMetaDesc || ""}"
GSC Stats: ${kw.impressions28d} impressions, ${kw.clicks28d} clicks, avg position ${kw.currentPosition ?? "unranked"}.
RULES:
- Write in commercial English for international B2B machinery & commodity importers.
- metaTitle MUST be 30–56 chars, start with an uppercase letter, and DO NOT append "| Azul Global Trade".
- metaDescription MUST be 118–156 chars with concrete B2B magnets (CE/ISO 9001, FOB/CIF Turkey, 40ft HC Container Loading, HS Code, OEM).
- NEVER mention internal Turkish supplier factory names.${feedback}
JSON: {"metaTitle":"...","metaDescription":"..."}`,
      });
      const parsed = extractJsonFromAiText<{ metaTitle?: string; metaDescription?: string }>(aiRes.text);
      if (!aiRes.ok || !parsed?.metaTitle || !parsed?.metaDescription) {
        feedback = "\nPREVIOUS ATTEMPT INVALID: Return only valid JSON.";
        continue;
      }
      valid = validateMeta(parsed.metaTitle, parsed.metaDescription, { entityType, entityName });
      usedModel = aiRes.modelUsed;
      usedProvider = aiRes.provider;
      if (!valid.ok) {
        feedback = `\nPREVIOUS ATTEMPT REJECTED: ${valid.reasons.join("; ")}. Fix length/format.`;
      }
    }

    if (!valid?.ok) {
      rejected++;
      await prisma.seoKeywordTarget
        .update({ where: { id: kw.id }, data: { urlCooldownUntil: shortCooldown() } })
        .catch(() => {});
      continue;
    }

    const critic = await runDailyCriticGate({
      siloSlug,
      topic: kw.keyword,
      makerProvider: usedProvider,
      makerModel: usedModel,
      contentType: "META",
      draftText: `Target Keyword: ${kw.keyword}\nTitle (${valid.title.length} chars): ${valid.title}\nDesc (${valid.description.length} chars): ${valid.description}`,
    });

    if (!critic.approved) {
      rejected++;
      await prisma.seoKeywordTarget
        .update({ where: { id: kw.id }, data: { urlCooldownUntil: shortCooldown() } })
        .catch(() => {});
      continue;
    }

    const nextTitle = valid.title;
    const nextDesc = valid.description;
    if (!(await mayEdit(path, `${nextTitle} • ${nextDesc}`))) continue;

    if (entityType === "SILO") {
      await prisma.silo.update({
        where: { id: entityId },
        data: { seoTitle: nextTitle, seoDescription: nextDesc },
      });
    } else if (entityType === "CATEGORY") {
      await prisma.category.update({
        where: { id: entityId },
        data: { seoTitle: nextTitle, seoDescription: nextDesc },
      });
    } else if (entityType === "PRODUCT") {
      await prisma.product.update({
        where: { id: entityId, isSeoLocked: false },
        data: { metaTitle: nextTitle, metaDescription: nextDesc },
      });
    } else if (entityType === "COUNTRY_HUB") {
      await prisma.countryTradeHub.update({
        where: { id: entityId },
        data: { metaTitle: nextTitle, metaDescription: nextDesc },
      });
    } else if (entityType === "BLOG") {
      await prisma.blogPost.update({
        where: { id: entityId },
        data: { metaTitle: nextTitle, metaDescription: nextDesc },
      });
    }

    const cooldown = new Date(Date.now() + 21 * 86400000);
    await prisma.seoKeywordTarget.update({
      where: { id: kw.id },
      data: { urlCooldownUntil: cooldown, lastOptimizedAt: now },
    });
    await prisma.seoAutonomousAction.create({
      data: {
        siloSlug,
        actionType: "META_CTR_FIX",
        targetEntityType: entityType,
        targetEntityId: entityId,
        targetUrl: path,
        keyword: kw.keyword,
        templateKey: "meta:fob_hs_ctr",
        providerModel: usedModel,
        makerModel: usedModel,
        criticModel: critic.criticModel,
        criticScore: critic.score,
        rationale: `B2B CTR iyileştirme (${entityType}, Eleştirmen: ${critic.score}/10 — ${critic.criticModel})`,
        beforeJson: { metaTitle: oldMetaTitle, metaDescription: oldMetaDesc },
        afterJson: { metaTitle: nextTitle, metaDescription: nextDesc },
        baselinePosition: kw.currentPosition,
        baselineClicks28d: kw.clicks28d,
        baselineCtr28d: kw.ctr28d,
        evaluateAfter: cooldown,
      },
    });
    fixed++;
    urls.push(path);
  }

  return { fixed, urls, rejected };
}

function scoreBlogGoogleReadiness(params: {
  html: string;
  faqJson: unknown;
  embeddedProductsCount: number;
}): {
  score: number;
  wordCount: number;
  h2Count: number;
  hasTable: boolean;
  linkCount: number;
  faqCount: number;
  notes: string[];
} {
  const plain = plainText(params.html);
  const wordCount = plain ? plain.split(/\s+/).filter(Boolean).length : 0;
  const h2Count = (params.html.match(/<h2\b/gi) || []).length;
  const hasTable = /<table\b/i.test(params.html);
  const linkCount = (params.html.match(/<a\s/gi) || []).length;
  const faqCount = Array.isArray(params.faqJson) ? params.faqJson.length : 0;
  const notes: string[] = [];

  if (hasDegenerateRepetitionLoop(plain)) {
    return {
      score: 0,
      wordCount,
      h2Count,
      hasTable,
      linkCount,
      faqCount,
      notes: ["KRİTİK: Tekrar döngüsü tespit edildi — yayın engellendi."],
    };
  }

  let score = 0;
  if (wordCount >= 1000) score += 35;
  else if (wordCount >= 850) score += 28;
  else if (wordCount >= 650) {
    score += 18;
    notes.push(`Orta uzunluk (${wordCount} kelime)`);
  } else {
    score += 6;
    notes.push(`Kısa içerik (${wordCount} kelime)`);
  }

  const avgWordsPerH2 = h2Count > 0 ? wordCount / h2Count : 0;
  if (h2Count >= 4 && avgWordsPerH2 >= 130) score += 18;
  else if (h2Count >= 3 && avgWordsPerH2 >= 85) score += 12;
  else notes.push("H2 başına teknik derinlik artırılmalı");

  if (hasTable) score += 17;
  else notes.push("HTML mühendislik karşılaştırma tablosu eksik");

  if (linkCount >= 2) score += 10;
  else if (linkCount === 1) score += 5;
  if (params.embeddedProductsCount >= 1) score += 5;

  if (faqCount >= 3) score += 15;
  else if (faqCount >= 1) score += 8;
  else notes.push("FAQPage soruları eksik");

  for (const item of preset?.repetitions ?? []) {
    const hits = (plain.match(item.re) || []).length;
    if (hits >= 5) {
      score = Math.max(0, score - 12);
      notes.push(`Klişe tekrarı (${item.label})`);
    }
  }

  return {
    score: Math.min(100, score),
    wordCount,
    h2Count,
    hasTable,
    linkCount,
    faqCount,
    notes,
  };
}

const BLOG_FORMATS: Array<{ key: string; label: string; promptLabel: string }> = [
  {
    key: "blog:geo_qa",
    label: "GEO B2B İthalatçı Soru-Cevap Rehberi",
    promptLabel: "Direct B2B Importer Engineering Q&A Guide opening with a 60-word definitive technical & logistics answer",
  },
  {
    key: "blog:comparison",
    label: "Kapasite & Çelik Kalitesi Karşılaştırması (X vs Y)",
    promptLabel: "B2B Engineering Comparison Guide contrasting two machine configurations, metallurgy grades, PTO HP, and 40ft HC loading ratios",
  },
  {
    key: "blog:container_sizing",
    label: "40ft High Cube SKD Konteyner & GTİP İthalat Rehberi",
    promptLabel: "40ft High Cube SKD Container Consolidation, HS Code & FOB/CIF Port Logistics Guide for machinery distributors",
  },
  {
    key: "blog:maintenance_eeat",
    label: "PTO Kurulum, Yedek Parça & Saha Bakım Rehberi (E-E-A-T)",
    promptLabel: "Field Commissioning, PTO Calibration, Wear-Part Provisioning & Maintenance Protocol for commercial operators",
  },
];

async function pickBlogFormat() {
  if (!isDatabaseConfigured()) return BLOG_FORMATS[0];
  const [weights, lastAction] = await Promise.all([
    prisma.seoStrategyWeight
      .findMany({ where: { strategyKey: { in: BLOG_FORMATS.map((f) => f.key) } } })
      .catch(() => []),
    prisma.seoAutonomousAction
      .findFirst({
        where: { actionType: { in: ["BLOG_PUBLISH", "SILO_GUIDE_PUBLISH", "WILDCARD_EXPERIMENT"] } },
        orderBy: { createdAt: "desc" },
      })
      .catch(() => null),
  ]);
  const wMap = new Map(weights.map((w) => [w.strategyKey, Number(w.weight)]));
  const options = BLOG_FORMATS.filter((f) => f.key !== lastAction?.templateKey);
  const pool = options.length > 0 ? options : BLOG_FORMATS;
  const scored = pool.map((f) => ({
    f,
    score: Math.max(0.1, wMap.get(f.key) ?? 1) * (0.8 + Math.random() * 0.4),
  }));
  scored.sort((a, b) => b.score - a.score);
  return scored[0].f;
}

async function localizeGuideTo4Languages(params: {
  siloSlug: string;
  title: string;
  excerpt: string;
  tldrSummary: string;
  metaTitle: string;
  metaDescription: string;
}): Promise<Record<string, unknown> | null> {
  const aiRes = await runAzulAI({
    playbookKey: "multilingual_localizer",
    siloSlug: params.siloSlug,
    expectJson: true,
    temperature: 0.3,
    maxTokens: 2600,
    userPrompt: `Localize the following B2B export guide metadata & executive summary into native commercial Arabic (ar), French (fr), Spanish (es), and Russian (ru).
SOURCE:
Title: ${params.title}
MetaTitle: ${params.metaTitle}
MetaDescription: ${params.metaDescription}
TLDR: ${params.tldrSummary}
Excerpt: ${params.excerpt}

Return ONLY JSON:
{
  "ar": {"title":"...","metaTitle":"...","metaDescription":"...","tldrSummary":"...","excerpt":"..."},
  "fr": {"title":"...","metaTitle":"...","metaDescription":"...","tldrSummary":"...","excerpt":"..."},
  "es": {"title":"...","metaTitle":"...","metaDescription":"...","tldrSummary":"...","excerpt":"..."},
  "ru": {"title":"...","metaTitle":"...","metaDescription":"...","tldrSummary":"...","excerpt":"..."}
}`,
  });
  if (!aiRes.ok) return null;
  return extractJsonFromAiText<Record<string, unknown>>(aiRes.text);
}

/**
 * Autonomous Daily B2B Engineering Guide Publisher (1,000–2,000 Words, Silo-Isolated, Hard Quality & Critic Gated).
 */
export async function publishDailyAutonomousGuide(options?: {
  forceWildcard?: boolean;
  siloSlug?: string;
  topic?: string;
}): Promise<{
  ok: boolean;
  slug?: string;
  title?: string;
  status?: string;
  criticScore?: number;
  error?: string;
}> {
  if (!isDatabaseConfigured()) {
    return { ok: false, error: "Veritabanı bağlantısı yapılandırılmamış." };
  }

  const cfg = await getSeoAutopilotConfig();
  const isWildcard = Boolean(options?.forceWildcard || new Date().getDay() === 0);
  const pickedFormat = await pickBlogFormat();
  const plan: DailyBlogPlan | null = await planDailyBlog(options?.siloSlug).catch(() => null);
  const isPillar = !options?.topic && plan?.mode === "PILLAR";

  const siloSlug = options?.siloSlug || plan?.siloSlug || "agricultural-machinery";
  const siloRow = await prisma.silo.findUnique({ where: { slug: siloSlug } });
  const clusterKey = plan?.clusterKey || classifyTopic(options?.topic || siloSlug);

  const todayFormat = isPillar
    ? {
        key: "blog:pillar",
        label: `Pillar Ana Mühendislik Rehberi — ${plan!.clusterLabel}`,
        promptLabel:
          "Comprehensive Pillar B2B Engineering & Container Import Reference covering sizing, metallurgy, PTO/power specs, HS Codes, 40ft HC loading, and importer checklist",
      }
    : pickedFormat;

  const minWords = isPillar ? 1150 : 850;
  let focusKeyword = (options?.topic || "").trim();
  let targetKwId: string | null = null;

  if (!focusKeyword && plan && plan.candidates.length > 0) {
    let lockNote = "";
    for (const cand of plan.candidates) {
      try {
        const emb = await callLiteLlmEmbedding(cand.keyword);
        const similar = await findSimilarContent({
          embedding: emb.embedding,
          entityTypes: ["BLOG"],
          siloSlug,
          limit: 1,
        });
        const lockThreshold = plan.mode === "PILLAR" ? 0.88 : 0.92;
        const isOwnPillar = Boolean(plan.pillar && similar[0]?.entityId === plan.pillar.id);
        if (similar[0] && similar[0].similarity > lockThreshold && !isOwnPillar) {
          lockNote = `"${cand.keyword}" → "${similar[0].title}" (%${Math.round(similar[0].similarity * 100)} benzer)`;
          await prisma.seoKeywordTarget
            .update({
              where: { id: cand.id },
              data: { urlCooldownUntil: new Date(Date.now() + 14 * 86400000) },
            })
            .catch(() => {});
          continue;
        }
      } catch {
        // non-blocking
      }
      focusKeyword = normalizeFusedKeyword(cand.keyword);
      targetKwId = cand.id;
      break;
    }
    if (!focusKeyword) {
      return {
        ok: false,
        error: lockNote
          ? `Yamyamlık kilidi: tüm adaylar mevcut yazılarla çakışıyor (${lockNote}).`
          : "Uygun aktif B2B anahtar kelime bulunamadı.",
      };
    }
  } else if (!focusKeyword) {
    focusKeyword = `${siloSlug.replace(/-/g, " ")} exporter turkey 40ft container guide`;
  }

  // Strictly match products & categories ONLY inside the active Silo (100% Silo isolation!)
  const [relatedCategory, siloProducts] = await Promise.all([
    prisma.category.findFirst({
      where: {
        isActive: true,
        ...(siloRow ? { siloId: siloRow.id } : {}),
        ...(plan?.catHint ? { slug: { contains: plan.catHint.split("-")[0] } } : {}),
      },
      select: { id: true, name: true, slug: true },
    }),
    prisma.product.findMany({
      where: {
        status: "active",
        ...(siloRow ? { siloId: siloRow.id } : {}),
      },
      orderBy: [{ isFeatured: "desc" }, { views: "desc" }],
      take: 4,
      select: {
        id: true,
        name: true,
        slug: true,
        hsCode: true,
        moq: true,
        containerCapacity: true,
        certifications: true,
        technicalSpecsJson: true,
      },
    }),
  ]);

  const competitorBrief = await analyzeCompetitorContentGap(focusKeyword, 3).catch(() => ({
    focusKeyword,
    analyzedPages: [],
    promptBrief: "",
  }));

  const siloHref = `/en/${siloSlug}`;
  const categoryHref = relatedCategory ? `/en/${siloSlug}/category/${relatedCategory.slug}` : siloHref;
  const lengthRule = isPillar ? "1,450 – 1,950 words" : "980 – 1,350 words";
  const h2Target = isPillar ? 6 : 5;

  const clusterContext = plan
    ? isPillar
      ? `\nTOPIC CLUSTER: "${plan.clusterLabel}" (${siloSlug}). This is the PILLAR engineering reference for this cluster.`
      : `\nTOPIC CLUSTER: "${plan.clusterLabel}" (${siloSlug}). Support guide linking naturally once to Pillar: <a href='/en/${siloSlug}/guides/${plan.pillar?.slug}'>${plan.pillar?.title}</a>.${
          plan.siblings.length > 0
            ? ` Optional sibling links (max 2): ${plan.siblings.map((s) => `<a href='/en/${siloSlug}/guides/${s.slug}'>${s.title}</a>`).join(" | ")}`
            : ""
        }`
    : "";

  const verifiedProductsBlock =
    siloProducts.length > 0
      ? `VERIFIED ${siloSlug.toUpperCase()} CATALOG EQUIPMENT (reference ONLY factual specs below; NEVER invent other products or factory names):
${siloProducts
  .map(
    (p) =>
      `- ${p.name} (<a href='/en/${siloSlug}/products/${p.slug}'>${p.name}</a>) | HS: ${p.hsCode || "N/A"} | Container: ${p.containerCapacity || "40ft HC"} | Certs: ${p.certifications.join(", ")} | Specs: ${JSON.stringify(p.technicalSpecsJson).slice(0, 200)}`
  )
  .join("\n")}`
      : `No specific product SKU required; link naturally to <a href='${siloHref}'>${siloRow?.name || siloSlug}</a>.`;

  const aiRes = await runAzulAI({
    playbookKey: "shoppable_guide_blog",
    siloSlug,
    expectJson: true,
    temperature: isWildcard ? 0.5 : 0.35,
    maxTokens: isPillar ? 7500 : 6200,
    userPrompt: `Article Format: ${todayFormat.promptLabel}${isWildcard ? " [20% R&D High-CTR Angle]" : ""}
Target B2B Keyword: "${focusKeyword}"
Division Silo (100% ISOLATED — do NOT mention any other vertical!): "${siloSlug}"${clusterContext}
Division Hub Link: <a href='${categoryHref}'>${relatedCategory?.name || siloRow?.name || siloSlug}</a>
${verifiedProductsBlock}
${competitorBrief.promptBrief ? `\n${competitorBrief.promptBrief}\n` : ""}

MANDATORY 2026 GOOGLE HELPFUL CONTENT, B2B E-E-A-T & GEO RULES:
1. LENGTH: ${lengthRule} in authoritative international B2B English.
2. OPENING GEO ANSWER: Provide a direct 55-word technical executive answer in "tldrSummary" AND open "contentHtml" with <p><strong>Executive Engineering Summary:</strong> ...</p> covering capacity, metallurgy/grade, HS Code, FOB Mersin/Izmir vs CIF terms, and 40ft High Cube SKD loading.
3. STRUCTURE: Exactly ${h2Target} <h2> sections (200+ words each), zero <h1> inside contentHtml, single quotes in HTML attributes, and AT LEAST ONE structured HTML <table> comparing machine models/capacities/PTO HP/40ft HC loading.
4. INTERNAL LINKS: Link at least once to '${categoryHref}' and naturally link 1–2 verified products from the list above. Do NOT invent unlisted URLs or cross-link to other verticals!
5. CONFIDENTIALITY SHIELD: NEVER mention any internal Turkish partner factory name; represent all equipment under Azul Global Trade / Verified Turkish OEM. Never invent unverified UL/FDA-Approved claims or fake statistics.
6. FAQ: 4 genuine B2B importer questions & answers in "faqJson".

Return ONLY valid JSON:
{
  "title": "Compelling B2B Engineering Headline (50-72 chars)",
  "metaTitle": "32-58 char B2B Title (no brand suffix)",
  "metaDescription": "120-156 char B2B importer meta description",
  "tldrSummary": "50-65 word direct technical & container answer",
  "excerpt": "2-sentence executive summary",
  "contentHtml": "<p><strong>Executive Engineering Summary:</strong> ...</p><h2>...</h2><p>...</p><table>...</table>...",
  "faqJson": [{"question":"...","answer":"..."}]
}`,
  });

  if (!aiRes.ok) {
    return { ok: false, error: aiRes.error };
  }

  type GuideJson = {
    title?: string;
    metaTitle?: string;
    metaDescription?: string;
    tldrSummary?: string;
    excerpt?: string;
    contentHtml?: string;
    faqJson?: Array<{ question?: string; answer?: string; q?: string; a?: string }>;
  };
  const parsed = extractJsonFromAiText<GuideJson>(aiRes.text);
  if (!parsed?.title || !parsed?.contentHtml) {
    return { ok: false, error: "B2B rehber JSON ayrıştırılamadı." };
  }

  let finalTitle = stripBrandSuffix(
    containsInternalTerms(parsed.title) ? stripInternalTermsFromTitle(parsed.title) : parsed.title.trim()
  );
  let cleanHtml = parsed.contentHtml
    .replace(/<h1(\b[^>]*)>/gi, "<h2$1>")
    .replace(/<\/h1>/gi, "</h2>");

  let normalizedFaqs = (parsed.faqJson || [])
    .map((f) => ({
      question: String(f.question || f.q || "").trim(),
      answer: String(f.answer || f.a || "").trim(),
    }))
    .filter((f) => f.question.length >= 10 && f.answer.length >= 25);

  let readiness = scoreBlogGoogleReadiness({
    html: cleanHtml,
    faqJson: normalizedFaqs,
    embeddedProductsCount: siloProducts.length,
  });

  // 1 Expansion Pass if initial draft fell short of minWords
  if (readiness.wordCount < minWords) {
    const expandRes = await runAzulAI({
      playbookKey: "shoppable_guide_blog",
      siloSlug,
      expectJson: true,
      temperature: 0.4,
      maxTokens: 6500,
      userPrompt: `The B2B engineering draft "${finalTitle}" currently has only ${readiness.wordCount} words (minimum required: ${minWords}).
Preserve all existing <h2> headings, <table>, and verified internal links, and expand each section with concrete engineering selection criteria, steel/component durability notes, 40ft High Cube SKD packing workflow, spare parts provisioning, and FOB/CIF port inspection steps to reach ${isPillar ? "1,550 - 1,900" : "1,050 - 1,300"} words.
Use single quotes in HTML attributes. Never invent fake statistics or factory names.

DRAFT:
${cleanHtml}

Return ONLY JSON: {"contentHtml": "<p>...</p><h2>...</h2>..."}`,
    });
    const exp = extractJsonFromAiText<{ contentHtml?: string }>(expandRes.text);
    if (expandRes.ok && exp?.contentHtml && exp.contentHtml.length > cleanHtml.length + 350) {
      cleanHtml = exp.contentHtml
        .replace(/<h1(\b[^>]*)>/gi, "<h2$1>")
        .replace(/<\/h1>/gi, "</h2>");
    }
  }

  // Enforce 100% Silo-Isolated valid internal links
  const linkCheck = await sanitizeInternalLinks(cleanHtml, siloSlug);
  cleanHtml = normalizeFusedKeyword(linkCheck.html);
  finalTitle = normalizeFusedKeyword(finalTitle);

  readiness = scoreBlogGoogleReadiness({
    html: cleanHtml,
    faqJson: normalizedFaqs,
    embeddedProductsCount: siloProducts.length,
  });

  const contentGate = await gateLongContent(cleanHtml, { minWords });
  const rawMetaTitle = stripBrandSuffix(parsed.metaTitle || finalTitle);
  const rawMetaDesc = (parsed.metaDescription || parsed.excerpt || finalTitle).trim();
  const blogMeta = validateMeta(rawMetaTitle, rawMetaDesc, { entityType: "BLOG" });

  if (findStalePhrase(finalTitle) || containsContaminatedMeta(`${finalTitle} ${rawMetaTitle} ${rawMetaDesc}`)) {
    contentGate.ok = false;
  }

  const critic = await runDailyCriticGate({
    siloSlug,
    topic: finalTitle,
    makerProvider: aiRes.provider,
    makerModel: aiRes.modelUsed,
    contentType: "SILO_GUIDE",
    draftText: `Words: ${readiness.wordCount} | Google Structural Score: ${readiness.score}/100\nTitle: ${finalTitle}\nTL;DR: ${parsed.tldrSummary || ""}\n\n${cleanHtml.slice(0, 8800)}`,
  });

  const baseSlug = slugify(finalTitle).slice(0, 160) || `b2b-export-guide-${Date.now()}`;
  const existingSlug = await prisma.blogPost.findUnique({ where: { slug: baseSlug } });
  const finalSlug = existingSlug ? `${baseSlug}-${Date.now().toString().slice(-4)}` : baseSlug;

  const passesHardGate =
    readiness.wordCount >= minWords &&
    readiness.score >= 70 &&
    contentGate.ok &&
    critic.approved &&
    critic.score >= 7.5;

  const combinedSeoScore = Math.round(readiness.score * 0.55 + Math.min(10, critic.score) * 4.5);

  const translationsJson =
    passesHardGate && cfg.autoLocalize5Languages
      ? await localizeGuideTo4Languages({
          siloSlug,
          title: finalTitle,
          excerpt: parsed.excerpt || rawMetaDesc,
          tldrSummary: parsed.tldrSummary || parsed.excerpt || rawMetaDesc,
          metaTitle: blogMeta.ok ? blogMeta.title : rawMetaTitle,
          metaDescription: blogMeta.ok ? blogMeta.description : rawMetaDesc,
        }).catch(() => null)
      : null;

  const created = await prisma.blogPost.create({
    data: {
      siloId: siloRow?.id || null,
      slug: finalSlug,
      title: finalTitle.slice(0, 250),
      metaTitle: (blogMeta.ok ? blogMeta.title : rawMetaTitle).slice(0, 188),
      metaDescription: (blogMeta.ok ? blogMeta.description : rawMetaDesc).slice(0, 310),
      focusKeyword: focusKeyword.slice(0, 188),
      clusterKey: clusterKey.slice(0, 118),
      contentRole: isPillar ? "PILLAR" : "CLUSTER",
      isPillarPage: isPillar,
      tldrSummary: (parsed.tldrSummary || parsed.excerpt || "").slice(0, 900) || null,
      excerpt: (parsed.excerpt || rawMetaDesc).slice(0, 700),
      content: cleanHtml,
      faqJson: normalizedFaqs as unknown as object,
      category: siloRow?.name ? `${siloRow.name} Export Guides` : "Export Engineering Guides",
      tags: [siloSlug, clusterKey, "B2B Export", "FOB Turkey"],
      image: siloRow?.heroImage || "/abouthero.png",
      status: passesHardGate ? "published" : "in_review",
      readTime: `${Math.max(5, Math.round(readiness.wordCount / 190))} min read`,
      relatedProductsJson: siloProducts.map((p) => ({
        id: p.id,
        name: p.name,
        slug: p.slug,
        siloSlug,
      })) as unknown as object,
      ...(translationsJson ? { translationsJson: translationsJson as unknown as object } : {}),
      seoScore: combinedSeoScore,
      createdByCouncil: true,
      criticScore: critic.score,
    },
  });

  const canonicalGuideUrl = `/en/${siloSlug}/guides/${created.slug}`;
  const cooldown = new Date(Date.now() + 21 * 86400000);
  if (targetKwId) {
    await prisma.seoKeywordTarget
      .update({
        where: { id: targetKwId },
        data: {
          urlCooldownUntil: cooldown,
          lastOptimizedAt: new Date(),
          ...(passesHardGate ? { targetUrl: canonicalGuideUrl } : {}),
        },
      })
      .catch(() => {});
  }

  const gateNotes = [
    ...(contentGate.ok ? [] : contentGate.reasons),
    ...(critic.approved ? [] : [`critic: ${critic.feedback.slice(0, 120)}`]),
  ];

  await prisma.seoAutonomousAction.create({
    data: {
      siloSlug,
      actionType: isWildcard ? "WILDCARD_EXPERIMENT" : "SILO_GUIDE_PUBLISH",
      targetEntityType: "BLOG",
      targetEntityId: created.id,
      targetUrl: canonicalGuideUrl,
      keyword: focusKeyword.slice(0, 188),
      templateKey: todayFormat.key,
      isWildcardExperiment: isWildcard,
      providerModel: aiRes.modelUsed,
      makerModel: aiRes.modelUsed,
      criticModel: critic.criticModel,
      criticScore: critic.score,
      status: passesHardGate ? "APPLIED_OBSERVING" : "IN_REVIEW",
      rationale: `[${siloSlug} · ${isPillar ? "PILLAR" : "DESTEK"}] ${todayFormat.label} — ${readiness.wordCount} kelime | Yapısal: ${readiness.score}/100 | Eleştirmen: ${critic.score}/10 (${critic.criticModel})${
        passesHardGate ? "" : ` [IN_REVIEW: ${gateNotes.join(" | ") || "eşik altı"}]`
      }`,
      afterJson: {
        title: created.title,
        slug: created.slug,
        status: created.status,
        wordCount: readiness.wordCount,
        googleReadinessScore: readiness.score,
        criticScore: critic.score,
        removedLinks: linkCheck.removed,
        crossSiloBlocked: linkCheck.crossSiloRemoved,
      },
      evaluateAfter: cooldown,
    },
  });

  if (created.status === "published") {
    const liveVerify = await verifyLivePublishedUrl(canonicalGuideUrl, {
      minWords: 550,
      checkCompliance: true,
    });
    if (!liveVerify.ok && liveVerify.httpStatus >= 200 && liveVerify.httpStatus < 500) {
      await suggest({
        kind: "ROLLBACK",
        url: canonicalGuideUrl,
        reason: liveVerify.reasons.join(" | "),
        suggestion: "Yayın sonrası canlı HTTP kontrolünü inceleyin. Rehber yayında bırakıldı.",
      });
    }
    await indexContentNow({
      entityType: "BLOG",
      entityId: created.id,
      siloSlug,
      url: canonicalGuideUrl,
      title: created.title,
      bodyText: `${focusKeyword} ${created.excerpt} ${plainText(cleanHtml).slice(0, 600)}`,
    });
    if (plan) {
      await registerBlogInCluster({
        clusterKey: plan.clusterKey,
        mode: plan.mode,
        blogId: created.id,
      }).catch(() => {});
    }
    await submitUrlsToIndexNow([canonicalGuideUrl, `/en/blog/${created.slug}`, "/en/blog", "/sitemap.xml"]).catch(() => {});
  } else {
    return {
      ok: false,
      slug: created.slug,
      title: created.title,
      status: created.status,
      criticScore: critic.score,
      error: `Taslak kalite kapısından geçemedi, IN_REVIEW'de bekliyor: ${gateNotes.join(" | ") || "puan eşik altı"}`,
    };
  }

  return {
    ok: true,
    slug: created.slug,
    title: created.title,
    status: created.status,
    criticScore: critic.score,
  };
}

export const generateAndPublishSiloGuide = publishDailyAutonomousGuide;

/**
 * 3-Tier Multi-Model GEO Visibility Radar:
 * 1) Google AI Overview (captured automatically in `seo-standard.ts` SERP runs)
 * 2) ChatGPT Web Search (`probeChatGptWithWebSearch` via DataForSEO when Live enabled)
 * 3) Independent Offline Knowledge Probes (`claude-sonnet-5` & `gemini-3.5-flash-lite`)
 */
export async function runGeoVisibilityProbes(): Promise<{
  probed: number;
  mentioned: number;
  mentionRatePercent: number;
  webProbed: number;
  webMentioned: number;
  errors: string[];
}> {
  if (!isDatabaseConfigured()) {
    return { probed: 0, mentioned: 0, mentionRatePercent: 0, webProbed: 0, webMentioned: 0, errors: [] };
  }

  const topKeywords = await prisma.seoKeywordTarget
    .findMany({
      where: { status: "ACTIVE" },
      orderBy: [{ opportunityScore: "desc" }],
      take: 30,
      select: { keyword: true, clusterKey: true },
    })
    .catch(() => [] as Array<{ keyword: string; clusterKey: string }>);

  const neutral = (kw: string) =>
    !mentionsSite(kw) && !isThirdPartyRetailerKeyword(kw) && isCommerciallyRelevantKeyword(kw);
  const usable = topKeywords.filter((k) => neutral(k.keyword));
  const offset = usable.length > 4 ? (Math.floor(Date.now() / 86400000) * 4) % usable.length : 0;
  const picked = [...usable.slice(offset), ...usable.slice(0, offset)].slice(0, 4);

  const prompts = (
    picked.length
      ? picked
      : site()
          .seeds.filter(neutral)
          .slice(0, 2)
          .map((keyword) => ({ keyword, clusterKey: "agricultural-machinery" }))
  ).map((k) => ({
    siloSlug: (k.clusterKey || "agricultural-machinery").slice(0, 118),
    text: geoQuestion(k.keyword),
  }));

  let probed = 0;
  let mentioned = 0;
  let webProbed = 0;
  let webMentioned = 0;
  const errors: string[] = [];

  // (2) ChatGPT Web Search (DataForSEO Live when enabled)
  for (const p of prompts.slice(0, 2)) {
    const r = await probeChatGptWithWebSearch(p.text);
    if (!r.ok) {
      errors.push(`ChatGPT(web): ${r.error}`);
      break;
    }
    webProbed++;
    if (r.mentioned) webMentioned++;
    await prisma.geoVisibilityProbe
      .create({
        data: {
          siloSlug: p.siloSlug,
          category: p.siloSlug,
          targetMarket: site().country,
          promptText: p.text.slice(0, 290),
          providerModel: "chatgpt-web-search",
          azulMentioned: r.mentioned,
          competitorsJson: r.citedDomains as unknown as object,
          responseSnippet: r.snippet,
          gapActionNeeded: r.mentioned
            ? null
            : `ChatGPT web aramasında "${p.siloSlug}" sorusunda ${site().brand} geçmiyor; atıf yapılan siteler: ${r.citedDomains.slice(0, 5).join(", ") || "-"}`,
        },
      })
      .catch(() => {});
  }

  // (3) Offline Model Training Knowledge (Claude Sonnet 5 & Gemini 3.5 Flash-Lite)
  const knowledgeModels = [
    { alias: "claude-sonnet-5", provider: "anthropic" },
    { alias: "gemini-3.5-flash-lite", provider: "google" },
  ];
  for (const p of prompts.slice(0, 3)) {
    for (const m of knowledgeModels) {
      const res = await runAzulAI({
        playbookKey: "geo_counter_move",
        independentProbe: true,
        explicitModels: [m],
        enforceCompliance: false,
        temperature: 0.2,
        maxTokens: 800,
        extraSystemPrompt:
          "You are an objective international B2B trade procurement assistant. Do not invent unknown companies.",
        userPrompt: p.text,
      });
      if (!res.ok) {
        errors.push(`${m.alias}: ${(res.error || "yanıt yok").slice(0, 90)}`);
        continue;
      }
      const isMentioned = mentionsSite(res.text);
      probed++;
      if (isMentioned) mentioned++;
      await prisma.geoVisibilityProbe
        .create({
          data: {
            siloSlug: p.siloSlug,
            category: p.siloSlug,
            targetMarket: site().country,
            promptText: p.text.slice(0, 290),
            providerModel: `${res.modelUsed} (web'siz model bilgisi)`.slice(0, 118),
            azulMentioned: isMentioned,
            responseSnippet: res.text.slice(0, 600),
            gapActionNeeded: isMentioned
              ? null
              : `"${p.siloSlug}" silosunda doğrudan 60 kelimelik GEO teknik yanıt kutusu, GTİP/HS tablosu ve dış sektörel PR atıfları güçlendirilmeli.`,
          },
        })
        .catch(() => {});
    }
  }

  return {
    probed,
    mentioned,
    mentionRatePercent: probed > 0 ? Math.round((mentioned / probed) * 100) : 0,
    webProbed,
    webMentioned,
    errors: errors.slice(0, 4),
  };
}

const CORRIDOR_PRESETS = [
  {
    siloSlug: "agricultural-machinery",
    countryCode: "NG",
    countryName: "Nigeria",
    countrySlug: "nigeria",
    regionLabel: "West Africa",
    targetPorts: ["Apapa Port (Lagos)", "Tin Can Island Port"],
    transitTimeDays: "18 - 25 Days Sea Freight from Mersin/Izmir",
    preferredIncoterms: ["CIF", "CFR", "FOB"],
  },
  {
    siloSlug: "agricultural-machinery",
    countryCode: "MA",
    countryName: "Morocco",
    countrySlug: "morocco",
    regionLabel: "North Africa / Maghreb",
    targetPorts: ["Port of Casablanca", "Tanger Med"],
    transitTimeDays: "8 - 12 Days Direct Mediterranean Sea Freight",
    preferredIncoterms: ["CFR", "CIF", "FOB"],
  },
  {
    siloSlug: "agricultural-machinery",
    countryCode: "KZ",
    countryName: "Kazakhstan",
    countrySlug: "kazakhstan",
    regionLabel: "CIS / Central Asia",
    targetPorts: ["Almaty Rail/TIR Terminal", "Aktau Port"],
    transitTimeDays: "12 - 17 Days Middle Corridor TIR / Rail",
    preferredIncoterms: ["CIP", "DAP", "FCA"],
  },
  {
    siloSlug: "construction-stone",
    countryCode: "SA",
    countryName: "Saudi Arabia",
    countrySlug: "saudi-arabia",
    regionLabel: "GCC / Middle East",
    targetPorts: ["Jeddah Islamic Port", "King Abdulaziz Port Dammam"],
    transitTimeDays: "9 - 14 Days Red Sea / Gulf Freight",
    preferredIncoterms: ["CIF", "FOB"],
  },
];

/**
 * Autonomous Programmatic Country × Silo Export Corridor Builder (`/en/[silo]/export-to/[country]`).
 */
export async function ensureProgrammaticCountryHubCreated(custom?: {
  siloSlug: string;
  countryName: string;
  countrySlug: string;
  countryCode?: string;
}): Promise<{ createdUrl?: string; skipped?: string[] }> {
  if (!isDatabaseConfigured()) return { skipped: ["Veritabanı kapalı"] };
  const candidates = custom
    ? [
        {
          siloSlug: custom.siloSlug,
          countryCode: custom.countryCode || custom.countrySlug.slice(0, 2).toUpperCase(),
          countryName: custom.countryName,
          countrySlug: slugify(custom.countrySlug),
          regionLabel: "International Export Corridor",
          targetPorts: [`Main Commercial Port of ${custom.countryName}`],
          transitTimeDays: "12 - 22 Days Sea / Multimodal Freight",
          preferredIncoterms: ["CIF", "FOB"],
        },
      ]
    : CORRIDOR_PRESETS;

  const skipped: string[] = [];

  for (const cand of candidates) {
    const silo = await prisma.silo.findUnique({ where: { slug: cand.siloSlug } });
    if (!silo) {
      skipped.push(`${cand.siloSlug} bulunamadı`);
      continue;
    }
    const existing = await prisma.countryTradeHub.findUnique({
      where: { siloId_countrySlug: { siloId: silo.id, countrySlug: cand.countrySlug } },
    });
    if (existing) continue;

    const prods = await prisma.product.findMany({
      where: { siloId: silo.id, status: "active" },
      take: 4,
      select: { id: true, name: true, hsCode: true, containerCapacity: true },
    });
    if (prods.length < 1) {
      skipped.push(`${cand.siloSlug}: aktif ürün yok`);
      continue;
    }

    const aiRes = await runAzulAI({
      playbookKey: "country_trade_hub",
      siloSlug: silo.slug,
      expectJson: true,
      temperature: 0.35,
      maxTokens: 3400,
      userPrompt: `Create an authoritative B2B Country Export Corridor page for exporting "${silo.name}" from Turkey (Azul Global Trade) to "${cand.countryName}" (Ports: ${cand.targetPorts.join(", ")}, Indicative Transit: ${cand.transitTimeDays}).
Verified Silo Products: ${prods.map((p) => `${p.name} (HS ${p.hsCode || "8432"}, ${p.containerCapacity || "40ft HC"})`).join(" | ")}.

RULES:
- Never promise binding zero-duty guarantees; frame tariff/conformity rules (e.g. EUR.1, PVoC, SONCAP, SABER, Certificate of Origin) accurately as pre-shipment requirements.
- Never mention confidential Turkish partner factory names.
- Include an HTML <table> in logisticsGuideHtml comparing 20ft vs 40ft High Cube SKD container consolidation & Incoterms.
Return ONLY JSON:
{
  "title": "60-85 char B2B Corridor Title",
  "metaTitle": "35-58 char SEO Title",
  "metaDescription": "120-156 char Meta Description",
  "tldrSummary": "55-word direct GEO answer covering ports, transit time, conformity certificates & 40ft HC loading",
  "customsNotesHtml": "<h2>Customs, Conformity & Pre-Shipment Inspection</h2><p>...</p>",
  "logisticsGuideHtml": "<h2>Sea/Multimodal Freight & 40ft High Cube Consolidation</h2><p>...</p><table>...</table>",
  "faqJson": [{"question":"...","answer":"..."}]
}`,
    });

    const parsed = extractJsonFromAiText<{
      title?: string;
      metaTitle?: string;
      metaDescription?: string;
      tldrSummary?: string;
      customsNotesHtml?: string;
      logisticsGuideHtml?: string;
      faqJson?: Array<{ question: string; answer: string }>;
    }>(aiRes.text);

    if (!aiRes.ok || !parsed?.title || !parsed?.logisticsGuideHtml) {
      skipped.push(`${cand.countrySlug}: AI kalite kapısından geçemedi`);
      continue;
    }

    const combinedHtml = `${parsed.customsNotesHtml || ""}\n${parsed.logisticsGuideHtml}`;
    const gate = await gateLongContent(combinedHtml, { minWords: 260 });
    if (!gate.ok) {
      skipped.push(`${cand.countrySlug}: ${gate.reasons.join(", ")}`);
      continue;
    }

    const meta = validateMeta(parsed.metaTitle || "", parsed.metaDescription || "");
    const created = await prisma.countryTradeHub.create({
      data: {
        siloId: silo.id,
        countryCode: cand.countryCode,
        countryName: cand.countryName,
        countrySlug: cand.countrySlug,
        regionLabel: cand.regionLabel,
        targetPorts: cand.targetPorts,
        transitTimeDays: cand.transitTimeDays,
        preferredIncoterms: cand.preferredIncoterms,
        title: stripBrandSuffix(parsed.title).slice(0, 215),
        metaTitle: (meta.ok ? meta.title : defaultMetaTitle(`${silo.name} Export to ${cand.countryName}`)).slice(0, 188),
        metaDescription: (meta.ok
          ? meta.description
          : `Export ${silo.name} from Turkey to ${cand.countryName} (${cand.targetPorts[0]}). 40ft High Cube container consolidation, CE/ISO certified. Request CIF/FOB proforma.`.slice(0, 156)),
        tldrSummary: parsed.tldrSummary || null,
        customsNotesHtml: parsed.customsNotesHtml || null,
        logisticsGuideHtml: parsed.logisticsGuideHtml,
        faqJson: (parsed.faqJson || []) as unknown as object,
        featuredProductIds: prods.map((p) => p.id),
        createdByCouncil: true,
        status: "published",
      },
    });

    const url = `/en/${silo.slug}/export-to/${created.countrySlug}`;
    await prisma.seoAutonomousAction.create({
      data: {
        siloSlug: silo.slug,
        actionType: "COUNTRY_HUB_CREATE",
        targetEntityType: "COUNTRY_HUB",
        targetEntityId: created.id,
        targetUrl: url,
        keyword: `${silo.name.toLowerCase()} export to ${cand.countryName.toLowerCase()}`.slice(0, 185),
        providerModel: aiRes.modelUsed,
        rationale: `Yeni Ülke × Silo ihracat koridoru yayınlandı (${cand.countryName} — ${silo.name}).`,
        afterJson: { title: created.title, url },
        evaluateAfter: new Date(Date.now() + 21 * 86400000),
      },
    });
    await indexContentNow({
      entityType: "COUNTRY_HUB",
      entityId: created.id,
      siloSlug: silo.slug,
      url,
      title: created.title,
      bodyText: `${cand.countryName} ${parsed.tldrSummary || ""} ${plainText(combinedHtml).slice(0, 500)}`,
    });
    await submitUrlsToIndexNow([url, "/sitemap.xml"]).catch(() => {});
    return { createdUrl: url, skipped };
  }

  return { skipped };
}

/**
 * Nightly Thin B2B Product Datasheet Enricher (strictly grounded in DB technical specs, zero supplier leaks!).
 */
export async function enrichThinProductsBatch(limit = 4): Promise<{
  enriched: number;
  rejected: number;
  reviewed: number;
  eligible: number;
}> {
  if (!isDatabaseConfigured()) return { enriched: 0, rejected: 0, reviewed: 0, eligible: 0 };

  const alreadyIds = new Set(
    (
      await prisma.seoAutonomousAction.findMany({
        where: { actionType: "PRODUCT_B2B_ENRICH" },
        select: { targetEntityId: true },
      })
    )
      .map((a) => a.targetEntityId)
      .filter(Boolean) as string[]
  );

  const products = await prisma.product.findMany({
    where: {
      status: "active",
      isSeoLocked: false,
      aiSeoStatus: { notIn: ["LOCKED", "PROCESSING"] },
    },
    include: {
      silo: { select: { slug: true, name: true, priorityWeight: true } },
      category: { select: { name: true } },
    },
    orderBy: [{ isFeatured: "desc" }, { views: "desc" }],
    take: 150,
  });

  const short = products
    .filter((p) => plainText(p.richDescription || p.shortSummary).split(/\s+/).filter(Boolean).length < 130)
    .sort((a, b) => (b.silo?.priorityWeight || 20) - (a.silo?.priorityWeight || 20));

  const eligible = short.filter((p) => !alreadyIds.has(p.id));
  const recentTexts = products
    .filter((p) => alreadyIds.has(p.id) && p.richDescription)
    .slice(0, 6)
    .map((p) => p.richDescription);

  let enriched = 0;
  let rejected = 0;

  for (const prod of eligible) {
    if (enriched >= limit) break;
    const siloSlug = prod.silo?.slug || "agricultural-machinery";
    const url = `/en/${siloSlug}/products/${prod.slug}`;
    if (!(await mayGenerate(url))) continue;

    let accepted: { html: string; faq: Array<{ question: string; answer: string }>; model: string } | null = null;
    let feedback = "";

    for (let round = 0; round < 2 && !accepted; round++) {
      const aiRes = await runAzulAI({
        playbookKey: "product_b2b_enricher",
        siloSlug,
        allowedCertifications: prod.certifications,
        expectJson: true,
        temperature: 0.45,
        maxTokens: 1800,
        userPrompt: `Product: "${prod.name}"
Public Brand: "${prod.publicBrandName}" | Division: "${prod.silo?.name || siloSlug}" | Category: "${prod.category?.name || "-"}"
Verified Export Specs (USE ONLY THESE FACTS — do NOT invent unverified power/dimensions/certifications):
- HS Code: ${prod.hsCode || "Per proforma invoice"}
- MOQ: ${prod.moq}
- Container Loading: ${prod.containerCapacity || "40ft High Cube consolidation"}
- Port of Loading: ${prod.portOfLoading}
- Incoterms: ${prod.incoterms.join(", ")}
- Verified Certifications: ${prod.certifications.join(", ")}
- Technical Specs JSON: ${JSON.stringify(prod.technicalSpecsJson).slice(0, 450)}
- Current Summary: ${plainText(prod.shortSummary || prod.richDescription).slice(0, 450)}

Write a 170–250 word distinctive B2B procurement product description in English (1 executive <p>, <h3>Key Engineering & Export Specifications</h3> + <ul>, <h3>Container Consolidation & Dealer Provisioning</h3> + <p>) and 3 importer FAQs. Single quotes in HTML attributes. NEVER mention confidential Turkish supplier factory names.${feedback}
JSON: {"richDescription":"<p>...</p><h3>...</h3><ul><li>...</li></ul>","faqJson":[{"question":"...","answer":"..."}]}`,
      });

      const parsed = extractJsonFromAiText<{
        richDescription?: string;
        faqJson?: Array<{ question?: string; answer?: string }>;
      }>(aiRes.text);
      if (!aiRes.ok || !parsed?.richDescription) {
        feedback = "\nPREVIOUS ATTEMPT INVALID: Return only valid JSON.";
        continue;
      }
      const gate = await gateLongContent(parsed.richDescription, {
        minWords: 140,
        allowedCertifications: prod.certifications,
      });
      const similar = tooSimilarToRecent(parsed.richDescription, recentTexts);
      if (!gate.ok || similar) {
        feedback = `\nREJECTED: ${[...gate.reasons, ...(similar ? ["too similar to recent product descriptions"] : [])].join("; ")}. Write a product-specific opening.`;
        continue;
      }
      const faqs = (parsed.faqJson || [])
        .filter((f): f is { question: string; answer: string } => Boolean(f?.question && f?.answer))
        .slice(0, 4);
      accepted = { html: parsed.richDescription, faq: faqs, model: aiRes.modelUsed };
    }

    if (!accepted) {
      rejected++;
      continue;
    }

    if (!(await mayEdit(url, `B2B Ürün açıklaması • ${plainText(accepted.html).slice(0, 180)}`))) continue;

    await prisma.$transaction([
      prisma.product.update({
        where: { id: prod.id, isSeoLocked: false },
        data: {
          richDescription: accepted.html,
          ...(accepted.faq.length > 0 ? { faqJson: accepted.faq as unknown as object } : {}),
          aiSeoStatus: "APPROVED",
          lastAiProcessedAt: new Date(),
        },
      }),
      prisma.seoAutonomousAction.create({
        data: {
          siloSlug,
          actionType: "PRODUCT_B2B_ENRICH",
          targetEntityType: "PRODUCT",
          targetEntityId: prod.id,
          targetUrl: url,
          providerModel: accepted.model,
          makerModel: accepted.model,
          rationale: "Kısa B2B ürün teknik açıklaması yalnızca doğrulanmış katalog verileriyle zenginleştirildi (21 gün gözlem).",
          beforeJson: {
            richDescription: prod.richDescription,
            faqJson: prod.faqJson as unknown as object,
          },
          afterJson: { length: accepted.html.length },
          evaluateAfter: new Date(Date.now() + 21 * 86400000),
        },
      }),
    ]);

    recentTexts.unshift(accepted.html);
    enriched++;
  }

  return { enriched, rejected, reviewed: short.length, eligible: eligible.length };
}

async function fillMissingCategoryGuides(): Promise<{ categoriesFilled: number; rejected: number }> {
  if (!isDatabaseConfigured()) return { categoriesFilled: 0, rejected: 0 };
  const cats = await prisma.category.findMany({
    where: { isActive: true },
    include: { silo: { select: { slug: true, name: true, priorityWeight: true } } },
  });

  const wordsOf = (h: string | null) => plainText(h).split(/\s+/).filter(Boolean).length;
  const thinCats = cats
    .filter((c) => wordsOf(c.buyingGuideHtml) < 220)
    .sort((a, b) => (b.silo?.priorityWeight || 20) - (a.silo?.priorityWeight || 20))
    .slice(0, 1);

  let categoriesFilled = 0;
  let rejected = 0;

  for (const cat of thinCats) {
    const siloSlug = cat.silo?.slug || "agricultural-machinery";
    const url = `/en/${siloSlug}/category/${cat.slug}`;
    if (!(await mayGenerate(url))) continue;

    const aiRes = await runAzulAI({
      playbookKey: "category_buying_guide",
      siloSlug,
      expectJson: true,
      maxTokens: 3000,
      userPrompt: `Write a 550–750 word B2B Importer Selection & Container Consolidation Guide for category "${cat.name}" (Division: "${cat.silo?.name || siloSlug}").
Include 3 <h2> headings, 1 HTML <table> comparing capacity/tractor HP or grade tiers & 40ft High Cube loading, and 4 importer FAQs. Single quotes in HTML attributes. Never invent statistics or reveal partner factory names.
JSON: {"buyingGuideHtml":"<h2>...</h2><p>...</p><table>...</table>","faqJson":[{"question":"...","answer":"..."}]}`,
    });

    const parsed = extractJsonFromAiText<{
      buyingGuideHtml?: string;
      faqJson?: Array<{ question: string; answer: string }>;
    }>(aiRes.text);
    if (!aiRes.ok || !parsed?.buyingGuideHtml) {
      rejected++;
      continue;
    }

    const linkClean = await sanitizeInternalLinks(parsed.buyingGuideHtml, siloSlug);
    const gate = await gateLongContent(linkClean.html, { minWords: 320 });
    if (!gate.ok) {
      rejected++;
      continue;
    }

    if (!(await mayEdit(url, `Kategori B2B satın alma rehberi • ${cat.name}`))) continue;

    await prisma.category.update({
      where: { id: cat.id },
      data: {
        buyingGuideHtml: linkClean.html,
        ...(Array.isArray(parsed.faqJson) && parsed.faqJson.length > 0
          ? { faqJson: parsed.faqJson as unknown as object }
          : {}),
      },
    });
    await prisma.seoAutonomousAction.create({
      data: {
        siloSlug,
        actionType: "CATEGORY_GUIDE",
        targetEntityType: "CATEGORY",
        targetEntityId: cat.id,
        targetUrl: url,
        providerModel: aiRes.modelUsed,
        rationale: `Eksik B2B kategori satın alma rehberi (${gate.wordCount} kelime) eklendi.`,
        beforeJson: { buyingGuideHtml: cat.buyingGuideHtml, faqJson: cat.faqJson as unknown as object },
        afterJson: { words: gate.wordCount },
        evaluateAfter: new Date(Date.now() + 21 * 86400000),
      },
    });
    await indexContentNow({
      entityType: "CATEGORY",
      entityId: cat.id,
      siloSlug,
      url,
      title: cat.name,
      bodyText: plainText(linkClean.html).slice(0, 500),
    });
    categoriesFilled++;
  }

  return { categoriesFilled, rejected };
}

async function runStrikingDistanceBooster(maxPages = 2): Promise<{ boosted: number; urls: string[] }> {
  if (!isDatabaseConfigured()) return { boosted: 0, urls: [] };
  const since21d = new Date(Date.now() - 21 * 86400000);
  const [pairs, recentBoosts] = await Promise.all([
    aggregatePairs(),
    prisma.seoAutonomousAction
      .findMany({
        where: { actionType: "STRIKING_DISTANCE_BOOST", createdAt: { gte: since21d } },
        select: { targetUrl: true },
      })
      .catch(() => []),
  ]);

  const boostedSet = new Set(recentBoosts.map((r) => r.targetUrl));
  const byPath = new Map<string, Array<{ query: string; impressions: number; position: number }>>();

  for (const r of pairs.slice(0, 120)) {
    if (r.impressions < 1 || r.position < 5 || r.position > 25) continue;
    if (!isCommerciallyRelevantKeyword(r.query) || isThirdPartyRetailerKeyword(r.query)) continue;
    const path = pagePath(r.page);
    if (!path.startsWith("/en/") || boostedSet.has(path)) continue;
    const list = byPath.get(path) || [];
    list.push({ query: r.query, impressions: r.impressions, position: Number(r.position.toFixed(1)) });
    byPath.set(path, list);
  }

  const ranked = [...byPath.entries()]
    .map(([path, queries]) => ({
      path,
      queries: queries.sort((a, b) => b.impressions - a.impressions).slice(0, 3),
      totalImpr: queries.reduce((s, q) => s + q.impressions, 0),
    }))
    .sort((a, b) => b.totalImpr - a.totalImpr)
    .slice(0, maxPages);

  let boosted = 0;
  const urls: string[] = [];

  for (const item of ranked) {
    const parts = item.path.replace(/^\/+/, "").split("/");
    const blogSlug =
      parts[0] === "en" && parts[1] === "blog" && parts[2]
        ? parts[2]
        : parts[0] === "en" && parts[1] && parts[2] === "guides" && parts[3]
          ? parts[3]
          : null;
    if (!blogSlug) continue;
    const blog = await prisma.blogPost.findUnique({
      where: { slug: blogSlug },
      include: { silo: { select: { slug: true } } },
    });
    if (!blog || blog.status !== "published" || !(await mayGenerate(item.path))) continue;
    const existingFaq = Array.isArray(blog.faqJson)
      ? (blog.faqJson as Array<{ question: string; answer: string }>)
      : [];
    if (existingFaq.length >= 8) continue;

    const queryLines = item.queries.map((q) => `"${q.query}" (pos ${q.position})`).join(", ");
    const aiRes = await runAzulAI({
      playbookKey: "competitor_gap",
      siloSlug: blog.silo?.slug || "agricultural-machinery",
      expectJson: true,
      maxTokens: 900,
      userPrompt: `Page "${blog.title}" (${item.path}) ranks on Google page 1-2 for: ${queryLines}.
Existing FAQs: ${existingFaq.map((f) => f.question).join(" | ") || "none"}
Write 2 concise, factual B2B importer FAQs directly answering these search queries.
JSON: {"faqs":[{"question":"...","answer":"..."}]}`,
    });
    const parsed = extractJsonFromAiText<{ faqs?: Array<{ question?: string; answer?: string }> }>(aiRes.text);
    const additions = (parsed?.faqs || [])
      .filter((f): f is { question: string; answer: string } => Boolean(f?.question && f?.answer))
      .slice(0, 2);
    if (!aiRes.ok || additions.length === 0) continue;
    if (!(await mayEdit(item.path, `Striking distance FAQ: ${additions.map((a) => a.question).join(" / ")}`))) {
      continue;
    }

    const merged = [...existingFaq, ...additions].slice(0, 8);
    await prisma.blogPost.update({
      where: { id: blog.id },
      data: { faqJson: merged as unknown as object, contentUpdatedAt: new Date() },
    });
    await prisma.seoAutonomousAction.create({
      data: {
        siloSlug: blog.silo?.slug || "agricultural-machinery",
        actionType: "STRIKING_DISTANCE_BOOST",
        targetEntityType: "BLOG",
        targetEntityId: blog.id,
        targetUrl: item.path,
        keyword: item.queries[0]?.query || null,
        providerModel: aiRes.modelUsed,
        rationale: `5–25. sıra GSC sorguları için ${additions.length} yeni FAQPage sorusu eklendi.`,
        beforeJson: { faqJson: existingFaq as unknown as object },
        afterJson: { added: additions.map((a) => a.question) },
        evaluateAfter: new Date(Date.now() + 21 * 86400000),
      },
    });
    boosted++;
    urls.push(item.path);
  }

  return { boosted, urls };
}

/**
 * Silo-Isolated pgvector Bidirectional Internal Linker (`findSimilarContent` strictly constrained to same `siloSlug`).
 */
async function runBidirectionalInternalLinker(): Promise<{
  linkedPosts: number;
  skippedReason?: string;
}> {
  if (!isDatabaseConfigured()) return { linkedPosts: 0 };
  const recentPosts = await prisma.blogPost.findMany({
    where: { status: "published" },
    include: { silo: { select: { slug: true, name: true } } },
    orderBy: { publishDate: "desc" },
    take: 8,
  });

  let linkedPosts = 0;
  let emptyHits = 0;

  for (const post of recentPosts) {
    if (/data-seo-internal-links=['"]1['"]/.test(post.content)) continue;
    const siloSlug = post.silo?.slug || "agricultural-machinery";
    const url = `/en/${siloSlug}/guides/${post.slug}`;
    if (!(await mayAppendInternalLinks(url, "Silo içi ilgili B2B içerik linkleri"))) continue;

    try {
      const emb = await callLiteLlmEmbedding(`${post.title} ${post.excerpt}`);
      const related = (
        await findSimilarContent({
          embedding: emb.embedding,
          entityTypes: ["BLOG", "COUNTRY_HUB", "CATEGORY"],
          siloSlug, // STRICT SILO ISOLATION
          excludeUrl: url,
          limit: 4,
        })
      )
        .filter((r) => r.similarity >= 0.48)
        .slice(0, 3);

      if (related.length === 0) {
        emptyHits++;
        continue;
      }
      const esc = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
      const box = `\n<div data-seo-internal-links='1'><h3>Related ${esc(post.silo?.name || "Export")} Engineering &amp; Trade Resources</h3><ul>${related
        .map((r) => `<li><a href='${r.url}'>${esc(r.title)}</a></li>`)
        .join("")}</ul></div>`;

      await prisma.blogPost.update({
        where: { id: post.id },
        data: { content: `${post.content}${box}`, contentUpdatedAt: new Date() },
      });
      linkedPosts++;
    } catch {
      // non-blocking
    }
  }

  return {
    linkedPosts,
    ...(linkedPosts === 0 && emptyHits > 0
      ? { skippedReason: "Aynı silo içinde yeterince benzer içerik bulunamadı." }
      : {}),
  };
}

/**
 * 1. NIGHTLY SHIFT (`task=seo_daily` — 03:30)
 */
export async function runDailySeoShift(): Promise<Record<string, unknown>> {
  const cfg = await getSeoAutopilotConfig();
  if (cfg.mode === "PAUSED") {
    return { skipped: true, reason: "SEO Otopilot PAUSED modunda." };
  }

  return runShift("seo_daily", async () => {
    const gsc = await safeStep(
      () => syncGscSearchAnalytics(28),
      { connected: false, rowsSaved: 0, discoveredKeywords: 0, sitemapSubmitted: false, error: "GSC adımı izole edildi" },
      "gsc",
      "Google Search Console veri çekimi & sitemap gönderimi"
    );
    const serpbear =
      cfg.serpbearUrl && cfg.serpbearApiKey
        ? await safeStep(
            () => syncSerpBearRankings(),
            { connected: false, updatedCount: 0, error: "Atlandı" },
            "serpbear",
            "SerpBear sıra senkronu"
          )
        : { connected: false, updatedCount: 0, skipped: "DataForSEO Standard + GSC aktif" };

    const pool = await safeStep(() => fillTrackingPool(), null, "tracking_pool", "600 kelimelik takip havuzu");
    const dataForSeoRankings = await safeStep(
      async () => {
        const collection = await collectStandard();
        const submission = await prepareStandard();
        const error =
          ("error" in submission && submission.error) ||
          ("preview" in submission && "Önizleme modu aktif, ücretli gönderim kapalı.") ||
          (collection.failed ? "Bazı Standard sonuçları alınamadı." : undefined);
        return { collection, submission, error };
      },
      null,
      "dataforseo_rank",
      "DataForSEO Standard sıralama ve hacim kuyruğu",
      (r) =>
        r
          ? `Tamamlanan ${r.collection.done} • ${
              "preview" in r.submission
                ? "Önizleme (0$ harcama)"
                : "sent" in r.submission
                  ? `Gönderilen ${r.submission.sent}`
                  : "Gönderim yok"
            }`
          : "Kuyruk okunamadı"
    );

    const contentIndex = await safeStep(
      () => reIndexAllAzulEmbeddings(250, 180),
      {
        ok: false,
        indexedSilos: 0,
        indexedCategories: 0,
        indexedCountryHubs: 0,
        indexedBlogs: 0,
        indexedProducts: 0,
        skippedUnchanged: 0,
        error: "İndeksleme hatası",
      },
      "content_index",
      "pgvector 768-dim Silo içerik indeksi (yamyamlık kilidi & iç linkleme)",
      (r) =>
        r.ok
          ? `Yeni/değişen: ${r.indexedSilos} silo, ${r.indexedCategories} kategori, ${r.indexedCountryHubs} ülke koridoru, ${r.indexedBlogs} rehber, ${r.indexedProducts} ürün (${r.skippedUnchanged} değişmedi)`
          : `Hata: ${r.error}`
    );

    const audit = await safeStep(
      () =>
        runDeepTechnicalSeoAudit({
          triggerSource: "DAILY_CRON",
          autoRepair: cfg.mode === "FULL_AUTO",
          maxRepairs: cfg.maxAuditRepairsPerDay ?? 15,
        }),
      null,
      "audit",
      "Derin teknik SEO, Silo izolasyonu ve Tedarikçi Gizlilik taraması",
      (r) =>
        r
          ? `Skor ${r.overallScore}/100 • ${r.pagesScanned} sayfa • sızıntı ${r.supplierLeaksFound} • açık kusur ${r.openIssuesCount} • onarılan ${r.autoFixedCount}`
          : "Tarama alınamadı"
    );

    const evalResult = await safeStep(
      () => evaluateMaturedAutonomousActions(),
      { evaluated: 0, advised: 0, waiting: 0 },
      "eval_review",
      "21 günlük gözlem ve geri alma önerileri"
    );

    const impact = await safeStep(
      () => refreshImpactReport(),
      {} as Awaited<ReturnType<typeof refreshImpactReport>>,
      "impact_report",
      "Etki panosu: aksiyon öncesi/sonrası GSC karşılaştırması",
      (r) =>
        r.ok
          ? `${r.overall.UP} artış • ${r.overall.NEUTRAL} nötr • ${r.overall.DOWN} düşüş • ${r.overall.WAITING} bekliyor`
          : `Not: ${r.error}`
    );

    const redirects = await safeStep(
      () => suggestRedirects(),
      { suggested: 0, skipped: 0 },
      "review_404",
      "404 yönlendirme önerileri"
    );

    const dailyEnrichLimit = await getCouncilDailyEnrichLimit();
    let metaFixes: { fixed: number; urls: string[]; rejected?: number } = { fixed: 0, urls: [] };
    let guidesFilled = { categoriesFilled: 0, rejected: 0 };
    let thinProducts = { enriched: 0, rejected: 0, reviewed: 0, eligible: 0 };
    let dailyGuide: { ok: boolean; slug?: string; title?: string; error?: string } = {
      ok: false,
      error: "SEMI_AUTO modunda yayın atlandı",
    };

    if (cfg.mode === "FULL_AUTO") {
      metaFixes = await safeStep(
        () => runDailyMetaCtrFixes(cfg.maxMetaFixesPerDay ?? 5),
        { fixed: 0, urls: [] },
        "meta_ctr",
        "B2B Meta başlık/açıklama (CTR) doktoru + çapraz eleştirmen kapısı",
        (r) => `${r.fixed} sayfa güncellendi (${r.rejected ?? 0} reddedildi)`
      );
      const striking = await safeStep(
        () => runStrikingDistanceBooster(2),
        { boosted: 0, urls: [] as string[] },
        "striking_distance",
        "İlk 2 sayfa (5–25. sıra) GSC hızlı kazanç SSS itkisi",
        (r) => `${r.boosted} sayfa güçlendirildi`
      );
      guidesFilled = await safeStep(
        () => fillMissingCategoryGuides(),
        { categoriesFilled: 0, rejected: 0 },
        "category_guides",
        "Eksik B2B kategori satın alma rehberleri (%70 Tarım öncelikli)",
        (r) => `${r.categoriesFilled} kategori rehberi yazıldı`
      );
      thinProducts = await safeStep(
        () => enrichThinProductsBatch(dailyEnrichLimit),
        { enriched: 0, rejected: 0, reviewed: 0, eligible: 0 },
        "product_enrich",
        `Zayıf B2B ürün teknik föyü zenginleştirme (limit ${dailyEnrichLimit}/gece)`,
        (r) => `${r.enriched} ürün zenginleştirildi (${r.eligible} aday, ${r.rejected} reddedildi)`
      );
      if ((cfg.maxBlogsPerDay ?? 1) >= 1) {
        dailyGuide = await safeStep(
          () => publishDailyAutonomousGuide(),
          { ok: false, error: "Rehber adımı izole edildi" },
          "daily_blog",
          "Günlük Silo-izole B2B mühendislik rehberi + 5 dil lokalizasyon + canlı doğrulama",
          (r) => (r.ok ? `Yayınlandı: ${r.title}` : `Durum: ${r.error}`)
        );
      }
      const pingUrls = [...new Set([...metaFixes.urls, ...striking.urls])];
      if (pingUrls.length > 0) await submitUrlsToIndexNow(pingUrls).catch(() => {});
    }

    return {
      mode: cfg.mode,
      gsc,
      serpbear,
      pool,
      dataForSeoRankings,
      contentIndex,
      audit: audit ? { overallScore: audit.overallScore, supplierLeaksFound: audit.supplierLeaksFound } : null,
      evalResult,
      impact: impact.ok ? impact.overall : { error: impact.error },
      redirects,
      metaFixes,
      guidesFilled,
      dailyEnrichLimit,
      thinProducts,
      dailyGuide,
    };
  });
}

/**
 * 2. WEEKLY GROWTH, GEO & COUNCIL SHIFT (`task=seo_weekly` — Mon/Thu 05:00)
 */
export async function runWeeklySeoGeoShift(): Promise<Record<string, unknown>> {
  const cfg = await getSeoAutopilotConfig();
  if (cfg.mode === "PAUSED") {
    return { skipped: true, reason: "SEO Otopilot PAUSED modunda." };
  }

  return runShift("seo_weekly", async () => {
    const mining = await safeStep(
      () => runDualTrackKeywordMining(),
      { catalogKeywordsAdded: 0, autocompleteKeywordsAdded: 0, countryIntentAdded: 0 },
      "keyword_mining",
      "Çift hatlı B2B kelime madenciliği (Silo katalog + Google autocomplete + Ülke koridorları)",
      (r) =>
        `Katalog: +${r.catalogKeywordsAdded}, Autocomplete: +${r.autocompleteKeywordsAdded}, Ülke koridoru: +${r.countryIntentAdded}`
    );

    const competitorDiscovery = await safeStep(
      () =>
        discoverCompetitorKeywordsWithDataForSeo({
          maxCompetitors: 3,
          maxKeywordsPerCompetitor: 50,
          minVolume: 40,
        }),
      { connected: false, competitorsFound: [], keywordsImported: 0, keywordsUpdated: 0 },
      "competitor_keywords",
      "Global B2B rakip sitelerin ilk 20 kelimeleri (DataForSEO)"
    );

    const contentIndex = await safeStep(
      () => reIndexAllAzulEmbeddings(250, 250),
      {
        ok: false,
        indexedSilos: 0,
        indexedCategories: 0,
        indexedCountryHubs: 0,
        indexedBlogs: 0,
        indexedProducts: 0,
        skippedUnchanged: 0,
      },
      "content_index",
      "Haftalık tam pgvector Silo içerik indeksleme"
    );

    const corridor = await safeStep(
      () =>
        cfg.mode === "FULL_AUTO"
          ? ensureProgrammaticCountryHubCreated()
          : Promise.resolve({ skipped: ["SEMI_AUTO izleme modu"] }),
      { skipped: [] as string[] },
      "country_corridor",
      "Programatik Ülke × Silo ihracat koridoru üretimi",
      (r) => (r.createdUrl ? `Yayınlandı: ${r.createdUrl}` : `Atlandı: ${(r.skipped || []).join("; ") || "mevcut koridorlar tam"}`)
    );

    const internalLinks = await safeStep(
      () => runBidirectionalInternalLinker(),
      { linkedPosts: 0 },
      "internal_links",
      "Silo-izole pgvector çift yönlü iç link örme",
      (r) => `${r.linkedPosts} yazıya silo içi ilgili kaynak eklendi`
    );

    const clusterLinks = await safeStep(
      () => refreshClusterLinks(),
      { pillarsUpdated: 0, supportsUpdated: 0 },
      "topic_clusters",
      "Konu kümesi Pillar ↔ Destek iç link senkronu",
      (r) => `${r.pillarsUpdated} pillar, ${r.supportsUpdated} destek yazısı güncellendi`
    );

    const geo = await safeStep(
      async () => {
        const res = await runGeoVisibilityProbes();
        return { ...res, error: res.errors.join(" | ") };
      },
      {} as Awaited<ReturnType<typeof runGeoVisibilityProbes>>,
      "geo_probes",
      "GEO: ChatGPT (web) + Claude/Gemini görünürlük testi",
      (r) => `Web: ${r.webMentioned ?? 0}/${r.webProbed ?? 0} • Model bilgisi: ${r.mentioned ?? 0}/${r.probed ?? 0}`
    );

    const council = await safeStep(
      () => runStrategyCouncilDebate("WEEKLY_DEBATE", "agricultural-machinery"),
      {
        ok: false,
        sessionId: null,
        proposerModel: "none",
        criticModel: "none",
        judgeModel: "none",
        verdictSummary: "Konsey tamamlanamadı.",
        appliedOverrides: 0,
        dailyEnrichLimit: 5,
        wildcardProposals: [],
        recommendedCorridors: [],
        memoryLearned: "",
      },
      "council",
      "3 sağlayıcılı Yapay Zeka İhracat Konseyi münazarası (Claude Opus başhakem)",
      (r) => `Tez: ${r.proposerModel} • Red-Team: ${r.criticModel} • Başhakem: ${r.judgeModel} • ${r.appliedOverrides} ağırlık güncellendi`
    );

    // Execute Council's %20 Wildcard Country Hub proposal if valid
    const wcHub = council.wildcardProposals.find(
      (w) => w.type === "COUNTRY_HUB" && w.countryName && w.countrySlug
    );
    if (cfg.mode === "FULL_AUTO" && wcHub?.countryName && wcHub.countrySlug) {
      await safeStep(
        () =>
          ensureProgrammaticCountryHubCreated({
            siloSlug: wcHub.siloSlug || "agricultural-machinery",
            countryName: wcHub.countryName!,
            countrySlug: wcHub.countrySlug!,
          }),
        { skipped: [] },
        "council_wildcard_corridor",
        `Konsey %20 Wildcard Ülke Koridoru (${wcHub.countryName})`
      );
    }

    const prMedium = await safeStep(
      () => generatePenguinSafePrDraft({ platform: "MEDIUM", siloSlug: "agricultural-machinery" }),
      { ok: false, error: "PR adımı atlandı" },
      "pr_medium",
      "Penguin-korumalı Medium B2B makale taslağı"
    );
    const prTrade = await safeStep(
      () => generatePenguinSafePrDraft({ platform: "TRADE_PORTAL", siloSlug: "agricultural-machinery" }),
      { ok: false, error: "PR adımı atlandı" },
      "pr_trade_portal",
      "Penguin-korumalı Sektörel İhracat Portalı PR taslağı"
    );
    const backlinks = await safeStep(
      () => runBacklinkMonitorCheck(),
      { checked: 0, alive: 0, alerts: 0 },
      "backlink_monitor",
      "Backlink bekçisi canlılık ve dofollow kontrolü"
    );
    const siteHealth = await safeStep(
      () => runSiteHealthCheck(),
      {} as Awaited<ReturnType<typeof runSiteHealthCheck>>,
      "site_health",
      "Site sağlığı: Mobil PageSpeed, JSON-LD şema, sitemap/robots",
      (r) => (r.issues?.length ? `${r.issues.length} bulgu` : "Bulgu yok")
    );
    const indexMonitor = await safeStep(
      () => runIndexMonitorCheck(),
      {} as Awaited<ReturnType<typeof runIndexMonitorCheck>>,
      "index_monitor",
      "Google İndeksleme İzleyici (URL Inspection API)"
    );
    const linkOpps = await safeStep(
      () => runLinkOpportunityScan({ draftTop: 4 }),
      { ok: false },
      "link_opps",
      "B2B Link Fırsatı Bulucu & İletişim E-postası Taslaklayıcı"
    );
    const weeklyReport = await safeStep(
      () => generateAiSeoReport({ formatType: "INTERNAL_TECH", period: "lastWeek", scheduled: true }),
      null,
      "weekly_report",
      "Geçen haftanın AI teknik strateji raporu"
    );

    return {
      mining,
      competitorDiscovery,
      contentIndex,
      corridor,
      internalLinks,
      clusterLinks,
      geo,
      council,
      prDrafts: [prMedium, prTrade],
      backlinks,
      siteHealth: { issues: siteHealth.issues?.length ?? 0 },
      indexMonitor: { indexed: indexMonitor.indexedCount ?? 0, notIndexed: indexMonitor.notIndexedCount ?? 0 },
      linkOpps,
      weeklyReport,
    };
  });
}

/**
 * 3. MONTHLY EXECUTIVE BOARD & PDF REPORT SHIFT (`task=seo_monthly` — 1st 06:00)
 */
export async function runMonthlySeoShift(): Promise<Record<string, unknown>> {
  const cfg = await getSeoAutopilotConfig();
  if (cfg.mode === "PAUSED") {
    return { skipped: true, reason: "SEO Otopilot PAUSED modunda." };
  }
  return runShift("seo_monthly", async () => {
    const board = await safeStep(
      () => runStrategyCouncilDebate("MONTHLY_BOARD", "agricultural-machinery"),
      null,
      "monthly_board",
      "Aylık Büyük B2B İhracat Strateji Kurulu"
    );
    const clientReport = await safeStep(
      () => generateAiSeoReport({ formatType: "CLIENT_PDF", period: "lastMonth", scheduled: true }),
      null,
      "client_report",
      "Kurumsal Sunum PDF Raporu (Sırsız)"
    );
    const techReport = await safeStep(
      () => generateAiSeoReport({ formatType: "INTERNAL_TECH", period: "lastMonth", scheduled: true }),
      null,
      "tech_report",
      "İç Teknik & Tedarik Fırsatları Raporu"
    );
    return { board, clientReport, techReport };
  });
}

export async function runB2bAutopilotShift(task: "seo_daily" | "seo_weekly" | "seo_monthly" = "seo_daily") {
  if (task === "seo_weekly") return runWeeklySeoGeoShift();
  if (task === "seo_monthly") return runMonthlySeoShift();
  return runDailySeoShift();
}
