import { prisma, isDatabaseConfigured } from "@/lib/db";
import { type ReportPeriod } from "@/lib/report-calendar";
import { isSiteProperty } from "./site-profile";
import { getGoogleAccessToken, getSeoAutopilotConfig } from "./seo-data-providers";
import { combine, groupPoints, pagePath, type SearchPoint } from "./seo-daily";

const dimensions = {
  history: ["date", "query"],
  site: ["date"],
  query: ["query"],
  page: ["page"],
  pair: ["query", "page"],
  device: ["device"],
  ai: ["date"],
};
type Scope = keyof typeof dimensions;
type Batch = {
  rows: SearchPoint[];
  partial?: string;
  archive?: boolean;
  missing?: boolean;
  truncated?: boolean;
};
type GoogleRow = { keys: string[]; clicks: number; impressions: number; position?: number };

async function fetchPeriod(
  scope: Scope,
  start: string,
  end: string,
  endpoint: string,
  token: string
): Promise<Batch> {
  const rows: SearchPoint[] = [];
  let partial: string | undefined;
  for (let offset = 0; ; offset += 25000) {
    const res = await fetch(endpoint, {
      method: "POST",
      redirect: "error",
      cache: "no-store",
      signal: AbortSignal.timeout(20000),
      headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
      body: JSON.stringify({
        startDate: start,
        endDate: end,
        type: "web",
        dataState: "all",
        dimensions: dimensions[scope],
        ...(scope === "ai" ? { scope: "generativeAi" } : {}),
        rowLimit: 25000,
        startRow: offset,
      }),
    });
    if (!res.ok) throw Error("Search Console " + res.status);
    const data = (await res.json()) as {
      rows?: GoogleRow[];
      metadata?: { firstIncompleteDate?: string };
    };
    partial ??= data.metadata?.firstIncompleteDate;
    const items = data.rows ?? [];
    for (const r of items) {
      if (!Array.isArray(r.keys) || !Number.isFinite(r.clicks) || !Number.isFinite(r.impressions)) {
        throw Error("GSC verisi geçersiz.");
      }
      const key = (name: string) => r.keys[dimensions[scope].indexOf(name)] || "";
      rows.push({
        day: key("date"),
        page: key("page"),
        query: key("query"),
        device: key("device"),
        impressions: r.impressions,
        clicks: r.clicks,
        position: r.position ?? 0,
      });
    }
    if (items.length < 25000) break;
    if (offset >= 25000) return { rows, partial, truncated: true };
  }
  return { rows, partial };
}

async function archived(scope: Scope, start: string, end: string): Promise<Batch> {
  if (!isDatabaseConfigured()) return { archive: true, missing: true, rows: [] };
  const days = await prisma.seoSearchDay.findMany({
    where: {
      scope: scope === "history" ? "query" : scope,
      day: { gte: new Date(start), lte: new Date(end) },
    },
    orderBy: { day: "asc" },
  });
  const rows = days.flatMap((d) => d.payload as unknown as SearchPoint[]);
  const missing = days.length !== 1 + (Date.parse(end) - Date.parse(start)) / 86400000;
  return {
    archive: true,
    missing,
    truncated: days.some((d) => d.truncated),
    rows:
      scope === "site" || scope === "ai" || scope === "history"
        ? rows
        : groupPoints(rows, (r) => JSON.stringify([r.query, r.page, r.device])),
  };
}

const round = (v: number) => Math.round(v * 100) / 100;
export function metric(r: Pick<SearchPoint, "clicks" | "impressions" | "position">) {
  return {
    clicks: r.clicks,
    impressions: r.impressions,
    ctr: r.impressions ? round((100 * r.clicks) / r.impressions) : null,
    position: r.position > 0 ? round(r.position) : null,
  };
}
export type Metric = ReturnType<typeof metric>;

const bands = (rows: SearchPoint[]) => ({
  total: rows.length,
  top3: rows.filter((r) => r.position > 0 && r.position <= 3).length,
  top10: rows.filter((r) => r.position > 0 && r.position <= 10).length,
  solid10: rows.filter((r) => r.position > 0 && r.position <= 10 && r.impressions >= 3).length,
  near: rows.filter((r) => r.position > 10 && r.position <= 20).length,
});

export const termKey = (s: string) => s.trim().normalize("NFC").toLowerCase();

export function compareRows(
  current: SearchPoint[],
  previous: SearchPoint[],
  key: (r: SearchPoint) => string
) {
  const latest = new Map(current.map((r) => [key(r), metric(r)]));
  const before = new Map(previous.map((r) => [key(r), metric(r)]));
  return [...new Set([...latest.keys(), ...before.keys()])]
    .map((name) => {
      const now = latest.get(name) ?? null;
      const prev = before.get(name) ?? null;
      return {
        name,
        now,
        prev,
        delta: now?.position && prev?.position ? round(prev.position - now.position) : null,
      };
    })
    .sort((a, b) => (b.now?.impressions ?? 0) - (a.now?.impressions ?? 0));
}

export async function readReportSearch(range: ReportPeriod) {
  const cfg = await getSeoAutopilotConfig();
  const token = isSiteProperty(cfg.gscSiteUrl)
    ? await getGoogleAccessToken(cfg.gscServiceAccountJson, true).catch(() => null)
    : null;
  const endpoint =
    "https://www.googleapis.com/webmasters/v3/sites/" +
    encodeURIComponent(cfg.gscSiteUrl) +
    "/searchAnalytics/query";
  const notes: string[] = [];

  async function period(start: string, end: string, prior: boolean) {
    const get = async (scope: Scope): Promise<Batch> => {
      if (token) {
        try {
          return await fetchPeriod(scope, start, end, endpoint, token);
        } catch {
          // fall back to daily archive
        }
      }
      return archived(scope, start, end);
    };
    const [siteBatch, query, page, device, ai, pair, history] = await Promise.all([
      get("site"),
      get("query"),
      get("page"),
      get("device"),
      get("ai"),
      prior ? Promise.resolve<Batch>({ rows: [] }) : get("pair"),
      prior ? Promise.resolve<Batch>({ rows: [] }) : get("history"),
    ]);
    const parts = { site: siteBatch, query, page, device, ai, pair, history };
    const names = {
      history: "günlük sorgu",
      site: "günlük",
      query: "sorgu",
      page: "sayfa",
      device: "cihaz",
      ai: "Google AI",
      pair: "sorgu ve sayfa",
    };
    for (const k of Object.keys(parts) as Scope[]) {
      const p = parts[k];
      if (p.archive || p.truncated) {
        notes.push(
          (prior ? "Önceki dönem" : "Seçili dönem") +
            " • " +
            names[k] +
            (p.archive ? " verisi günlük arşivden alındı" : "") +
            (p.missing ? " • eksik gün var" : "") +
            (p.truncated ? " • satır sınırına ulaşıldı" : "")
        );
      }
    }
    const daily = siteBatch.rows
      .map((r) => ({ day: r.day, ...metric(r) }))
      .sort((a, b) => a.day.localeCompare(b.day));
    const summary = {
      start,
      end,
      days: daily.length,
      first: daily[0]?.day ?? null,
      through: daily.at(-1)?.day ?? null,
      partial: siteBatch.partial ?? null,
      totals: daily.length ? metric(combine(siteBatch.rows)) : null,
      ranks: query.rows.length ? bands(query.rows) : null,
      ai: ai.rows.length ? metric(combine(ai.rows)) : null,
    };
    return {
      summary,
      daily,
      query: query.rows,
      page: page.rows,
      device: device.rows,
      pair: pair.rows,
      history: history.rows,
    };
  }

  const now = await period(range.start, range.end, false);
  const before = await period(range.previousStart, range.previousEnd, true);
  const urls = new Map<string, SearchPoint>();
  for (const r of now.pair) {
    const k = termKey(r.query);
    const old = urls.get(k);
    if (!old || old.clicks < r.clicks || (old.clicks === r.clicks && old.impressions < r.impressions)) {
      urls.set(k, r);
    }
  }
  const frequency = new Map<string, { seen: number; top10: number; top3: number }>();
  for (const point of now.history) {
    const n = frequency.get(point.query) ?? { seen: 0, top10: 0, top3: 0 };
    n.seen++;
    if (point.position > 0 && point.position <= 10) n.top10++;
    if (point.position > 0 && point.position <= 3) n.top3++;
    frequency.set(point.query, n);
  }
  const terms = compareRows(now.query, before.query, (r) => r.query).map((r) => ({
    ...r,
    frequency: frequency.get(r.name) ?? null,
    path: pagePath(urls.get(termKey(r.name))?.page || ""),
  }));
  const pages = compareRows(now.page, before.page, (r) => r.page);
  const devices = compareRows(now.device, before.device, (r) => r.device);
  return {
    summary: now.summary,
    previous: before.summary,
    daily: now.daily,
    notes,
    terms,
    pages,
    devices,
  };
}
