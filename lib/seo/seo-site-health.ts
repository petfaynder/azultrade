import { prisma, isDatabaseConfigured } from "@/lib/db";
import { installation } from "./site-profile";

export interface SiteHealthReport {
  generatedAt: string;
  issues: string[];
  pageSpeed: Array<{
    label: string;
    url: string;
    ok: boolean;
    performance?: number;
    seo?: number;
    lcpMs?: number;
    cls?: string;
    error?: string;
  }>;
  schemas: Array<{
    label: string;
    url: string;
    types: string[];
  }>;
  sitemap: {
    urlCount: number;
    sampled: number;
    badStatus: Array<{ url: string; status: number }>;
    robotsHasSitemap: boolean;
  };
}

const HEALTH_KEY = "seo.site_health.v1";

export async function readCachedSiteHealth(): Promise<SiteHealthReport | null> {
  if (!isDatabaseConfigured()) return null;
  try {
    const row = await prisma.siteSetting.findUnique({ where: { key: HEALTH_KEY } });
    return (row?.valueJson as unknown as SiteHealthReport) || null;
  } catch {
    return null;
  }
}

export async function runSiteHealthCheck(): Promise<SiteHealthReport> {
  const baseUrl = installation.url;
  const issues: string[] = [];

  let sampleSiloSlug = "agricultural-machinery";
  let sampleProdSilo = "agricultural-machinery";
  let sampleProdSlug = "";
  let sampleBlogSilo = "agricultural-machinery";
  let sampleBlogSlug = "";

  if (isDatabaseConfigured()) {
    const [silo, prod, blog] = await Promise.all([
      prisma.silo.findFirst({ where: { isActive: true }, orderBy: { priorityWeight: "desc" } }),
      prisma.product.findFirst({
        where: { status: "active" },
        include: { silo: { select: { slug: true } } },
        orderBy: { isFeatured: "desc" },
      }),
      prisma.blogPost.findFirst({
        where: { status: "published" },
        include: { silo: { select: { slug: true } } },
        orderBy: { publishDate: "desc" },
      }),
    ]);
    if (silo?.slug) sampleSiloSlug = silo.slug;
    if (prod?.slug) {
      sampleProdSlug = prod.slug;
      sampleProdSilo = prod.silo?.slug || sampleSiloSlug;
    }
    if (blog?.slug) {
      sampleBlogSlug = blog.slug;
      sampleBlogSilo = blog.silo?.slug || sampleSiloSlug;
    }
  }

  const targets = [
    { label: "Ana Sayfa (/en)", url: `${baseUrl}/en` },
    { label: `Lokomotif Silo (${sampleSiloSlug})`, url: `${baseUrl}/en/${sampleSiloSlug}` },
    ...(sampleProdSlug
      ? [{ label: "B2B Ürün Detay", url: `${baseUrl}/en/${sampleProdSilo}/products/${sampleProdSlug}` }]
      : []),
    ...(sampleBlogSlug
      ? [{ label: "Mühendislik Rehberi (Blog)", url: `${baseUrl}/en/${sampleBlogSilo}/guides/${sampleBlogSlug}` }]
      : []),
  ];

  // 1) JSON-LD Schema Check on Live HTML
  const schemas: SiteHealthReport["schemas"] = [];
  for (const t of targets) {
    try {
      const res = await fetch(t.url, { signal: AbortSignal.timeout(10000), cache: "no-store" });
      if (!res.ok) {
        issues.push(`${t.label} HTTP ${res.status} döndürdü (${t.url})`);
        schemas.push({ label: t.label, url: t.url, types: [] });
        continue;
      }
      const html = await res.text();
      const blocks = [
        ...html.matchAll(/<script[^>]+type=['"]application\/ld\+json['"][^>]*>([\s\S]*?)<\/script>/gi),
      ];
      const types: string[] = [];
      for (const b of blocks) {
        try {
          const parsed = JSON.parse(b[1]);
          const items = Array.isArray(parsed)
            ? parsed
            : Array.isArray(parsed?.["@graph"])
              ? parsed["@graph"]
              : [parsed];
          for (const it of items) {
            if (it?.["@type"]) {
              const tp = Array.isArray(it["@type"]) ? it["@type"].join(",") : String(it["@type"]);
              types.push(tp);
            }
          }
        } catch {
          issues.push(`${t.label} sayfasında bozuk JSON-LD şema bloğu var.`);
        }
      }
      schemas.push({ label: t.label, url: t.url, types });
    } catch {
      schemas.push({ label: t.label, url: t.url, types: [] });
    }
  }

  // 2) Mobile PageSpeed Insights Check (public Google PSI endpoint, non-blocking)
  const pageSpeed: SiteHealthReport["pageSpeed"] = [];
  for (const t of targets) {
    try {
      const psiUrl = `https://www.googleapis.com/pagespeedonline/v5/runPagespeed?url=${encodeURIComponent(t.url)}&strategy=mobile&category=PERFORMANCE&category=SEO`;
      const res = await fetch(psiUrl, { signal: AbortSignal.timeout(22000) });
      if (!res.ok) {
        pageSpeed.push({ label: t.label, url: t.url, ok: false, error: `PSI HTTP ${res.status}` });
        continue;
      }
      const json = await res.json();
      const cats = json?.lighthouseResult?.categories;
      const audits = json?.lighthouseResult?.audits;
      const perf = Math.round(Number(cats?.performance?.score ?? 0) * 100);
      const seo = Math.round(Number(cats?.seo?.score ?? 0) * 100);
      const lcpMs = Math.round(Number(audits?.["largest-contentful-paint"]?.numericValue ?? 0));
      const cls = String(audits?.["cumulative-layout-shift"]?.displayValue || "0");
      if (seo > 0 && seo < 85) issues.push(`${t.label} mobil Lighthouse SEO puanı düşük (${seo}/100).`);
      pageSpeed.push({ label: t.label, url: t.url, ok: true, performance: perf, seo, lcpMs, cls });
    } catch {
      pageSpeed.push({
        label: t.label,
        url: t.url,
        ok: false,
        error: "PageSpeed zaman aşımı / DNS henüz yayında değil",
      });
    }
  }

  // 3) Sitemap & robots.txt verification
  let urlCount = 0;
  let sampled = 0;
  const badStatus: Array<{ url: string; status: number }> = [];
  let robotsHasSitemap = false;

  try {
    const robRes = await fetch(`${baseUrl}/robots.txt`, { signal: AbortSignal.timeout(8000) });
    if (robRes.ok) {
      const robTxt = await robRes.text();
      robotsHasSitemap = /Sitemap:\s*https?:\/\//i.test(robTxt);
      if (!robotsHasSitemap) issues.push("robots.txt içinde Sitemap satırı bulunamadı.");
    }
  } catch {
    // ignore
  }

  try {
    const smRes = await fetch(`${baseUrl}/sitemap.xml`, { signal: AbortSignal.timeout(10000) });
    if (smRes.ok) {
      const xml = await smRes.text();
      const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/gi)].map((m) => m[1].trim());
      urlCount = locs.length;
      const sampleList = locs.slice(0, 12);
      sampled = sampleList.length;
      for (const u of sampleList) {
        try {
          const r = await fetch(u, { method: "HEAD", signal: AbortSignal.timeout(6000) });
          if (r.status >= 400) {
            badStatus.push({ url: u, status: r.status });
            issues.push(`Sitemap URL HTTP ${r.status}: ${u}`);
          }
        } catch {
          // ignore
        }
      }
    } else {
      issues.push(`/sitemap.xml HTTP ${smRes.status} döndürdü.`);
    }
  } catch {
    // ignore
  }

  const report: SiteHealthReport = {
    generatedAt: new Date().toISOString(),
    issues,
    pageSpeed,
    schemas,
    sitemap: {
      urlCount,
      sampled,
      badStatus,
      robotsHasSitemap,
    },
  };

  if (isDatabaseConfigured()) {
    await prisma.siteSetting
      .upsert({
        where: { key: HEALTH_KEY },
        create: { key: HEALTH_KEY, group: "SEO", valueJson: report as unknown as object },
        update: { valueJson: report as unknown as object },
      })
      .catch(() => {});
  }

  return report;
}
