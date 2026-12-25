import { prisma, isDatabaseConfigured } from "@/lib/db";
import { fetchGscPageDaily } from "./seo-data-providers";
import { pagePath } from "./seo-daily";

export interface ImpactRow {
  actionId: string;
  actionType: string;
  url: string;
  ageDays: number;
  beforeImprPerDay: number;
  afterImprPerDay: number;
  beforeClicks: number;
  afterClicks: number;
  beforePos: number | null;
  afterPos: number | null;
  verdict: "UP" | "NEUTRAL" | "DOWN" | "WAITING" | "NODATA";
}

export interface ImpactReportPayload {
  ok: boolean;
  generatedAt: string;
  error?: string;
  siteTrendRatio: number | null;
  overall: {
    UP: number;
    NEUTRAL: number;
    DOWN: number;
    WAITING: number;
    NODATA: number;
  };
  rows: ImpactRow[];
}

const IMPACT_KEY = "seo.impact_report.v1";

export async function readCachedImpactReport(): Promise<ImpactReportPayload | null> {
  if (!isDatabaseConfigured()) return null;
  try {
    const row = await prisma.siteSetting.findUnique({ where: { key: IMPACT_KEY } });
    return (row?.valueJson as unknown as ImpactReportPayload) || null;
  } catch {
    return null;
  }
}

export async function refreshImpactReport(): Promise<ImpactReportPayload> {
  const emptyOverall = { UP: 0, NEUTRAL: 0, DOWN: 0, WAITING: 0, NODATA: 0 };
  if (!isDatabaseConfigured()) {
    return {
      ok: false,
      generatedAt: new Date().toISOString(),
      error: "Veritabanı bağlantısı yok.",
      siteTrendRatio: null,
      overall: emptyOverall,
      rows: [],
    };
  }

  const [actions, gsc] = await Promise.all([
    prisma.seoAutonomousAction.findMany({
      orderBy: { createdAt: "desc" },
      take: 80,
    }),
    fetchGscPageDaily(75),
  ]);

  if (!gsc.ok) {
    const payload: ImpactReportPayload = {
      ok: false,
      generatedAt: new Date().toISOString(),
      error: gsc.error,
      siteTrendRatio: null,
      overall: emptyOverall,
      rows: [],
    };
    return payload;
  }

  const now = Date.now();
  const cutoffRecent = new Date(now - 16 * 86400000).toISOString().slice(0, 10);
  const cutoffPrev = new Date(now - 32 * 86400000).toISOString().slice(0, 10);

  let recentSiteImpr = 0;
  let prevSiteImpr = 0;
  const byPath = new Map<
    string,
    Array<{ date: string; clicks: number; impressions: number; position: number }>
  >();

  for (const r of gsc.rows) {
    if (r.date >= cutoffRecent) recentSiteImpr += r.impressions;
    else if (r.date >= cutoffPrev) prevSiteImpr += r.impressions;
    const p = pagePath(r.page);
    if (!p) continue;
    const list = byPath.get(p) || [];
    list.push({ date: r.date, clicks: r.clicks, impressions: r.impressions, position: r.position });
    byPath.set(p, list);
  }

  const siteTrendRatio =
    prevSiteImpr >= 50 ? Number((recentSiteImpr / prevSiteImpr).toFixed(2)) : 1;

  const overall = { ...emptyOverall };
  const rows: ImpactRow[] = [];

  for (const act of actions) {
    const ageDays = Math.max(0, Math.floor((now - act.createdAt.getTime()) / 86400000));
    const p = pagePath(act.targetUrl) || act.targetUrl;
    const actionDate = act.createdAt.toISOString().slice(0, 10);
    const beforeStart = new Date(act.createdAt.getTime() - 14 * 86400000).toISOString().slice(0, 10);

    if (ageDays < 10) {
      overall.WAITING++;
      rows.push({
        actionId: act.id,
        actionType: act.actionType,
        url: p,
        ageDays,
        beforeImprPerDay: 0,
        afterImprPerDay: 0,
        beforeClicks: 0,
        afterClicks: 0,
        beforePos: null,
        afterPos: null,
        verdict: "WAITING",
      });
      continue;
    }

    const pts = byPath.get(p) || [];
    const beforePts = pts.filter((x) => x.date >= beforeStart && x.date < actionDate);
    const afterPts = pts.filter((x) => x.date > actionDate);

    const beforeImpr = beforePts.reduce((s, x) => s + x.impressions, 0);
    const afterImpr = afterPts.reduce((s, x) => s + x.impressions, 0);
    const beforeClicks = beforePts.reduce((s, x) => s + x.clicks, 0);
    const afterClicks = afterPts.reduce((s, x) => s + x.clicks, 0);

    const beforeDays = Math.max(1, beforePts.length || 14);
    const afterDays = Math.max(1, afterPts.length || Math.min(14, ageDays));
    const beforeImprPerDay = Number((beforeImpr / beforeDays).toFixed(1));
    const afterImprPerDay = Number((afterImpr / afterDays).toFixed(1));

    const avgPos = (arr: typeof pts) => {
      const tot = arr.reduce((s, x) => s + x.impressions, 0);
      if (!tot) return null;
      return Number(
        (arr.reduce((s, x) => s + x.position * x.impressions, 0) / tot).toFixed(1)
      );
    };

    let verdict: ImpactRow["verdict"] = "NEUTRAL";
    if (beforeImpr + afterImpr < 15) {
      verdict = "NODATA";
    } else {
      const expectedAfter = beforeImprPerDay * (siteTrendRatio || 1);
      if (afterImprPerDay >= expectedAfter * 1.2 || afterClicks > beforeClicks + 1) {
        verdict = "UP";
      } else if (afterImprPerDay <= expectedAfter * 0.7 && afterClicks <= beforeClicks) {
        verdict = "DOWN";
      }
    }
    overall[verdict]++;
    rows.push({
      actionId: act.id,
      actionType: act.actionType,
      url: p,
      ageDays,
      beforeImprPerDay,
      afterImprPerDay,
      beforeClicks,
      afterClicks,
      beforePos: avgPos(beforePts),
      afterPos: avgPos(afterPts),
      verdict,
    });
  }

  const payload: ImpactReportPayload = {
    ok: true,
    generatedAt: new Date().toISOString(),
    siteTrendRatio,
    overall,
    rows,
  };

  await prisma.siteSetting
    .upsert({
      where: { key: IMPACT_KEY },
      create: { key: IMPACT_KEY, group: "SEO", valueJson: payload as unknown as object },
      update: { valueJson: payload as unknown as object },
    })
    .catch(() => {});

  return payload;
}
