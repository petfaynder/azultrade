import crypto from "crypto";
import { prisma, isDatabaseConfigured } from "@/lib/db";
import { groupPairs, groupPoints, pagePath, readDays, syncSearchDays } from "./seo-daily";
import {
  site,
  fold,
  preset,
  installation,
  mentionsSite,
  ownDomain,
  competitorDomain,
  isSiteProperty,
} from "./site-profile";
import { paidLive } from "./seo-live-budget";

export interface SeoProviderRuntimeConfig {
  mode: "FULL_AUTO" | "SEMI_AUTO" | "PAUSED";
  maxBlogsPerDay: number;
  maxGuidesPerDay: number;
  maxMetaFixesPerDay: number;
  maxAuditRepairsPerDay: number;
  maxCountryHubsPerWeek: number;
  autoLocalize5Languages: boolean;
  siloWeights: Record<string, number>;
  litellmBaseUrl: string;
  litellmApiKey: string;
  gscSiteUrl: string;
  gscServiceAccountJson: string;
  serpbearUrl: string;
  serpbearApiKey: string;
  dataForSeoLogin: string;
  dataForSeoPassword: string;
  indexNowKey: string;
  monthlyReportEmail: string;
}

export const DEFAULT_SEO_AUTOPILOT_CONFIG: SeoProviderRuntimeConfig = {
  mode: "FULL_AUTO",
  maxBlogsPerDay: 1,
  maxGuidesPerDay: 1,
  maxMetaFixesPerDay: 5,
  maxAuditRepairsPerDay: 15,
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
  gscSiteUrl: process.env.GSC_SITE_URL || "sc-domain:" + installation.domain,
  gscServiceAccountJson: process.env.GSC_SERVICE_ACCOUNT_JSON || "",
  serpbearUrl: process.env.SERPBEAR_URL || "",
  serpbearApiKey: process.env.SERPBEAR_API_KEY || "",
  dataForSeoLogin: process.env.DATAFORSEO_LOGIN || "",
  dataForSeoPassword: process.env.DATAFORSEO_PASSWORD || "",
  indexNowKey: process.env.INDEXNOW_KEY || "azul7f9e3c2a1b4d8e6f0a5c9b2d4e8f",
  monthlyReportEmail: process.env.SEO_REPORT_EMAIL || "",
};

export interface TrackedCompetitor {
  domain: string;
  label: string;
  estMonthlyTraffic: number;
  organicKeywords: number;
  source: string;
  lastScannedAt: string;
}

export const DEFAULT_TRACKED_COMPETITORS: TrackedCompetitor[] = preset?.competitors ?? [];

export async function getTrackedCompetitors(): Promise<TrackedCompetitor[]> {
  if (!isDatabaseConfigured()) return DEFAULT_TRACKED_COMPETITORS;
  try {
    const row = await prisma.siteSetting.findUnique({ where: { key: "seo.competitors" } });
    const list = Array.isArray(row?.valueJson)
      ? (row.valueJson as unknown as TrackedCompetitor[])
      : DEFAULT_TRACKED_COMPETITORS;
    return list
      .flatMap((c) => {
        const domain = typeof c?.domain === "string" && competitorDomain(c.domain);
        return domain ? [{ ...c, domain }] : [];
      })
      .sort((a, b) => (b.estMonthlyTraffic || 0) - (a.estMonthlyTraffic || 0));
  } catch {
    return DEFAULT_TRACKED_COMPETITORS;
  }
}

export async function saveTrackedCompetitors(list: TrackedCompetitor[]): Promise<void> {
  if (!isDatabaseConfigured()) return;
  const sorted = [...list].sort((a, b) => (b.estMonthlyTraffic || 0) - (a.estMonthlyTraffic || 0));
  await prisma.siteSetting.upsert({
    where: { key: "seo.competitors" },
    create: { key: "seo.competitors", group: "SEO", valueJson: sorted as unknown as object },
    update: { valueJson: sorted as unknown as object },
  });
}

export async function getSeoAutopilotConfig(): Promise<SeoProviderRuntimeConfig> {
  if (!isDatabaseConfigured()) return DEFAULT_SEO_AUTOPILOT_CONFIG;
  try {
    const row = await prisma.siteSetting.findUnique({ where: { key: "seo.autopilot" } });
    if (row && (!row.valueJson || typeof row.valueJson !== "object" || Array.isArray(row.valueJson))) {
      return { ...DEFAULT_SEO_AUTOPILOT_CONFIG, mode: "PAUSED" };
    }
    if (row?.valueJson && typeof row.valueJson === "object") {
      const val = row.valueJson as Partial<SeoProviderRuntimeConfig>;
      if (val.mode !== undefined && !["PAUSED", "SEMI_AUTO", "FULL_AUTO"].includes(String(val.mode))) {
        return { ...DEFAULT_SEO_AUTOPILOT_CONFIG, mode: "PAUSED" };
      }
      const merged: SeoProviderRuntimeConfig = {
        ...DEFAULT_SEO_AUTOPILOT_CONFIG,
        ...val,
        siloWeights: {
          ...DEFAULT_SEO_AUTOPILOT_CONFIG.siloWeights,
          ...(val.siloWeights || {}),
        },
      };
      if (val.maxGuidesPerDay != null && val.maxBlogsPerDay == null) {
        merged.maxBlogsPerDay = val.maxGuidesPerDay;
      }
      return merged;
    }
  } catch {
    return { ...DEFAULT_SEO_AUTOPILOT_CONFIG, mode: "PAUSED" };
  }
  return DEFAULT_SEO_AUTOPILOT_CONFIG;
}

export const getB2bSeoConfig = getSeoAutopilotConfig;

export async function saveB2bSeoConfig(
  patch: Partial<SeoProviderRuntimeConfig>
): Promise<SeoProviderRuntimeConfig> {
  const current = await getSeoAutopilotConfig();
  const next: SeoProviderRuntimeConfig = {
    ...current,
    ...patch,
    siloWeights: {
      ...current.siloWeights,
      ...(patch.siloWeights || {}),
    },
  };
  if (patch.maxBlogsPerDay != null) next.maxGuidesPerDay = patch.maxBlogsPerDay;
  if (patch.maxGuidesPerDay != null && patch.maxBlogsPerDay == null) {
    next.maxBlogsPerDay = patch.maxGuidesPerDay;
  }
  if (isDatabaseConfigured()) {
    await prisma.siteSetting.upsert({
      where: { key: "seo.autopilot" },
      create: { key: "seo.autopilot", group: "SEO", valueJson: next as unknown as object },
      update: { valueJson: next as unknown as object },
    });
    if (patch.siloWeights) {
      for (const [slug, weight] of Object.entries(next.siloWeights)) {
        const w = Math.min(95, Math.max(5, Math.round(Number(weight) || 10)));
        await prisma.silo
          .updateMany({ where: { slug }, data: { priorityWeight: w } })
          .catch(() => {});
      }
    }
  }
  return next;
}

export function isCommerciallyRelevantKeyword(keyword: string): boolean {
  const k = (keyword || "").trim().toLowerCase();
  if (k.length < 4 || k.length > 110) return false;
  if (preset?.excludedQueries.test(k) || preset?.excludedBrands.test(k)) return false;
  if (site().isExcluded(k)) return false;
  if ([site().brand, site().domain, "www." + site().domain].some((v) => fold(k) === fold(v))) {
    return false;
  }
  return true;
}

export function discoverySeeds(now = Date.now()): string[] {
  const seeds = site().seeds;
  if (seeds.length <= 3) return seeds.slice();
  const start = (Math.floor(now / (7 * 86400000)) * 3) % seeds.length;
  return [...seeds.slice(start), ...seeds.slice(0, start)].slice(0, 3);
}

export function inferPreferredSerpType(
  keyword: string
): "SILO" | "CATEGORY" | "COUNTRY_HUB" | "PRODUCT" | "BLOG" {
  const k = keyword.toLowerCase();
  if (/\b(export\s+to|import\s+to|kenya|algeria|nigeria|morocco|uzbekistan|kazakhstan|egypt|iraq|saudi|tanzania|ethiopia)\b/.test(k)) {
    return "COUNTRY_HUB";
  }
  if (
    /\b(how\s+to|vs\b|comparison|guide|sizing|hs\s*code|checklist|container\s+capacity|maintenance|what\s+is|difference)\b/.test(
      k
    )
  ) {
    return "BLOG";
  }
  if (/\b(exporter|manufacturer|suppliers?|machinery|equipment|wholesale)\b/.test(k)) {
    return "CATEGORY";
  }
  return "PRODUCT";
}

export function inferClusterFromPath(path: string): string {
  const clean = (path || "").toLowerCase();
  if (clean.includes("construction-stone") || clean.includes("construction-marble")) {
    return "construction-stone";
  }
  if (clean.includes("industrial-equipment")) return "industrial-equipment";
  if (clean.includes("food-commodities")) return "food-commodities";
  return "agricultural-machinery";
}

function base64UrlEncode(input: Buffer | string): string {
  return Buffer.from(input)
    .toString("base64")
    .replace(/=/g, "")
    .replace(/\+/g, "-")
    .replace(/\//g, "_");
}

export async function getGoogleAccessToken(
  serviceAccountJsonStr: string,
  readOnly = false
): Promise<string | null> {
  if (!serviceAccountJsonStr || serviceAccountJsonStr.trim().length < 30) return null;
  try {
    const sa = JSON.parse(serviceAccountJsonStr) as {
      client_email?: string;
      private_key?: string;
    };
    if (!sa.client_email || !sa.private_key) return null;
    const endpoint = "https://oauth2.googleapis.com/token";
    const now = Math.floor(Date.now() / 1000);
    const header = base64UrlEncode(JSON.stringify({ alg: "RS256", typ: "JWT" }));
    const claim = base64UrlEncode(
      JSON.stringify({
        iss: sa.client_email,
        scope: "https://www.googleapis.com/auth/webmasters" + (readOnly ? ".readonly" : ""),
        aud: endpoint,
        iat: now,
        exp: now + 3500,
      })
    );
    const signer = crypto.createSign("RSA-SHA256");
    signer.update(`${header}.${claim}`);
    const signature = base64UrlEncode(signer.sign(sa.private_key));
    const jwt = `${header}.${claim}.${signature}`;

    const res = await fetch(endpoint, {
      method: "POST",
      signal: AbortSignal.timeout(15000),
      redirect: "error",
      cache: "no-store",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
        assertion: jwt,
      }),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { access_token?: string };
    return typeof data.access_token === "string" && data.access_token ? data.access_token : null;
  } catch {
    return null;
  }
}

export async function fetchGscPageDaily(days = 75): Promise<
  | {
      ok: true;
      rows: Array<{ page: string; date: string; clicks: number; impressions: number; position: number }>;
    }
  | { ok: false; error: string }
> {
  const cfg = await getSeoAutopilotConfig();
  if (!isSiteProperty(cfg.gscSiteUrl)) {
    return { ok: false, error: "Search Console mülkü site adresiyle uyuşmuyor." };
  }
  const token = await getGoogleAccessToken(cfg.gscServiceAccountJson, true);
  if (!token) {
    return { ok: false, error: "GSC erişim belirteci alınamadı (servis hesabı tanımlı değil/geçersiz)." };
  }
  try {
    const res = await fetch(
      `https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(cfg.gscSiteUrl)}/searchAnalytics/query`,
      {
        method: "POST",
        signal: AbortSignal.timeout(20000),
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          startDate: new Date(Date.now() - days * 86400000).toISOString().slice(0, 10),
          endDate: new Date().toISOString().slice(0, 10),
          dimensions: ["page", "date"],
          rowLimit: 25000,
        }),
      }
    );
    if (!res.ok) return { ok: false, error: `GSC API HTTP ${res.status}` };
    const json = (await res.json()) as {
      rows?: Array<{ keys: [string, string]; clicks: number; impressions: number; position: number }>;
    };
    return {
      ok: true,
      rows: (json.rows || []).map((r) => ({
        page: r.keys[0],
        date: r.keys[1],
        clicks: r.clicks || 0,
        impressions: r.impressions || 0,
        position: r.position || 0,
      })),
    };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

export async function fetchGscLiveQueryPages(days = 90): Promise<
  | {
      ok: true;
      days: number;
      rows: Array<{
        query: string;
        pageUrl: string;
        clicks: number;
        impressions: number;
        position: number | null;
      }>;
    }
  | { ok: false; error: string }
> {
  const safeDays = Math.min(180, Math.max(7, Math.round(days)));
  const cfg = await getSeoAutopilotConfig();
  if (!isSiteProperty(cfg.gscSiteUrl)) {
    return { ok: false, error: "Search Console mülkü site adresiyle uyuşmuyor." };
  }
  const token = await getGoogleAccessToken(cfg.gscServiceAccountJson, true);
  if (!token) {
    return { ok: false, error: "GSC erişim belirteci alınamadı (servis hesabı tanımlı değil/geçersiz)." };
  }
  try {
    const latest = await readDays("site", 1).catch(() => []);
    const endDate =
      latest[0]?.day || new Date().toLocaleDateString("sv-SE", { timeZone: "America/Los_Angeles" });
    const startDate = new Date(Date.parse(endDate) - (safeDays - 1) * 86400000)
      .toISOString()
      .slice(0, 10);
    const res = await fetch(
      `https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(cfg.gscSiteUrl)}/searchAnalytics/query`,
      {
        method: "POST",
        signal: AbortSignal.timeout(20000),
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          startDate,
          endDate,
          dimensions: ["query", "page"],
          dataState: "final",
          rowLimit: 300,
        }),
      }
    );
    if (!res.ok) return { ok: false, error: `GSC API HTTP ${res.status}` };
    const json = (await res.json()) as {
      rows?: Array<{ keys: [string, string]; clicks: number; impressions: number; position: number }>;
    };
    const rows = (json.rows || [])
      .map((r) => ({
        query: (r.keys?.[0] || "").trim(),
        pageUrl: (r.keys?.[1] || "").trim(),
        clicks: Math.round(r.clicks || 0),
        impressions: Math.round(r.impressions || 0),
        position: r.position != null ? Number(Number(r.position).toFixed(1)) : null,
      }))
      .filter((r) => r.query && r.pageUrl)
      .sort((a, b) => b.impressions - a.impressions || b.clicks - a.clicks);
    return { ok: true, days: safeDays, rows };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

export async function syncGscSearchAnalytics(days = 28): Promise<{
  connected: boolean;
  rowsSaved: number;
  discoveredKeywords: number;
  sitemapSubmitted: boolean;
  daily?: Awaited<ReturnType<typeof syncSearchDays>>;
  error?: string;
}> {
  const cfg = await getSeoAutopilotConfig();
  if (!isSiteProperty(cfg.gscSiteUrl)) {
    return {
      connected: false,
      rowsSaved: 0,
      discoveredKeywords: 0,
      sitemapSubmitted: false,
      error: "Search Console mülkü site adresiyle uyuşmuyor.",
    };
  }
  const token = await getGoogleAccessToken(cfg.gscServiceAccountJson);
  if (!token) {
    return {
      connected: false,
      rowsSaved: 0,
      discoveredKeywords: 0,
      sitemapSubmitted: false,
      error: "GSC Service Account JSON tanımlı değil.",
    };
  }

  const siteEncoded = encodeURIComponent(cfg.gscSiteUrl);
  let sitemapSubmitted = false;
  try {
    const baseUrl = installation.url;
    const smRes = await fetch(
      `https://www.googleapis.com/webmasters/v3/sites/${siteEncoded}/sitemaps/${encodeURIComponent(`${baseUrl}/sitemap.xml`)}`,
      {
        method: "PUT",
        headers: { Authorization: `Bearer ${token}` },
      }
    );
    sitemapSubmitted = smRes.ok;
  } catch {
    // ignore
  }

  try {
    const daily = await syncSearchDays(token, cfg.gscSiteUrl);
    const [series, pairDays] = await Promise.all([readDays("query", days), readDays("pair", 28)]);
    if (
      series.length !== 28 ||
      series[0].day !== daily.latest ||
      series.some((d, i) => d.truncated || pairDays[i]?.day !== d.day || pairDays[i].truncated)
    ) {
      return { connected: true, rowsSaved: 0, discoveredKeywords: 0, sitemapSubmitted, daily };
    }
    const pairs = groupPairs(pairDays);
    const byQuery = groupPoints(
      series.flatMap((d) => d.points),
      (r) => r.query
    );
    const primary = new Map<string, string>();
    for (const p of pairs) {
      if (!primary.has(p.query) && pagePath(p.page)) primary.set(p.query, pagePath(p.page));
    }

    let discoveredKeywords = 0;
    let rowsSaved = 0;
    const fields = {
      id: true,
      keyword: true,
      currentPosition: true,
      bestPosition: true,
      targetUrl: true,
      lastCheckedAt: true,
    } as const;
    const existing = new Map(
      (await prisma.seoKeywordTarget.findMany({ select: fields })).map((k) => [k.keyword, k])
    );

    for (const row of byQuery) {
      const query = row.query.trim().slice(0, 190);
      if (!isCommerciallyRelevantKeyword(query) || !row.impressions) continue;
      let old = existing.get(query);
      const path = primary.get(query)?.slice(0, 250) || null;
      const pos = row.position > 0 ? Number(row.position.toFixed(2)) : null;
      const stats = {
        currentPosition: pos,
        clicks28d: row.clicks,
        impressions28d: row.impressions,
        ctr28d: row.ctr,
        lastCheckedAt: new Date(daily.latest),
      };
      if (!old) {
        const score = Math.min(
          100,
          (pos && pos >= 8 && pos <= 50 ? 30 : 10) + Math.log10(row.impressions + 1) * 18
        );
        const added = await prisma.seoKeywordTarget.createMany({
          skipDuplicates: true,
          data: [
            {
              keyword: query,
              normalizedKeyword: query.toLowerCase(),
              targetLocale: site().language,
              targetCountry: site().country,
              clusterKey: inferClusterFromPath(path || ""),
              tier: pos && pos <= 25 ? 1 : 2,
              sourceTrack: "GSC_DISCOVERY",
              serpPreferredType: inferPreferredSerpType(query),
              opportunityScore: score,
              targetUrl: path,
              bestPosition: pos,
              ...stats,
            },
          ],
        });
        if (added.count) {
          discoveredKeywords++;
          rowsSaved++;
          continue;
        }
        old =
          (await prisma.seoKeywordTarget.findFirst({
            where: { keyword: query },
            select: fields,
          })) ?? undefined;
      }
      if (!old || (old.lastCheckedAt && old.lastCheckedAt >= stats.lastCheckedAt)) continue;
      const changed = await prisma.seoKeywordTarget.updateMany({
        where: { id: old.id, lastCheckedAt: old.lastCheckedAt },
        data: {
          ...stats,
          ...(old.currentPosition != null ? { previousPosition: old.currentPosition } : {}),
          ...(pos && (!old.bestPosition || pos < Number(old.bestPosition)) ? { bestPosition: pos } : {}),
          ...(!old.targetUrl && path ? { targetUrl: path } : {}),
        },
      });
      rowsSaved += changed.count;
    }
    return { connected: true, rowsSaved, discoveredKeywords, sitemapSubmitted, daily };
  } catch (err) {
    return {
      connected: false,
      rowsSaved: 0,
      discoveredKeywords: 0,
      sitemapSubmitted,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

export async function syncSerpBearRankings(): Promise<{
  connected: boolean;
  updatedCount: number;
  error?: string;
}> {
  const cfg = await getSeoAutopilotConfig();
  if (!cfg.serpbearUrl || !cfg.serpbearApiKey) {
    return { connected: false, updatedCount: 0, error: "SerpBear URL/Key tanımlı değil." };
  }
  try {
    const base = cfg.serpbearUrl.replace(/\/$/, "");
    const res = await fetch(`${base}/api/keywords?domain=${installation.domain}`, {
      headers: { Authorization: `Bearer ${cfg.serpbearApiKey}` },
    });
    if (!res.ok) return { connected: false, updatedCount: 0, error: `SerpBear HTTP ${res.status}` };
    const json = (await res.json()) as {
      keywords?: Array<{ keyword: string; position: number; url?: string; volume?: number }>;
    };
    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);
    let updatedCount = 0;

    for (const item of json.keywords || []) {
      const kw = (item.keyword || "").trim().slice(0, 190);
      if (!kw || site().isExcluded(kw)) continue;
      const pos = item.position > 0 ? item.position : null;

      let target = await prisma.seoKeywordTarget.findFirst({ where: { keyword: kw } });
      if (!target) {
        target = await prisma.seoKeywordTarget.create({
          data: {
            keyword: kw,
            normalizedKeyword: kw.toLowerCase(),
            targetLocale: site().language,
            targetCountry: site().country,
            clusterKey: "agricultural-machinery",
            tier: 1,
            sourceTrack: "CATALOG_DRIVEN",
            serpPreferredType: inferPreferredSerpType(kw),
            monthlySearchVolume: item.volume || 0,
            targetUrl: item.url || null,
          },
        });
      }
      await prisma.seoRankSnapshot
        .upsert({
          where: {
            keywordTargetId_date_source: {
              keywordTargetId: target.id,
              date: today,
              source: "SERPBEAR",
            },
          },
          create: {
            keywordTargetId: target.id,
            date: today,
            position: pos,
            url: item.url?.slice(0, 250) || null,
            source: "SERPBEAR",
          },
          update: {
            position: pos,
            url: item.url?.slice(0, 250) || null,
          },
        })
        .catch(() => {});
      updatedCount++;
    }
    return { connected: true, updatedCount };
  } catch (err) {
    return {
      connected: false,
      updatedCount: 0,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

export async function probeChatGptWithWebSearch(prompt: string): Promise<{
  ok: boolean;
  mentioned: boolean;
  snippet: string;
  citedDomains: string[];
  error?: string;
}> {
  const cfg = await getSeoAutopilotConfig();
  if (!cfg.dataForSeoLogin || !cfg.dataForSeoPassword) {
    return {
      ok: false,
      mentioned: false,
      snippet: "",
      citedDomains: [],
      error: "DataForSEO bilgileri tanımlı değil.",
    };
  }
  try {
    const auth = Buffer.from(`${cfg.dataForSeoLogin}:${cfg.dataForSeoPassword}`).toString("base64");
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 90_000);
    const res = await paidLive("GEO_WEB", {
      method: "POST",
      headers: { Authorization: `Basic ${auth}`, "Content-Type": "application/json" },
      body: JSON.stringify([
        {
          user_prompt: prompt,
          model_name: "gpt-4.1-mini",
          web_search: true,
          web_search_country_iso_code: site().country,
          max_output_tokens: 700,
        },
      ]),
      signal: ctrl.signal,
    });
    clearTimeout(timer);
    if (!res.ok) {
      return { ok: false, mentioned: false, snippet: "", citedDomains: [], error: `HTTP ${res.status}` };
    }
    const json = (await res.json()) as {
      tasks?: Array<{
        status_code?: number;
        status_message?: string;
        result?: Array<{
          web_search?: boolean;
          items?: Array<{
            type: string;
            sections?: Array<{ text?: string; annotations?: Array<{ url?: string }> }>;
          }>;
        }>;
      }>;
    };
    const task = json.tasks?.[0];
    if (!task || (task.status_code && task.status_code !== 20000)) {
      return {
        ok: false,
        mentioned: false,
        snippet: "",
        citedDomains: [],
        error: `DataForSEO ${task?.status_code ?? "?"}: ${task?.status_message || "yanıt yok"}`,
      };
    }
    const result = task.result?.[0];
    const sections =
      result?.items?.filter((item) => item.type === "message").flatMap((item) => item.sections || []) || [];
    const answer = sections
      .map((s) => s.text || "")
      .join("\n")
      .trim();
    if (!answer || result?.web_search === false) {
      return {
        ok: false,
        mentioned: false,
        snippet: "",
        citedDomains: [],
        error: "Web aramalı bir yanıt alınamadı.",
      };
    }
    const domains = new Set<string>();
    for (const section of sections) {
      for (const citation of section.annotations || []) {
        if (!citation.url) continue;
        try {
          const url = new URL(citation.url);
          if (["http:", "https:"].includes(url.protocol)) domains.add(url.hostname);
        } catch {
          // ignore
        }
      }
    }
    return {
      ok: true,
      mentioned: mentionsSite(answer) || [...domains].some(ownDomain),
      snippet: answer.slice(0, 600),
      citedDomains: [...domains].slice(0, 12),
    };
  } catch (err) {
    return {
      ok: false,
      mentioned: false,
      snippet: "",
      citedDomains: [],
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

const NON_NICHE_DOMAINS = [
  installation.domain,
  "google.com",
  "blogspot.com",
  "wordpress.com",
  "medium.com",
  "linkedin.com",
  "facebook.com",
  "instagram.com",
  "youtube.com",
  "tiktok.com",
  "x.com",
  "twitter.com",
  "wikipedia.org",
  "reddit.com",
  "quora.com",
  "alibaba.com",
  "made-in-china.com",
  "indiamart.com",
  "globalsources.com",
  "amazon.com",
  "ebay.com",
  "walmart.com",
];

export async function discoverCompetitorKeywordsWithDataForSeo(options?: {
  seedQueries?: string[];
  maxCompetitors?: number;
  maxKeywordsPerCompetitor?: number;
  minVolume?: number;
}): Promise<{
  connected: boolean;
  competitorsFound: string[];
  keywordsImported: number;
  keywordsUpdated: number;
  completed?: number;
  gaps?: number;
  source?: string;
  error?: string;
}> {
  const cfg = await getSeoAutopilotConfig();
  if (!cfg.dataForSeoLogin || !cfg.dataForSeoPassword) {
    return {
      connected: false,
      competitorsFound: [],
      keywordsImported: 0,
      keywordsUpdated: 0,
      error: "DataForSEO bilgileri tanımlı değil.",
    };
  }

  const auth = Buffer.from(`${cfg.dataForSeoLogin}:${cfg.dataForSeoPassword}`).toString("base64");
  const maxCompetitors = Math.min(5, Math.max(1, options?.maxCompetitors ?? 3));
  const maxKwPerComp = Math.min(100, Math.max(20, options?.maxKeywordsPerCompetitor ?? 50));
  const minVolume = options?.minVolume ?? 40;

  const domainHits = new Map<string, number>();
  const measured = new Map<string, number | null>();
  const failures: string[] = [];
  let completed = 0;
  let gaps = 0;

  const recent = await prisma.seoProviderTask.findMany({
    where: { kind: "SERP", state: "DONE", createdAt: { gte: new Date(Date.now() - 7 * 86400000) } },
    orderBy: { createdAt: "desc" },
    select: { result: true, request: true },
  });

  for (const row of recent) {
    const request = row.request as { keyword: string; location_code: number; language_code: string };
    if (
      request.location_code !== site().locationCode ||
      request.language_code !== site().language ||
      site().isExcluded(request.keyword) ||
      (options?.seedQueries && !options.seedQueries.includes(request.keyword))
    ) {
      continue;
    }
    const result = row.result as { position?: number | null; competitors?: string[] } | null;
    const term = fold(request.keyword);
    if (!measured.has(term) && result && (result.position === null || typeof result.position === "number")) {
      measured.set(term, result.position);
    }
    for (const host of result?.competitors || []) {
      const dom = competitorDomain(host);
      if (
        !dom ||
        preset?.excludedDomains.includes(dom) ||
        NON_NICHE_DOMAINS.some((ex) => dom === ex || dom.endsWith("." + ex))
      ) {
        continue;
      }
      domainHits.set(dom, (domainHits.get(dom) || 0) + 1);
    }
  }

  const discovered = [...domainHits.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, maxCompetitors)
    .map(([d]) => d);
  const savedComps = await getTrackedCompetitors();
  const competitorsFound =
    discovered.length > 0
      ? discovered
      : savedComps
          .filter((c) => !preset?.excludedDomains.includes(c.domain))
          .slice(0, maxCompetitors)
          .map((c) => c.domain);

  const competitorBrandRoots = competitorsFound
    .map((d) => d.split(".")[0] || "")
    .filter((root) => root.length >= 4 && !preset?.commonRoots.includes(root));

  const categories = await prisma.category.findMany({
    where: { isActive: true },
    select: { id: true, name: true, slug: true, siloId: true, silo: { select: { slug: true } } },
  });

  let keywordsImported = 0;
  let keywordsUpdated = 0;

  for (const domain of competitorsFound) {
    try {
      const res = await paidLive("COMPETITOR", {
        method: "POST",
        headers: { Authorization: `Basic ${auth}`, "Content-Type": "application/json" },
        body: JSON.stringify([
          {
            target: domain,
            location_code: site().locationCode,
            language_code: site().language,
            limit: maxKwPerComp,
            order_by: ["keyword_data.keyword_info.search_volume,desc"],
            filters: [
              ["ranked_serp_element.serp_item.rank_group", "<=", 20],
              "and",
              ["keyword_data.keyword_info.search_volume", ">=", minVolume],
            ],
          },
        ]),
      });
      if (!res.ok) continue;
      const json = (await res.json()) as {
        tasks?: Array<{
          result?: Array<{
            items?: Array<{
              keyword_data?: {
                keyword?: string;
                keyword_info?: { search_volume?: number; cpc?: number };
                keyword_properties?: { keyword_difficulty?: number };
              };
            }>;
          }>;
        }>;
      };
      const items = json.tasks?.[0]?.result?.[0]?.items;
      if (!Array.isArray(items)) throw Error("Rakip sonuçları eksik.");
      completed++;

      for (const item of items) {
        const rawKw = (item.keyword_data?.keyword || "").trim();
        const kw = rawKw.toLowerCase().slice(0, 185);
        if (!kw || !isCommerciallyRelevantKeyword(kw) || !site().relevant(kw)) continue;
        if (competitorBrandRoots.some((root) => kw.includes(root))) continue;

        const vol = Number(item.keyword_data?.keyword_info?.search_volume || 0);
        if (vol < minVolume) continue;
        const kd = item.keyword_data?.keyword_properties?.keyword_difficulty ?? 30;

        const kwTokens = kw.split(/\s+/).filter((t) => t.length >= 3);
        let matchedCat: (typeof categories)[number] | null = null;
        let bestOverlap = 0;
        for (const c of categories) {
          const catText = `${c.name.toLowerCase()} ${c.slug.replace(/-/g, " ")}`;
          const overlap = kwTokens.filter((t) => catText.includes(t)).length;
          if (overlap > bestOverlap) {
            bestOverlap = overlap;
            matchedCat = c;
          }
        }

        const own = measured.get(fold(kw));
        if (own != null && own <= 20) continue;
        const gap = own === null || (own != null && own > 20);
        const serpType = inferPreferredSerpType(kw);
        const oppScore = Number(
          Math.min(
            99,
            Math.log10(vol + 10) * 24 + Math.max(0, 35 - kd * 0.4) + (bestOverlap > 0 ? 12 : 0)
          ).toFixed(2)
        );

        const existing = await prisma.seoKeywordTarget.findFirst({ where: { keyword: kw } });
        if (existing && existing.status !== "ACTIVE") continue;
        if (gap) gaps++;
        const siloSlug = matchedCat?.silo?.slug || "agricultural-machinery";

        if (!existing) {
          await prisma.seoKeywordTarget
            .create({
              data: {
                siloId: matchedCat?.siloId || null,
                keyword: kw,
                normalizedKeyword: kw,
                targetLocale: site().language,
                targetCountry: site().country,
                clusterKey: siloSlug,
                tier: vol >= 1000 ? 1 : vol >= 250 ? 2 : 3,
                sourceTrack: "COMPETITOR_GAP",
                intentType: serpType === "BLOG" ? "TECHNICAL_GUIDE" : "COMMERCIAL_B2B",
                serpPreferredType: serpType,
                status: "ACTIVE",
                monthlySearchVolume: vol,
                keywordDifficulty: kd,
                opportunityScore: oppScore,
                catalogMatchScore: bestOverlap > 0 ? 0.92 : 0.72,
                targetUrl: matchedCat ? `/en/${siloSlug}/category/${matchedCat.slug}` : null,
                targetEntityType: matchedCat ? "CATEGORY" : null,
                targetEntityId: matchedCat?.id || null,
                notes: `Rakip kaynak: ${domain} • ${gap ? "İlk 20 dışında" : "Sıra ölçümü bekleniyor"}`,
              },
            })
            .then(() => {
              keywordsImported++;
            })
            .catch(() => {});
        } else {
          await prisma.seoKeywordTarget
            .update({
              where: { id: existing.id },
              data: {
                monthlySearchVolume: vol,
                keywordDifficulty: kd,
                opportunityScore: oppScore,
              },
            })
            .then(() => {
              keywordsUpdated++;
            })
            .catch(() => {});
        }
      }
    } catch (err) {
      const msg =
        err instanceof Error && /^(HTTP |Live |Ücretli |Aynı Live|Rakip )/.test(err.message)
          ? err.message.slice(0, 100)
          : "Sorgu veya kayıt başarısız";
      failures.push(domain + " • " + msg);
    }
  }

  return {
    connected: completed > 0,
    source: discovered.length ? "SERP" : "Kayıtlı liste",
    completed,
    gaps,
    competitorsFound,
    keywordsImported,
    keywordsUpdated,
    error: failures.join(" | ") || (!completed ? "Analiz edilecek rakip bulunamadı (Live kapalı olabilir)." : undefined),
  };
}

export async function fetchGoogleAutocomplete(seed: string): Promise<string[]> {
  if (!seed.trim() || site().isExcluded(seed)) return [];
  try {
    const res = await fetch(
      `https://suggestqueries.google.com/complete/search?client=firefox&hl=${site().language}&gl=${site().country}&q=${encodeURIComponent(seed)}`,
      { signal: AbortSignal.timeout(4500) }
    );
    if (!res.ok) return [];
    const json = (await res.json()) as [string, string[]];
    return Array.isArray(json?.[1]) ? json[1].slice(0, 10) : [];
  } catch {
    return [];
  }
}

/**
 * Dual-Track B2B Keyword Miner:
 * Track 1: Catalog & Silo Driven (weighted 70% toward Agricultural Machinery locomotive)
 * Track 2: Google Global Autocomplete + Country Import Corridor Intent
 */
export async function runDualTrackKeywordMining(): Promise<{
  catalogKeywordsAdded: number;
  autocompleteKeywordsAdded: number;
  countryIntentAdded: number;
}> {
  if (!isDatabaseConfigured()) {
    return { catalogKeywordsAdded: 0, autocompleteKeywordsAdded: 0, countryIntentAdded: 0 };
  }

  const [silos, categories, products, hubs] = await Promise.all([
    prisma.silo.findMany({ where: { isActive: true }, orderBy: { priorityWeight: "desc" } }),
    prisma.category.findMany({
      where: { isActive: true },
      include: { silo: { select: { slug: true, priorityWeight: true } } },
    }),
    prisma.product.findMany({
      where: { status: "active" },
      include: { silo: { select: { slug: true, priorityWeight: true } } },
      take: 80,
    }),
    prisma.countryTradeHub.findMany({
      where: { status: "published" },
      include: { silo: { select: { slug: true } } },
      take: 30,
    }),
  ]);

  let catalogKeywordsAdded = 0;
  let autocompleteKeywordsAdded = 0;
  let countryIntentAdded = 0;

  for (const c of categories) {
    const siloSlug = c.silo?.slug || "agricultural-machinery";
    const weightBoost = (c.silo?.priorityWeight || 20) >= 60 ? 18 : 6;
    const phrases = [
      `${c.name.toLowerCase()} exporter turkey`,
      `${c.name.toLowerCase()} wholesale manufacturer`,
      `${c.name.toLowerCase()} 40ft container sizing guide`,
    ];
    for (const kw of phrases) {
      if (!isCommerciallyRelevantKeyword(kw)) continue;
      const added = await prisma.seoKeywordTarget.createMany({
        skipDuplicates: true,
        data: [
          {
            siloId: c.siloId,
            keyword: kw.slice(0, 185),
            normalizedKeyword: kw.slice(0, 185),
            targetLocale: site().language,
            targetCountry: site().country,
            clusterKey: siloSlug,
            tier: 2,
            sourceTrack: "CATALOG_DRIVEN",
            intentType: kw.includes("guide") ? "TECHNICAL_GUIDE" : "COMMERCIAL_B2B",
            serpPreferredType: inferPreferredSerpType(kw),
            opportunityScore: Math.min(95, 58 + weightBoost),
            targetUrl: `/en/${siloSlug}/category/${c.slug}`,
            targetEntityType: "CATEGORY",
            targetEntityId: c.id,
          },
        ],
      });
      catalogKeywordsAdded += added.count;
    }
  }

  for (const p of products.slice(0, 30)) {
    const siloSlug = p.silo?.slug || "agricultural-machinery";
    const weightBoost = (p.silo?.priorityWeight || 20) >= 60 ? 16 : 5;
    const kw = `${p.name.toLowerCase()} fob turkey`.slice(0, 185);
    if (!isCommerciallyRelevantKeyword(kw)) continue;
    const added = await prisma.seoKeywordTarget.createMany({
      skipDuplicates: true,
      data: [
        {
          siloId: p.siloId,
          keyword: kw,
          normalizedKeyword: kw,
          targetLocale: site().language,
          targetCountry: site().country,
          clusterKey: siloSlug,
          tier: 2,
          sourceTrack: "CATALOG_DRIVEN",
          intentType: "TRANSACTIONAL_RFQ",
          serpPreferredType: "PRODUCT",
          opportunityScore: Math.min(95, 55 + weightBoost),
          targetUrl: `/en/${siloSlug}/products/${p.slug}`,
          targetEntityType: "PRODUCT",
          targetEntityId: p.id,
        },
      ],
    });
    catalogKeywordsAdded += added.count;
  }

  for (const hub of hubs) {
    const siloSlug = hub.silo?.slug || "agricultural-machinery";
    const label = siloSlug.replace(/-/g, " ");
    const kw = `${label} export to ${hub.countryName.toLowerCase()}`.slice(0, 185);
    const added = await prisma.seoKeywordTarget.createMany({
      skipDuplicates: true,
      data: [
        {
          siloId: hub.siloId,
          keyword: kw,
          normalizedKeyword: kw,
          targetLocale: site().language,
          targetCountry: hub.countryCode || site().country,
          clusterKey: siloSlug,
          tier: 2,
          sourceTrack: "COUNTRY_IMPORT_INTENT",
          intentType: "IMPORT_LOGISTICS",
          serpPreferredType: "COUNTRY_HUB",
          opportunityScore: 76,
          targetUrl: `/en/${siloSlug}/export-to/${hub.countrySlug}`,
          targetEntityType: "COUNTRY_HUB",
          targetEntityId: hub.id,
        },
      ],
    });
    countryIntentAdded += added.count;
  }

  // Autocomplete expansion on top seeds (prioritizing primary locomotive silo)
  const primarySilo = silos[0];
  for (const seed of site().seeds.slice(0, 5)) {
    const suggestions = await fetchGoogleAutocomplete(seed);
    for (const sug of suggestions) {
      const kw = sug.trim().toLowerCase().slice(0, 185);
      if (!isCommerciallyRelevantKeyword(kw) || !site().relevant(kw)) continue;
      const added = await prisma.seoKeywordTarget.createMany({
        skipDuplicates: true,
        data: [
          {
            siloId: primarySilo?.id || null,
            keyword: kw,
            normalizedKeyword: kw,
            targetLocale: site().language,
            targetCountry: site().country,
            clusterKey: primarySilo?.slug || "agricultural-machinery",
            tier: 3,
            sourceTrack: "GSC_DISCOVERY",
            intentType: inferPreferredSerpType(kw) === "BLOG" ? "TECHNICAL_GUIDE" : "COMMERCIAL_B2B",
            serpPreferredType: inferPreferredSerpType(kw),
            opportunityScore: 62,
          },
        ],
      });
      autocompleteKeywordsAdded += added.count;
    }
  }

  return { catalogKeywordsAdded, autocompleteKeywordsAdded, countryIntentAdded };
}
