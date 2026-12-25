import { prisma, isDatabaseConfigured } from "@/lib/db";
import { extractJsonFromAiText, runAzulAI } from "@/lib/ai/azul-ai-engine";
import { installation, ownDomain, site } from "./site-profile";

export type PrPlatform =
  | "TRADE_PORTAL"
  | "MEDIUM"
  | "SUBSTACK"
  | "LINKEDIN_PULSE"
  | "WHITEPRESS"
  | "COLLABORATOR"
  | "R10";

const AUTHORITY_REFS: Record<string, { url: string; label: string }> = {
  "agricultural-machinery": {
    url: "https://www.fao.org/sustainable-agricultural-mechanization/en/",
    label: "FAO Sustainable Agricultural Mechanization Standards",
  },
  "construction-stone": {
    url: "https://www.iso.org/standard/63140.html",
    label: "ISO Machine Tool Safety & Precision Standards",
  },
  "industrial-equipment": {
    url: "https://www.iso.org/iso-9001-quality-management.html",
    label: "ISO 9001 Industrial Quality Management Framework",
  },
  "food-commodities": {
    url: "https://www.fao.org/fao-who-codexalimentarius/en/",
    label: "Codex Alimentarius International Food Trade Standards",
  },
};

/**
 * Penguin-Safe Trojan Horse External B2B PR Writer:
 * Rotates anchor profile naturally (50% BRAND_URL, 35% NATURAL_PHRASE, 15% TARGET_KEYWORD)
 * and pairs our single contextual backlink with 1 neutral international trade authority link.
 */
export async function generatePenguinSafePrDraft(params: {
  platform: PrPlatform;
  siloSlug?: string;
}) {
  const siloSlug = params.siloSlug || "agricultural-machinery";
  const baseUrl = installation.url;

  let priorCount = 0;
  let targetUrl = `${baseUrl}/en/${siloSlug}`;
  let targetKeyword = "agricultural machinery exporter turkey";

  if (isDatabaseConfigured()) {
    const [cnt, topBlog, topKw] = await Promise.all([
      prisma.seoPrCampaignDraft.count(),
      prisma.blogPost.findFirst({
        where: { status: "published", silo: { slug: siloSlug } },
        orderBy: [{ isPillarPage: "desc" }, { publishDate: "desc" }],
        select: { slug: true, focusKeyword: true },
      }),
      prisma.seoKeywordTarget.findFirst({
        where: { status: "ACTIVE", clusterKey: siloSlug },
        orderBy: { opportunityScore: "desc" },
        select: { keyword: true },
      }),
    ]);
    priorCount = cnt;
    if (topBlog && priorCount % 2 === 1) {
      targetUrl = `${baseUrl}/en/${siloSlug}/guides/${topBlog.slug}`;
      if (topBlog.focusKeyword) targetKeyword = topBlog.focusKeyword;
    } else if (topKw?.keyword) {
      targetKeyword = topKw.keyword;
    }
  }

  // 50% BRAND_URL, 35% NATURAL_PHRASE, 15% TARGET_KEYWORD
  const mod = priorCount % 10;
  const anchorCategory: "BRAND_URL" | "NATURAL_PHRASE" | "TARGET_KEYWORD" =
    mod < 5 ? "BRAND_URL" : mod < 8 ? "NATURAL_PHRASE" : "TARGET_KEYWORD";

  const anchorText =
    anchorCategory === "BRAND_URL"
      ? mod % 2 === 0
        ? site().brand
        : site().domain
      : anchorCategory === "NATURAL_PHRASE"
        ? "Turkish B2B machinery export specifications and container loading guide"
        : targetKeyword;

  const authority = AUTHORITY_REFS[siloSlug] || AUTHORITY_REFS["agricultural-machinery"];
  const isTurkishPlatform = params.platform === "R10";

  const aiCall = await runAzulAI({
    playbookKey: "trojan_horse_b2b_pr",
    siloSlug,
    expectJson: true,
    temperature: 0.45,
    maxTokens: 3200,
    userPrompt: `Write a 650–850 word editorial-grade B2B industry analysis article for ${params.platform} (${isTurkishPlatform ? "write in professional Turkish about Turkey's B2B machinery export logistics" : "write in international commercial English for global importers & agribusiness media"}).
Division Focus: ${siloSlug}
Topic focus: "${targetKeyword}" (40ft High Cube SKD container economics, CE/ISO engineering verification, and sea-freight supply-chain resilience from Turkish ports).

MANDATORY PENGUIN-SAFE BACKLINK RULES:
1. Embed EXACTLY ONE contextual link to our resource: <a href='${targetUrl}'>${anchorText}</a> naturally inside the middle third of the article (never in the first sentence or a spammy footer!).
2. Embed EXACTLY ONE neutral international standards citation: <a href='${authority.url}' rel='noopener' target='_blank'>${authority.label}</a>.
3. NEVER mention any internal Turkish partner factory names; present Azul Global Trade strictly as an independent export consolidation & engineering partner where mentioned.
4. Use clean HTML (<p>, <h2>, <ul>, <li>) with single quotes in attributes, no <h1> inside body.

Return ONLY valid JSON:
{
  "title": "Editorial headline (55-75 chars)",
  "contentHtml": "<p>...</p><h2>...</h2>..."
}`,
  });

  if (!aiCall.ok) {
    return { ok: false, error: aiCall.error || "PR taslağı üretilemedi." };
  }

  const parsed = extractJsonFromAiText<{ title?: string; contentHtml?: string }>(aiCall.text);
  if (!parsed?.title || !parsed?.contentHtml) {
    return { ok: false, error: "PR taslağı JSON ayrıştırılamadı." };
  }

  if (!isDatabaseConfigured()) {
    return { ok: true, title: parsed.title, platform: params.platform };
  }

  const saved = await prisma.seoPrCampaignDraft.create({
    data: {
      siloSlug,
      platform: params.platform,
      title: parsed.title.slice(0, 215),
      targetUrl,
      anchorText: anchorText.slice(0, 145),
      anchorCategory,
      externalAuthorityLink: authority.url,
      contentHtml: parsed.contentHtml,
      providerModel: aiCall.modelUsed,
      status: "READY",
    },
  });

  return { ok: true, id: saved.id, title: saved.title, platform: saved.platform };
}

export async function addBacklinkToMonitor(params: {
  sourceUrl: string;
  targetUrl: string;
  platform?: string;
  expectedAnchor?: string;
}) {
  if (!isDatabaseConfigured()) throw Error("Veritabanı bağlantısı yok.");
  const cleanSource = params.sourceUrl.trim();
  const parsedUrl = new URL(cleanSource);
  const sourceDomain = parsedUrl.hostname.replace(/^www\./i, "").toLowerCase();

  const row = await prisma.seoBacklinkMonitor.upsert({
    where: { sourceUrl: cleanSource },
    create: {
      sourceUrl: cleanSource,
      sourceDomain,
      targetUrl: (params.targetUrl || installation.url).trim().slice(0, 250),
      expectedAnchor: params.expectedAnchor?.slice(0, 145) || null,
      platform: (params.platform || "EXTERNAL").slice(0, 45),
      status: "ALIVE",
    },
    update: {
      targetUrl: (params.targetUrl || installation.url).trim().slice(0, 250),
      platform: (params.platform || "EXTERNAL").slice(0, 45),
    },
  });

  await checkSingleBacklink(row.id);
  return row;
}

async function checkSingleBacklink(id: string) {
  const item = await prisma.seoBacklinkMonitor.findUnique({ where: { id } });
  if (!item) return null;

  try {
    const res = await fetch(item.sourceUrl, {
      signal: AbortSignal.timeout(12000),
      headers: { "User-Agent": "Mozilla/5.0 (compatible; AzulBacklinkGuard/2.0)" },
    });
    if (res.status === 404 || res.status === 410) {
      return prisma.seoBacklinkMonitor.update({
        where: { id },
        data: { httpStatus: res.status, linkFound: false, status: "PAGE_404", lastCheckedAt: new Date() },
      });
    }
    if (!res.ok) {
      return prisma.seoBacklinkMonitor.update({
        where: { id },
        data: { httpStatus: res.status, status: "UNREACHABLE", lastCheckedAt: new Date() },
      });
    }

    const html = await res.text();
    const anchors = [...html.matchAll(/<a\b([^>]*?)href=['"]([^'"]+)['"]([^>]*)>/gi)];
    let linkFound = false;
    let isDofollow = false;

    for (const a of anchors) {
      const attrs = `${a[1]} ${a[3]}`;
      const href = a[2];
      try {
        const u = new URL(href, item.sourceUrl);
        if (ownDomain(u.hostname)) {
          linkFound = true;
          const relMatch = attrs.match(/\brel=['"]([^'"]+)['"]/i);
          const rel = (relMatch?.[1] || "").toLowerCase();
          if (!/\b(nofollow|sponsored|ugc)\b/.test(rel)) {
            isDofollow = true;
          }
        }
      } catch {
        // ignore invalid href
      }
    }

    const status = !linkFound ? "LINK_REMOVED" : !isDofollow ? "NOFOLLOW_CHANGED" : "ALIVE";
    return prisma.seoBacklinkMonitor.update({
      where: { id },
      data: {
        httpStatus: res.status,
        linkFound,
        isDofollow,
        status,
        lastCheckedAt: new Date(),
      },
    });
  } catch {
    return prisma.seoBacklinkMonitor.update({
      where: { id },
      data: { status: "UNREACHABLE", lastCheckedAt: new Date() },
    });
  }
}

export async function runBacklinkMonitorCheck(): Promise<{
  checked: number;
  alive: number;
  alerts: number;
}> {
  if (!isDatabaseConfigured()) return { checked: 0, alive: 0, alerts: 0 };
  const all = await prisma.seoBacklinkMonitor.findMany({ take: 80 });
  let alive = 0;
  let alerts = 0;
  for (const b of all) {
    const updated = await checkSingleBacklink(b.id);
    if (updated?.status === "ALIVE") alive++;
    else alerts++;
  }
  return { checked: all.length, alive, alerts };
}
