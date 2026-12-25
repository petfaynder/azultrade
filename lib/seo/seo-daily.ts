import { prisma, isDatabaseConfigured } from "@/lib/db";
import { installation, ownDomain } from "./site-profile";

export const DAY = 86400000;
export const iso = (time: number) => new Date(time).toISOString().slice(0, 10);

export type SearchPoint = {
  day: string;
  page: string;
  query: string;
  device: string;
  clicks: number;
  impressions: number;
  position: number;
};

const dimensions = {
  site: ["date"],
  page: ["page"],
  pair: ["query", "page"],
  query: ["query"],
  device: ["device"],
  ai: ["date"],
};

type Scope = keyof typeof dimensions;
type Row = { keys: string[]; clicks: number; impressions: number; position?: number };
type Day = { day: string; points: SearchPoint[]; truncated: boolean };

export function pagePath(raw: string) {
  try {
    const url = new URL(raw, installation.url);
    if (!raw || !ownDomain(url.hostname) || !/^https?:$/.test(url.protocol)) return "";
    return decodeURI(url.pathname).normalize("NFC").toLowerCase().replace(/\/+$/, "") || "/";
  } catch {
    return "";
  }
}

export function combine(rows: SearchPoint[]) {
  let clicks = 0;
  let impressions = 0;
  let weighted = 0;
  let measured = 0;
  for (const r of rows) {
    clicks += r.clicks;
    impressions += r.impressions;
    if (r.position > 0) {
      weighted += r.position * r.impressions;
      measured += r.impressions;
    }
  }
  return {
    clicks,
    impressions,
    ctr: impressions ? clicks / impressions : 0,
    position: measured ? weighted / measured : 0,
  };
}

export function groupPoints(rows: SearchPoint[], key: (p: SearchPoint) => string) {
  const groups = new Map<string, SearchPoint[]>();
  for (const row of rows) {
    const k = key(row);
    const bucket = groups.get(k) || [];
    bucket.push(row);
    groups.set(k, bucket);
  }
  return [...groups.values()]
    .map((group) => ({ ...group[0], ...combine(group) }))
    .sort((a, b) => b.impressions - a.impressions);
}

export async function readDays(scope: Scope, take: number, end?: string): Promise<Day[]> {
  if (!isDatabaseConfigured()) return [];
  const rows = await prisma.seoSearchDay.findMany({
    where: { scope, ...(end ? { day: { lte: new Date(end) } } : {}) },
    orderBy: { day: "desc" },
    take,
  });
  const result: Day[] = [];
  for (const row of rows) {
    const day = iso(row.day.getTime());
    if (result.length && iso(Date.parse(result[0].day) - result.length * DAY) !== day) break;
    result.push({ day, points: row.payload as unknown as SearchPoint[], truncated: row.truncated });
  }
  return result;
}

export async function aggregatePairs() {
  const days = await readDays("pair", 28);
  if (days.some((d) => d.truncated)) return [];
  return groupPairs(days);
}

export function groupPairs(days: Day[]) {
  return groupPoints(
    days.flatMap((d) => d.points),
    (r) => JSON.stringify([r.query, r.page])
  );
}

export function comparePeriods(days: Day[], length: number) {
  const total = (group: Day[]) =>
    group.length === length && group.every((d) => !d.truncated)
      ? combine(group.flatMap((d) => d.points))
      : null;
  return { length, current: total(days.slice(0, length)), previous: total(days.slice(length, 2 * length)) };
}

export function conflicts(rows: SearchPoint[]) {
  const pairs = groupPoints(rows, (r) => JSON.stringify([r.query, pagePath(r.page)]));
  const grouped = new Map<string, SearchPoint[]>();
  for (const p of pairs) {
    if (!pagePath(p.page) || p.impressions < 3) continue;
    const set = grouped.get(p.query) || [];
    set.push(p);
    grouped.set(p.query, set);
  }
  return [...grouped.values()]
    .filter((group) => group.length > 1)
    .map(([a, b]) => ({
      query: a.query,
      first: pagePath(a.page),
      second: pagePath(b.page),
      impressions: a.impressions + b.impressions,
    }));
}

export async function searchSummary() {
  const [siteDays, ai, query, pair, device, pages] = await Promise.all([
    readDays("site", 180),
    readDays("ai", 14),
    readDays("query", 14),
    readDays("pair", 28),
    readDays("device", 14),
    readDays("page", 14),
  ]);
  if (!siteDays.length) return null;
  const pairRows = pair[0]?.day === siteDays[0].day ? groupPairs(pair) : [];
  const week = groupPoints(
    query.slice(0, 7).flatMap((d) => d.points),
    (p) => p.query
  );
  const ranked = week.filter((q) => q.position > 0 && q.impressions >= 10);
  const breakdown = (days: Day[], key: (p: SearchPoint) => string) => {
    if (days.length < 14 || days[0].day !== siteDays[0].day || days.some((d) => d.truncated)) return [];
    const prev = groupPoints(
      days.slice(7).flatMap((d) => d.points),
      key
    );
    const now = groupPoints(
      days.slice(0, 7).flatMap((d) => d.points),
      key
    );
    const delta = new Map(prev.map((p) => [key(p), -p.clicks]));
    for (const point of now) delta.set(key(point), (delta.get(key(point)) || 0) + point.clicks);
    return [...delta]
      .sort((a, b) => a[1] - b[1])
      .filter(([, v]) => v !== 0)
      .slice(0, 6);
  };
  return {
    asOf: siteDays[0].day,
    days: siteDays.length,
    periods: [7, 14, 28, 90].map((n) => comparePeriods(siteDays, n)),
    ai: ai[0]?.day === siteDays[0].day && ai.some((d) => d.points.length) ? comparePeriods(ai, 7) : null,
    ranks:
      query.length >= 7 && query[0].day === siteDays[0].day && !query.slice(0, 7).some((d) => d.truncated)
        ? [3, 10, 20].map((n) => ranked.filter((p) => p.position <= n).length)
        : null,
    overlaps: conflicts(pairRows).slice(0, 20),
    pairs: pairRows.slice(0, 100),
    pairDays: pair[0]?.day === siteDays[0].day ? pair.length : 0,
    device: breakdown(device, (p) => p.device),
    queries: breakdown(query, (p) => p.query),
    pages: breakdown(pages, (p) => pagePath(p.page)),
    partial: [...query, ...pair, ...pages].some((d) => d.truncated),
  };
}

export async function syncSearchDays(token: string, property: string) {
  const endpoint =
    "https://www.googleapis.com/webmasters/v3/sites/" +
    encodeURIComponent(property) +
    "/searchAnalytics/query";

  async function fetchRows(startDate: string, endDate: string, scope: Scope, startRow = 0) {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
      body: JSON.stringify({
        startDate,
        endDate,
        type: "web",
        dataState: "final",
        dimensions: dimensions[scope],
        ...(scope === "ai" ? { scope: "generativeAi" } : {}),
        rowLimit: 25000,
        startRow,
      }),
      signal: AbortSignal.timeout(20000),
    });
    if (!response.ok) throw new Error("GSC " + scope + " HTTP " + response.status);
    const data = (await response.json()) as { rows?: Row[] };
    const rows = data.rows ?? [];
    if (
      !Array.isArray(rows) ||
      rows.some(
        (row) =>
          !row ||
          !Array.isArray(row.keys) ||
          row.keys.length !== dimensions[scope].length ||
          row.keys.some((v) => typeof v !== "string") ||
          !Number.isFinite(row.clicks) ||
          !Number.isFinite(row.impressions) ||
          (scope !== "ai" && (!Number.isFinite(row.position) || Number(row.position) < 0))
      )
    ) {
      throw new Error("GSC geçersiz veri döndürdü. Gün kaydedilmedi.");
    }
    return rows;
  }

  const available = await fetchRows(iso(Date.now() - 190 * DAY), iso(Date.now()), "site");
  const latest = available
    .map((r) => r.keys[0])
    .sort()
    .at(-1);
  if (!latest) throw new Error("GSC'de kesinleşmiş tarih bulunamadı.");

  const dates = Array.from({ length: 180 }, (_, i) => iso(Date.parse(latest) - i * DAY));
  const done = await prisma.seoSearchDay.findMany({
    where: { day: { gte: new Date(dates[179]) } },
    select: { day: true, scope: true },
  });
  const present = new Set(done.map((r) => iso(r.day.getTime()) + r.scope));
  const scopes: Scope[] = ["site", "page", "query", "pair", "device"];
  const pending = dates.filter((d) => scopes.some((scope) => !present.has(d + scope)));
  let written = 0;

  for (const day of pending.slice(0, 8)) {
    const results = [];
    for (const scope of scopes) {
      const rows =
        scope === "site"
          ? available.filter((r) => r.keys[0] === day)
          : await fetchRows(day, day, scope);
      if (rows.length === 25000) rows.push(...(await fetchRows(day, day, scope, 25000)));
      const points = rows.map((row) => {
        const get = (key: string) => row.keys[dimensions[scope].indexOf(key)] || "";
        return {
          day,
          page: get("page"),
          query: get("query"),
          device: get("device"),
          clicks: row.clicks,
          impressions: row.impressions,
          position: row.position || 0,
        };
      });
      const id = { day: new Date(day), scope };
      const value = { payload: points, truncated: rows.length >= 50000 };
      results.push(prisma.seoSearchDay.createMany({ data: [{ ...id, ...value }], skipDuplicates: true }));
    }
    const counts = await prisma.$transaction(results);
    if (counts.some((r) => r.count > 0)) written++;
  }

  let aiError: string | undefined;
  try {
    const missing = dates.filter((day) => !present.has(day + "ai")).slice(0, 8);
    if (missing.length) {
      const rows = await fetchRows(missing[missing.length - 1], missing[0], "ai");
      for (const day of missing) {
        const id = { day: new Date(day), scope: "ai" };
        const payload = rows
          .filter((r) => r.keys[0] === day)
          .map((r) => ({
            day,
            page: "",
            query: "",
            device: "",
            clicks: r.clicks,
            impressions: r.impressions,
            position: 0,
          }));
        await prisma.seoSearchDay.createMany({ data: [{ ...id, payload }], skipDuplicates: true });
      }
    }
  } catch (err) {
    aiError = String(err);
  }
  return { latest, written, remaining: Math.max(0, pending.length - 8), aiError };
}
