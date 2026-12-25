import { prisma, isDatabaseConfigured } from "@/lib/db";
import { site } from "./site-profile";
import { mayAppendInternalLinks } from "./seo-review";
import { isThirdPartyRetailerKeyword, plainText } from "./seo-content-quality";
import { isCommerciallyRelevantKeyword } from "./seo-data-providers";

type KeywordRow = Awaited<ReturnType<typeof prisma.seoKeywordTarget.findMany>>[number];

export interface ClusterOverviewItem {
  key: string;
  label: string;
  siloSlug: string;
  catHint: string;
  isFocus: boolean;
  totalVolume: number;
  headKeyword: string;
  pillar: { id: string; slug: string; title: string; words: number } | null;
  supports: Array<{ id: string; slug: string; title: string }>;
}

export interface DailyBlogPlan {
  clusterKey: string;
  clusterLabel: string;
  siloSlug: string;
  catHint: string;
  mode: "PILLAR" | "SUPPORT";
  pillar: { id: string; slug: string; title: string } | null;
  siblings: Array<{ id: string; slug: string; title: string }>;
  candidates: KeywordRow[];
}

export function classifyTopic(text: string): string {
  const raw = (text || "").toLowerCase();
  for (const t of site().taxonomy) {
    if (t.re.test(raw)) return t.key;
  }
  if (/marble|stone|bridge\s*saw|granite/.test(raw)) return "stone-marble-machinery";
  if (/press\s*brake|laser|cnc\s*bend|metal/.test(raw)) return "industrial-metalworking";
  if (/olive\s*oil|sunflower|flour|pasta|lentil/.test(raw)) return "bulk-food-commodities";
  return "tmr-feed-mixers";
}

export function getTaxonomyByKey(clusterKey: string) {
  return (
    site().taxonomy.find((t) => t.key === clusterKey) ||
    site().taxonomy.find((t) => t.siloSlug === clusterKey) ||
    site().taxonomy[0]
  );
}

export async function getTopicClusterOverview(): Promise<ClusterOverviewItem[]> {
  if (!isDatabaseConfigured()) return [];
  const [keywords, blogs, mapSetting] = await Promise.all([
    prisma.seoKeywordTarget.findMany({
      where: { status: "ACTIVE" },
      orderBy: [{ monthlySearchVolume: "desc" }, { opportunityScore: "desc" }],
    }),
    prisma.blogPost.findMany({
      where: { status: "published" },
      include: { silo: { select: { slug: true } } },
      orderBy: { publishDate: "asc" },
    }),
    prisma.siteSetting.findUnique({ where: { key: "seo.topic_clusters.v1" } }),
  ]);

  const savedPillars = (mapSetting?.valueJson as Record<string, string> | null) || {};
  const taxonomy = site().taxonomy;

  return taxonomy.map((t) => {
    const matchingKws = keywords.filter(
      (k) => classifyTopic(k.keyword) === t.key || k.clusterKey === t.key
    );
    const totalVolume = matchingKws.reduce((s, k) => s + (k.monthlySearchVolume || 0), 0);
    const headKeyword =
      matchingKws[0]?.keyword || `${t.noun} exporter turkey specifications & container guide`;

    const matchingBlogs = blogs.filter((b) => {
      const bSilo = b.silo?.slug || "agricultural-machinery";
      if (bSilo !== t.siloSlug) return false; // 100% Silo isolation
      return (
        b.clusterKey === t.key ||
        classifyTopic(`${b.title} ${b.focusKeyword || ""}`) === t.key
      );
    });

    const explicitPillar =
      matchingBlogs.find((b) => b.id === savedPillars[t.key]) ||
      matchingBlogs.find((b) => b.isPillarPage || b.contentRole === "PILLAR");

    const pillar = explicitPillar
      ? {
          id: explicitPillar.id,
          slug: explicitPillar.slug,
          title: explicitPillar.title,
          words: plainText(explicitPillar.content).split(/\s+/).filter(Boolean).length,
        }
      : null;

    const supports = matchingBlogs
      .filter((b) => b.id !== pillar?.id)
      .map((b) => ({ id: b.id, slug: b.slug, title: b.title }));

    return {
      key: t.key,
      label: t.label,
      siloSlug: t.siloSlug,
      catHint: t.catHint,
      isFocus: Boolean(t.isFocus),
      totalVolume,
      headKeyword,
      pillar,
      supports,
    };
  });
}

export async function planDailyBlog(preferredSiloSlug?: string): Promise<DailyBlogPlan | null> {
  if (!isDatabaseConfigured()) return null;
  const overview = await getTopicClusterOverview();
  if (!overview.length) return null;

  const focusPool = overview.filter(
    (c) =>
      (preferredSiloSlug ? c.siloSlug === preferredSiloSlug : c.isFocus)
  );
  const candidatesClusters = focusPool.length > 0 ? focusPool : overview;

  // 1) First build missing Pillar guides (70% Agricultural Machinery clusters come first in taxonomy!)
  const missingPillar = candidatesClusters.find((c) => !c.pillar);
  const chosen =
    missingPillar ||
    [...candidatesClusters].sort((a, b) => a.supports.length - b.supports.length)[0];

  if (!chosen) return null;
  const mode: "PILLAR" | "SUPPORT" = chosen.pillar ? "SUPPORT" : "PILLAR";

  const now = new Date();
  const [kwPool, usedBlogs, targetSilo] = await Promise.all([
    prisma.seoKeywordTarget.findMany({
      where: {
        status: "ACTIVE",
        OR: [{ urlCooldownUntil: null }, { urlCooldownUntil: { lte: now } }],
      },
      orderBy: [{ opportunityScore: "desc" }, { monthlySearchVolume: "desc" }],
      take: 150,
    }),
    prisma.blogPost.findMany({ select: { focusKeyword: true } }),
    prisma.silo.findUnique({ where: { slug: chosen.siloSlug }, select: { id: true } }),
  ]);

  const usedSet = new Set(usedBlogs.map((b) => (b.focusKeyword || "").toLowerCase()));
  let matching = kwPool.filter(
    (k) =>
      !usedSet.has(k.keyword.toLowerCase()) &&
      !isThirdPartyRetailerKeyword(k.keyword) &&
      isCommerciallyRelevantKeyword(k.keyword) &&
      (classifyTopic(k.keyword) === chosen.key || k.clusterKey === chosen.key)
  );

  // If keyword pool doesn't have an unused keyword for this cluster yet, seed from taxonomy angles!
  if (matching.length === 0) {
    const tax = getTaxonomyByKey(chosen.key);
    const seedPhrases =
      mode === "PILLAR"
        ? [`${tax.noun} specifications container loading & import guide`]
        : tax.angles.map((a) => `${tax.noun} ${a.split(" ").slice(0, 5).join(" ")}`);

    for (const phrase of seedPhrases) {
      const cleanKw = phrase.toLowerCase().slice(0, 180);
      if (usedSet.has(cleanKw)) continue;
      await prisma.seoKeywordTarget
        .createMany({
          skipDuplicates: true,
          data: [
            {
              siloId: targetSilo?.id || null,
              keyword: cleanKw,
              normalizedKeyword: cleanKw,
              targetLocale: site().language,
              targetCountry: site().country,
              clusterKey: chosen.key,
              tier: mode === "PILLAR" ? 1 : 2,
              sourceTrack: "CATALOG_DRIVEN",
              intentType: "TECHNICAL_GUIDE",
              serpPreferredType: "BLOG",
              opportunityScore: mode === "PILLAR" ? 84 : 74,
              status: "ACTIVE",
            },
          ],
        })
        .catch(() => {});
    }
    matching = await prisma.seoKeywordTarget.findMany({
      where: {
        status: "ACTIVE",
        clusterKey: chosen.key,
        OR: [{ urlCooldownUntil: null }, { urlCooldownUntil: { lte: now } }],
      },
      orderBy: [{ opportunityScore: "desc" }],
      take: 4,
    });
  }

  return {
    clusterKey: chosen.key,
    clusterLabel: chosen.label,
    siloSlug: chosen.siloSlug,
    catHint: chosen.catHint,
    mode,
    pillar: chosen.pillar
      ? { id: chosen.pillar.id, slug: chosen.pillar.slug, title: chosen.pillar.title }
      : null,
    siblings: chosen.supports.slice(0, 4),
    candidates: matching.slice(0, 4),
  };
}

export async function registerBlogInCluster(params: {
  clusterKey: string;
  mode: "PILLAR" | "SUPPORT";
  blogId: string;
}): Promise<void> {
  if (!isDatabaseConfigured()) return;
  if (params.mode === "PILLAR") {
    const row = await prisma.siteSetting.findUnique({ where: { key: "seo.topic_clusters.v1" } });
    const current = ((row?.valueJson as Record<string, string> | null) || {});
    current[params.clusterKey] = params.blogId;
    await prisma.siteSetting.upsert({
      where: { key: "seo.topic_clusters.v1" },
      create: { key: "seo.topic_clusters.v1", group: "SEO", valueJson: current },
      update: { valueJson: current },
    });
  }
  await refreshClusterLinks();
}

const CLUSTER_BOX_RE = /<div data-azul-cluster-links=['"]1['"][\s\S]*?<\/div>/gi;

function esc(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

/**
 * Bidirectional Silo-Isolated Pillar <-> Support Internal Link Synchronization.
 * Never crosses Silo boundaries and always respects `mayAppendInternalLinks` winner-page protection.
 */
export async function refreshClusterLinks(): Promise<{
  pillarsUpdated: number;
  supportsUpdated: number;
}> {
  if (!isDatabaseConfigured()) return { pillarsUpdated: 0, supportsUpdated: 0 };
  const clusters = await getTopicClusterOverview();
  let pillarsUpdated = 0;
  let supportsUpdated = 0;

  for (const c of clusters) {
    if (!c.pillar || c.supports.length === 0) continue;

    // 1) Update Pillar with links to its Silo-verified Support guides
    const pillarPost = await prisma.blogPost.findUnique({
      where: { id: c.pillar.id },
      select: { id: true, slug: true, content: true },
    });
    if (pillarPost) {
      const box = `<div data-azul-cluster-links='1'><h3>Related ${esc(c.label)} Engineering Guides</h3><ul>${c.supports
        .slice(0, 6)
        .map((s) => `<li><a href='/en/${c.siloSlug}/guides/${s.slug}'>${esc(s.title)}</a></li>`)
        .join("")}</ul></div>`;
      const stripped = pillarPost.content.replace(CLUSTER_BOX_RE, "").trim();
      const nextHtml = `${stripped}\n${box}`;
      if (
        nextHtml !== pillarPost.content &&
        (await mayAppendInternalLinks(`/en/${c.siloSlug}/guides/${pillarPost.slug}`, `Cluster support links (${c.key})`))
      ) {
        await prisma.blogPost.update({
          where: { id: pillarPost.id },
          data: { content: nextHtml, contentUpdatedAt: new Date() },
        });
        pillarsUpdated++;
      }
    }

    // 2) Update Support guides with link back to their Silo Pillar + up to 2 sibling guides
    for (const sup of c.supports) {
      const supPost = await prisma.blogPost.findUnique({
        where: { id: sup.id },
        select: { id: true, slug: true, content: true },
      });
      if (!supPost) continue;
      if (
        (supPost.content.includes(`/en/${c.siloSlug}/guides/${c.pillar.slug}`) ||
          supPost.content.includes(`/en/blog/${c.pillar.slug}`)) &&
        !CLUSTER_BOX_RE.test(supPost.content)
      ) {
        continue;
      }
      CLUSTER_BOX_RE.lastIndex = 0;
      const siblings = c.supports.filter((x) => x.id !== sup.id).slice(0, 2);
      const box = `<div data-azul-cluster-links='1'><h3>Complete ${esc(c.label)} Reference</h3><ul><li><strong>Pillar Guide:</strong> <a href='/en/${c.siloSlug}/guides/${c.pillar.slug}'>${esc(c.pillar.title)}</a></li>${siblings
        .map((s) => `<li><a href='/en/${c.siloSlug}/guides/${s.slug}'>${esc(s.title)}</a></li>`)
        .join("")}</ul></div>`;
      const stripped = supPost.content.replace(CLUSTER_BOX_RE, "").trim();
      const nextHtml = `${stripped}\n${box}`;
      if (
        nextHtml !== supPost.content &&
        (await mayAppendInternalLinks(`/en/${c.siloSlug}/guides/${supPost.slug}`, `Cluster pillar link (${c.key})`))
      ) {
        await prisma.blogPost.update({
          where: { id: supPost.id },
          data: { content: nextHtml, contentUpdatedAt: new Date() },
        });
        supportsUpdated++;
      }
    }
  }

  return { pillarsUpdated, supportsUpdated };
}
