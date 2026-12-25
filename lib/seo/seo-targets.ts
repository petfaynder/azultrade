import { prisma, isDatabaseConfigured } from "@/lib/db";
import { isCommerciallyRelevantKeyword } from "./seo-data-providers";
import { readDays } from "./seo-daily";
import { fold, site } from "./site-profile";
import { planned, trackingConfig } from "./seo-standard";

type Topic = { name: string; slug: string; siloId?: string; siloSlug?: string };
type Candidate = {
  keyword: string;
  cluster: string;
  siloId?: string;
  source: string;
  score: number;
};

export function targetCandidates(
  known: string[],
  queries: string[],
  categories: Topic[],
  products: Topic[]
) {
  const profile = site();
  const seen = new Set(known.map(fold));
  const result: Candidate[] = [];
  const add = (
    text: string,
    cluster: string,
    score: number,
    source = "CATALOG_DRIVEN",
    siloId?: string
  ) => {
    const keyword = text.trim().replace(/\s+/g, " ").toLowerCase();
    const key = fold(keyword);
    if (
      seen.has(key) ||
      !isCommerciallyRelevantKeyword(keyword) ||
      !profile.relevant(keyword) ||
      keyword.length > 80 ||
      keyword.split(" ").length > 10 ||
      !/^[\p{L}\p{N} '-]+$/u.test(keyword)
    ) {
      return;
    }
    seen.add(key);
    result.push({ keyword, cluster: cluster.slice(0, 118), siloId, source, score });
  };

  for (const q of queries) add(q, "agricultural-machinery", 55, "GSC_DISCOVERY");
  for (const q of profile.seeds) add(q, "agricultural-machinery", 52, "CATALOG_DRIVEN");

  const modifiers =
    profile.language === "tr"
      ? ["", "ihracatçısı", "üreticisi", "toptan fiyat"]
      : ["", "exporter turkey", "manufacturer", "fob turkey", "wholesale supplier"];

  for (const modifier of modifiers) {
    for (const c of categories) {
      add(
        `${c.name} ${modifier}`.trim(),
        c.siloSlug || c.slug,
        modifier ? 30 : 44,
        "CATALOG_DRIVEN",
        c.siloId
      );
    }
  }
  for (const p of products) {
    add(p.name, p.siloSlug || "agricultural-machinery", 22, "CATALOG_DRIVEN", p.siloId);
    add(`${p.name} exporter`, p.siloSlug || "agricultural-machinery", 20, "CATALOG_DRIVEN", p.siloId);
  }
  return result;
}

export async function fillTrackingPool() {
  const cfg = await trackingConfig();
  const capacity = cfg.daily + cfg.threeDays + cfg.weekly;
  if (!isDatabaseConfigured()) {
    return { initial: 0, capacity, added: 0, assigned: 0 };
  }
  const initial = (await planned(cfg)).all.length;
  if (initial >= capacity) return { initial, capacity, added: 0, assigned: initial };

  const [known, days, cats, products] = await Promise.all([
    prisma.seoKeywordTarget.findMany({ select: { keyword: true } }),
    readDays("query", 28),
    prisma.category.findMany({
      where: { isActive: true },
      select: { name: true, slug: true, siloId: true, silo: { select: { slug: true } } },
      orderBy: [{ sortOrder: "asc" }, { slug: "asc" }],
    }),
    prisma.product.findMany({
      where: { status: "active" },
      select: { name: true, slug: true, siloId: true, silo: { select: { slug: true } } },
      orderBy: [{ isFeatured: "desc" }, { views: "desc" }, { id: "asc" }],
      take: 1000,
    }),
  ]);

  const queries = days
    .flatMap((d) => d.points)
    .filter((p) => p.impressions > 0)
    .sort((a, b) => b.impressions - a.impressions)
    .map((p) => p.query);

  const mappedCats: Topic[] = cats.map((c) => ({
    name: c.name,
    slug: c.slug,
    siloId: c.siloId,
    siloSlug: c.silo?.slug || "agricultural-machinery",
  }));
  const mappedProds: Topic[] = products.map((p) => ({
    name: p.name,
    slug: p.slug,
    siloId: p.siloId,
    siloSlug: p.silo?.slug || "agricultural-machinery",
  }));

  const candidates = targetCandidates(
    known.map((r) => r.keyword),
    queries,
    mappedCats,
    mappedProds
  );

  let added = 0;
  while (initial + added < capacity && candidates.length) {
    const batch = candidates.splice(0, Math.min(100, capacity - initial - added));
    const written = await prisma.seoKeywordTarget.createMany({
      skipDuplicates: true,
      data: batch.map((c) => ({
        siloId: c.siloId || null,
        keyword: c.keyword,
        normalizedKeyword: c.keyword,
        targetLocale: site().language,
        targetCountry: site().country,
        clusterKey: c.cluster || "agricultural-machinery",
        tier: 3,
        sourceTrack: c.source,
        opportunityScore: c.score,
        status: "ACTIVE",
        notes:
          c.source === "GSC_DISCOVERY"
            ? "GSC sorgusu"
            : "B2B katalog veya profil adayı. Ölçüm bekleniyor.",
      })),
    });
    added += written.count;
  }
  const assigned = (await planned(cfg)).all.length;
  return {
    initial,
    capacity,
    added,
    assigned,
    error: assigned < capacity ? "Uygun benzersiz hedef sayısı yetersiz." : undefined,
  };
}
