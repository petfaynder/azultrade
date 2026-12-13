import "server-only";
import crypto from "crypto";
import { prisma, isDatabaseConfigured } from "@/lib/db";
import { SITE_URL } from "@/lib/site-config";

export interface B2bSeoRuntimeConfig {
  mode: "FULL_AUTO" | "SEMI_AUTO" | "PAUSED";
  maxGuidesPerDay: number;
  maxMetaFixesPerDay: number;
  maxCountryHubsPerWeek: number;
  autoLocalize5Languages: boolean;
  siloWeights: Record<string, number>; // e.g. { "agricultural-machinery": 70, "food-commodities": 12, "industrial-equipment": 10, "construction-stone": 8 }
  litellmBaseUrl: string;
  litellmApiKey: string;
  gscSiteUrl: string;
  gscServiceAccountJson: string;
  dataForSeoLogin: string;
  dataForSeoPassword: string;
  serpbearUrl: string;
  serpbearApiKey: string;
  indexNowKey: string;
}

export const DEFAULT_B2B_SEO_CONFIG: B2bSeoRuntimeConfig = {
  mode: "FULL_AUTO",
  maxGuidesPerDay: 1,
  maxMetaFixesPerDay: 5,
  maxCountryHubsPerWeek: 2,
  autoLocalize5Languages: true,
  siloWeights: {
    "agricultural-machinery": 70,
    "food-commodities": 12,
    "industrial-equipment": 10,
    "construction-stone": 8,
  },
  litellmBaseUrl: process.env.LITELLM_BASE_URL || "http://botas-litellm:4000",
  litellmApiKey: process.env.LITELLM_API_KEY || "",
  gscSiteUrl: process.env.GSC_SITE_URL || "sc-domain:azulglobaltrade.com",
  gscServiceAccountJson: process.env.GSC_SERVICE_ACCOUNT_JSON || "",
  dataForSeoLogin: process.env.DATAFORSEO_LOGIN || "",
  dataForSeoPassword: process.env.DATAFORSEO_PASSWORD || "",
  serpbearUrl: process.env.SERPBEAR_URL || "",
  serpbearApiKey: process.env.SERPBEAR_API_KEY || "",
  indexNowKey: process.env.INDEXNOW_KEY || "azul7f9e3c2a1b4d8e6f0a5c9b2d4e8f",
};

export async function getB2bSeoConfig(): Promise<B2bSeoRuntimeConfig> {
  if (isDatabaseConfigured()) {
    try {
      const row = await prisma.siteSetting.findUnique({ where: { key: "seo.autopilot" } });
      if (row?.valueJson && typeof row.valueJson === "object") {
        const stored = row.valueJson as Partial<B2bSeoRuntimeConfig>;
        return {
          ...DEFAULT_B2B_SEO_CONFIG,
          ...stored,
          siloWeights: {
            ...DEFAULT_B2B_SEO_CONFIG.siloWeights,
            ...(stored.siloWeights || {}),
          },
        };
      }
    } catch {
      // fallback
    }
  }
  return DEFAULT_B2B_SEO_CONFIG;
}

export async function saveB2bSeoConfig(partial: Partial<B2bSeoRuntimeConfig>): Promise<B2bSeoRuntimeConfig> {
  const merged = {
    ...(await getB2bSeoConfig()),
    ...partial,
  };

  if (isDatabaseConfigured()) {
    await prisma.siteSetting.upsert({
      where: { key: "seo.autopilot" },
      create: {
        key: "seo.autopilot",
        group: "SEO",
        valueJson: merged as unknown as object,
      },
      update: {
        valueJson: merged as unknown as object,
      },
    });

    // Also sync silo weights to Silo table if present
    if (partial.siloWeights) {
      for (const [slug, weight] of Object.entries(partial.siloWeights)) {
        await prisma.silo
          .updateMany({
            where: { slug },
            data: { priorityWeight: Number(weight) || 10 },
          })
          .catch(() => {});
      }
    }
  }

  return merged;
}

/**
 * B2B Commercial Relevance Filter: Rejects low-value B2C DIY, hobby, second-hand, or repair-manual noise.
 */
const B2C_NOISE_RE =
  /\b(used|second\s+hand|for\s+rent|rental|diy|homemade|toy|simulator|farming\s+simulator|fs22|fs25|tractor\s+pulling\s+video|wallpaper|wikipedia|reddit|ebay|amazon|craigslist)\b/i;

export function isB2bExportRelevantKeyword(keyword: string): boolean {
  const k = (keyword || "").trim();
  if (k.length < 5 || k.length > 140) return false;
  if (B2C_NOISE_RE.test(k)) return false;
  return true;
}

function base64UrlEncode(input: Buffer | string): string {
  return Buffer.from(input)
    .toString("base64")
    .replace(/=/g, "")
    .replace(/\+/g, "-")
    .replace(/\//g, "_");
}

async function getGoogleSearchConsoleToken(serviceAccountJson: string): Promise<string | null> {
  if (!serviceAccountJson || serviceAccountJson.trim().length < 30) return null;
  try {
    const sa = JSON.parse(serviceAccountJson) as {
      client_email?: string;
      private_key?: string;
      token_uri?: string;
    };
    if (!sa.client_email || !sa.private_key) return null;
    const now = Math.floor(Date.now() / 1000);
    const header = base64UrlEncode(JSON.stringify({ alg: "RS256", typ: "JWT" }));
    const claim = base64UrlEncode(
      JSON.stringify({
        iss: sa.client_email,
        scope: "https://www.googleapis.com/auth/webmasters.readonly",
        aud: sa.token_uri || "https://oauth2.googleapis.com/token",
        iat: now,
        exp: now + 3500,
      })
    );
    const signer = crypto.createSign("RSA-SHA256");
    signer.update(`${header}.${claim}`);
    const sig = base64UrlEncode(signer.sign(sa.private_key));

    const res = await fetch(sa.token_uri || "https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
        assertion: `${header}.${claim}.${sig}`,
      }),
    });
    if (!res.ok) return null;
    const data = await res.json();
    return data.access_token || null;
  } catch {
    return null;
  }
}

/**
 * Multi-Geo Google Search Console Sync (Captures Country + Query + Page impressions/CTR/position)
 */
export async function syncGscMultiGeoAnalytics(): Promise<{
  ok: boolean;
  rowsSynced: number;
  message: string;
}> {
  if (!isDatabaseConfigured()) {
    return { ok: false, rowsSynced: 0, message: "Database offline." };
  }
  const cfg = await getB2bSeoConfig();
  const token = await getGoogleSearchConsoleToken(cfg.gscServiceAccountJson);
  if (!token) {
    return { ok: false, rowsSynced: 0, message: "GSC Service Account JSON not configured yet." };
  }

  const endDate = new Date(Date.now() - 2 * 86400_000).toISOString().split("T")[0];
  const startDate = new Date(Date.now() - 30 * 86400_000).toISOString().split("T")[0];

  try {
    const encodedSite = encodeURIComponent(cfg.gscSiteUrl || SITE_URL);
    const res = await fetch(
      `https://www.googleapis.com/webmasters/v3/sites/${encodedSite}/searchAnalytics/query`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          startDate,
          endDate,
          dimensions: ["query", "page", "country"],
          rowLimit: 500,
        }),
      }
    );

    if (!res.ok) {
      return { ok: false, rowsSynced: 0, message: `GSC API HTTP ${res.status}` };
    }

    const data = await res.json();
    const rows = Array.isArray(data.rows) ? data.rows : [];
    const today = new Date(endDate);
    let synced = 0;

    for (const r of rows) {
      const [query, pageUrl, country] = r.keys || [];
      if (!query || !pageUrl || !isB2bExportRelevantKeyword(query)) continue;

      await prisma.seoGscMetric
        .upsert({
          where: {
            date_pageUrl_query_country: {
              date: today,
              pageUrl: String(pageUrl).slice(0, 250),
              query: String(query).slice(0, 190),
              country: String(country || "ALL").slice(0, 10),
            },
          },
          update: {
            clicks: Number(r.clicks || 0),
            impressions: Number(r.impressions || 0),
            ctr: Number(r.ctr || 0),
            position: Number(r.position || 0),
          },
          create: {
            date: today,
            pageUrl: String(pageUrl).slice(0, 250),
            query: String(query).slice(0, 190),
            country: String(country || "ALL").slice(0, 10),
            clicks: Number(r.clicks || 0),
            impressions: Number(r.impressions || 0),
            ctr: Number(r.ctr || 0),
            position: Number(r.position || 0),
          },
        })
        .catch(() => {});

      synced++;
    }

    return { ok: true, rowsSynced: synced, message: `Synced ${synced} Multi-Geo GSC query rows.` };
  } catch (err: unknown) {
    return {
      ok: false,
      rowsSynced: 0,
      message: err instanceof Error ? err.message : "GSC sync failed",
    };
  }
}

/**
 * DataForSEO Multi-Geo B2B Keyword Volume Enrichment (US, UK, Kenya, Algeria, Saudi Arabia, Uzbekistan)
 */
export async function enrichMultiGeoKeywordsWithDataForSeo(params: {
  keywords: string[];
  locationCode?: number; // 2840 = US, 2404 = Kenya, 2012 = Algeria, 2682 = Saudi Arabia
  languageCode?: string;
}): Promise<{ ok: boolean; enriched: number }> {
  if (!isDatabaseConfigured() || params.keywords.length === 0) {
    return { ok: false, enriched: 0 };
  }

  const cfg = await getB2bSeoConfig();
  if (!cfg.dataForSeoLogin || !cfg.dataForSeoPassword) {
    return { ok: false, enriched: 0 };
  }

  const basicAuth = Buffer.from(`${cfg.dataForSeoLogin}:${cfg.dataForSeoPassword}`).toString("base64");

  try {
    const res = await fetch(
      "https://api.dataforseo.com/v3/keywords_data/google_ads/search_volume/live",
      {
        method: "POST",
        headers: {
          Authorization: `Basic ${basicAuth}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify([
          {
            location_code: params.locationCode || 2840,
            language_code: params.languageCode || "en",
            keywords: params.keywords.slice(0, 50),
          },
        ]),
      }
    );

    if (!res.ok) return { ok: false, enriched: 0 };
    const payload = await res.json();
    const items = payload?.tasks?.[0]?.result || [];
    let count = 0;

    for (const item of items) {
      if (!item?.keyword) continue;
      await prisma.seoKeywordTarget
        .updateMany({
          where: { normalizedKeyword: String(item.keyword).toLowerCase() },
          data: {
            monthlySearchVolume: Number(item.search_volume || 0),
            cpcUsd: item.cpc ? Number(item.cpc) : null,
            lastCheckedAt: new Date(),
          },
        })
        .catch(() => {});
      count++;
    }

    return { ok: true, enriched: count };
  } catch {
    return { ok: false, enriched: 0 };
  }
}
