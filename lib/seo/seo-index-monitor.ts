import { prisma, isDatabaseConfigured } from "@/lib/db";
import { installation, isSiteProperty } from "./site-profile";
import { getGoogleAccessToken, getSeoAutopilotConfig } from "./seo-data-providers";

export interface IndexInspectionItem {
  label: string;
  url: string;
  ok: boolean;
  indexed: boolean;
  verdict?: string;
  coverageState?: string;
  robotsBlocked?: boolean;
  canonicalMismatch?: boolean;
  error?: string;
}

export interface IndexMonitorReport {
  generatedAt: string;
  indexedCount: number;
  notIndexedCount: number;
  errorCount: number;
  issues: string[];
  results: IndexInspectionItem[];
}

const INDEX_KEY = "seo.index_monitor.v1";

export async function readCachedIndexMonitor(): Promise<IndexMonitorReport | null> {
  if (!isDatabaseConfigured()) return null;
  try {
    const row = await prisma.siteSetting.findUnique({ where: { key: INDEX_KEY } });
    return (row?.valueJson as unknown as IndexMonitorReport) || null;
  } catch {
    return null;
  }
}

export async function runIndexMonitorCheck(): Promise<IndexMonitorReport> {
  const cfg = await getSeoAutopilotConfig();
  const baseUrl = installation.url;
  const issues: string[] = [];

  const samples: Array<{ label: string; url: string }> = [{ label: "Ana Sayfa (/en)", url: `${baseUrl}/en` }];
  if (isDatabaseConfigured()) {
    const [silos, cats, prods, hubs, blogs] = await Promise.all([
      prisma.silo.findMany({ where: { isActive: true }, take: 3, orderBy: { priorityWeight: "desc" } }),
      prisma.category.findMany({
        where: { isActive: true },
        include: { silo: { select: { slug: true } } },
        take: 2,
      }),
      prisma.product.findMany({
        where: { status: "active" },
        include: { silo: { select: { slug: true } } },
        take: 3,
        orderBy: { isFeatured: "desc" },
      }),
      prisma.countryTradeHub.findMany({
        where: { status: "published" },
        include: { silo: { select: { slug: true } } },
        take: 2,
      }),
      prisma.blogPost.findMany({
        where: { status: "published" },
        include: { silo: { select: { slug: true } } },
        take: 3,
        orderBy: { publishDate: "desc" },
      }),
    ]);
    for (const s of silos) samples.push({ label: `Silo: ${s.name}`, url: `${baseUrl}/en/${s.slug}` });
    for (const c of cats) {
      const sSlug = c.silo?.slug || "agricultural-machinery";
      samples.push({
        label: `Kategori: ${c.name.slice(0, 34)}`,
        url: `${baseUrl}/en/${sSlug}/category/${c.slug}`,
      });
    }
    for (const p of prods) {
      const sSlug = p.silo?.slug || "agricultural-machinery";
      samples.push({
        label: `Ürün: ${p.name.slice(0, 38)}`,
        url: `${baseUrl}/en/${sSlug}/products/${p.slug}`,
      });
    }
    for (const h of hubs) {
      const sSlug = h.silo?.slug || "agricultural-machinery";
      samples.push({ label: `Ülke Koridoru: ${h.countryName}`, url: `${baseUrl}/en/${sSlug}/export-to/${h.countrySlug}` });
    }
    for (const b of blogs) {
      const sSlug = b.silo?.slug || "agricultural-machinery";
      samples.push({
        label: `Rehber: ${b.title.slice(0, 38)}`,
        url: `${baseUrl}/en/${sSlug}/guides/${b.slug}`,
      });
    }
  }

  if (!isSiteProperty(cfg.gscSiteUrl) || !cfg.gscServiceAccountJson) {
    const results: IndexInspectionItem[] = samples.map((s) => ({
      label: s.label,
      url: s.url,
      ok: false,
      indexed: false,
      error: "GSC servis hesabı henüz tanımlı değil",
    }));
    const report: IndexMonitorReport = {
      generatedAt: new Date().toISOString(),
      indexedCount: 0,
      notIndexedCount: 0,
      errorCount: results.length,
      issues: ["GSC URL Inspection için Google Search Console servis hesabı JSON eklenmelidir."],
      results,
    };
    return report;
  }

  const token = await getGoogleAccessToken(cfg.gscServiceAccountJson, true);
  if (!token) {
    return {
      generatedAt: new Date().toISOString(),
      indexedCount: 0,
      notIndexedCount: 0,
      errorCount: samples.length,
      issues: ["Google erişim belirteci alınamadı."],
      results: samples.map((s) => ({
        label: s.label,
        url: s.url,
        ok: false,
        indexed: false,
        error: "Token alınamadı",
      })),
    };
  }

  const results: IndexInspectionItem[] = [];
  let indexedCount = 0;
  let notIndexedCount = 0;
  let errorCount = 0;

  for (const s of samples.slice(0, 12)) {
    try {
      const res = await fetch("https://searchconsole.googleapis.com/v1/urlInspection/index:inspect", {
        method: "POST",
        signal: AbortSignal.timeout(15000),
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          inspectionUrl: s.url,
          siteUrl: cfg.gscSiteUrl,
          languageCode: "tr-TR",
        }),
      });
      if (!res.ok) {
        errorCount++;
        results.push({ label: s.label, url: s.url, ok: false, indexed: false, error: `HTTP ${res.status}` });
        continue;
      }
      const json = await res.json();
      const idxRes = json?.inspectionResult?.indexStatusResult || {};
      const verdict = String(idxRes.verdict || "VERDICT_UNSPECIFIED");
      const coverageState = String(idxRes.coverageState || "");
      const robotsBlocked = String(idxRes.robotsTxtState || "") === "DISALLOWED";
      const googleCanonical = String(idxRes.googleCanonical || "");
      const userCanonical = String(idxRes.userCanonical || "");
      const canonicalMismatch = Boolean(
        googleCanonical && userCanonical && googleCanonical !== userCanonical
      );
      const indexed = verdict === "PASS";

      if (indexed) indexedCount++;
      else notIndexedCount++;
      if (robotsBlocked) issues.push(`${s.label} robots.txt tarafından engelleniyor!`);
      if (canonicalMismatch) issues.push(`${s.label} canonical uyuşmazlığı (${googleCanonical}).`);

      results.push({
        label: s.label,
        url: s.url,
        ok: true,
        indexed,
        verdict,
        coverageState,
        robotsBlocked,
        canonicalMismatch,
      });
    } catch (err) {
      errorCount++;
      results.push({
        label: s.label,
        url: s.url,
        ok: false,
        indexed: false,
        error: err instanceof Error ? err.message : "Zaman aşımı",
      });
    }
  }

  const report: IndexMonitorReport = {
    generatedAt: new Date().toISOString(),
    indexedCount,
    notIndexedCount,
    errorCount,
    issues,
    results,
  };

  if (isDatabaseConfigured()) {
    await prisma.siteSetting
      .upsert({
        where: { key: INDEX_KEY },
        create: { key: INDEX_KEY, group: "SEO", valueJson: report as unknown as object },
        update: { valueJson: report as unknown as object },
      })
      .catch(() => {});
  }

  return report;
}
