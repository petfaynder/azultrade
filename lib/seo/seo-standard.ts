import { checkDataForSeo } from "./seo-connections";
import { writeSeoSetting } from "./seo-setting-write";
import { createHash } from "node:crypto";
import { z } from "zod";
import type { SeoProviderTask } from "@prisma/client";
import { prisma, isDatabaseConfigured } from "@/lib/db";
import { site, installation, ownDomain, mentionsSite } from "./site-profile";
import {
  getSeoAutopilotConfig,
  isCommerciallyRelevantKeyword,
  type SeoProviderRuntimeConfig,
} from "./seo-data-providers";
import { DAY } from "./seo-daily";

export const trackingKey = "seo.tracking." + installation.memorySchema;
export const trackingSchema = z
  .object({
    enabled: z.boolean(),
    live: z.boolean().optional(),
    daily: z.number().int().min(0).max(500),
    threeDays: z.number().int().min(0).max(2000),
    weekly: z.number().int().min(0).max(5000),
    monthlyUsd: z.number().min(0).max(1000).nullable(),
    strategic: z.array(z.string().trim().min(1).max(110)).max(500),
    adultVolume: z.boolean(),
    adaptiveDepth: z.boolean(),
  })
  .strict()
  .refine((x) => x.strategic.length <= x.daily, {
    message: "Stratejik kelime sayısı günlük kapasiteyi aşıyor.",
  });

export type Tracking = z.infer<typeof trackingSchema>;

const defaults: Tracking = {
  enabled: false, // STRICT COST SAFETY: Paid DataForSEO disabled by default (Preview mode)
  live: false,
  daily: 30,
  threeDays: 120,
  weekly: 450,
  monthlyUsd: 15,
  strategic: [],
  adultVolume: false,
  adaptiveDepth: false,
};

export async function trackingConfig(): Promise<Tracking> {
  if (!isDatabaseConfigured()) return defaults;
  try {
    const row = await prisma.siteSetting.findUnique({ where: { key: trackingKey } });
    if (!row?.valueJson) return defaults;
    const parsed = trackingSchema.safeParse(row.valueJson);
    return parsed.success ? parsed.data : defaults;
  } catch {
    return defaults;
  }
}

export function trackingDay(now: number) {
  return new Date(now + 3 * 3600000).toISOString().slice(0, 10);
}

const hash = (text: string) => createHash("sha256").update(text).digest("hex");
const normalize = (word: string) =>
  word
    .trim()
    .replace(/\s+/g, " ")
    .toLocaleLowerCase(site().language === "tr" ? "tr" : "en");

type Candidate = { id: string; keyword: string; currentPosition: unknown };
type Target = { id: string; keyword: string; period: number; depth: number };
type RequestData = {
  day: string;
  location_code: number;
  language_code: string;
  keyword?: string;
  keywords?: string[];
  id?: string;
  depth?: number;
  period?: number;
  include_adult_keywords?: boolean;
};
type Job = { key: string; kind: "SERP" | "VOLUME"; reserved: number; request: RequestData };

export function schedule(rows: Candidate[], cfg: Tracking, now = Date.now()) {
  const day = Math.floor(Date.parse(trackingDay(now)) / DAY);
  const seen = new Set<string>();
  const all: Target[] = [];
  const due: Target[] = [];
  for (const row of rows) {
    const keyword = normalize(row.keyword);
    if (seen.has(keyword) || !keyword || site().isExcluded(keyword) || keyword.includes(":")) continue;
    seen.add(keyword);
    const i = all.length;
    if (i >= cfg.daily + cfg.threeDays + cfg.weekly) break;
    const period = i < cfg.daily ? 1 : i < cfg.daily + cfg.threeDays ? 3 : 7;
    const start = period === 1 ? 0 : period === 3 ? cfg.daily : cfg.daily + cfg.threeDays;
    const pos = Number(row.currentPosition);
    const depth =
      cfg.adaptiveDepth && pos > 0 && day % 14 !== 0 ? (pos <= 10 ? 20 : pos <= 20 ? 30 : 50) : 50;
    const item = { id: row.id, keyword, period, depth };
    all.push(item);
    if ((i - start) % period === day % period) due.push(item);
  }
  return { all, due };
}

export async function planned(cfg: Tracking, now = Date.now()) {
  if (!isDatabaseConfigured()) {
    return { all: [], due: [], notFound: cfg.strategic };
  }
  const rows = await prisma.seoKeywordTarget.findMany({
    where: { status: "ACTIVE" },
    orderBy: [{ opportunityScore: "desc" }, { id: "asc" }],
    select: { id: true, keyword: true, currentPosition: true },
  });
  const priority = new Map(cfg.strategic.map((k, i) => [normalize(k), i]));
  rows.sort(
    (a, b) =>
      (priority.get(normalize(a.keyword)) ?? Infinity) -
      (priority.get(normalize(b.keyword)) ?? Infinity)
  );
  const plot = schedule(rows, cfg, now);
  if (plot.all.some((item) => item.period > 1)) {
    const recent = await prisma.seoProviderTask.findMany({
      where: { kind: "SERP", createdAt: { gte: new Date(now - 14 * DAY) } },
      select: { request: true },
    });
    const last = new Map<string, string>();
    const today = trackingDay(now);
    for (const task of recent) {
      const r = task.request as RequestData;
      if (
        !r.id ||
        !r.keyword ||
        r.day >= today ||
        r.location_code !== site().locationCode ||
        r.language_code !== site().language
      ) {
        continue;
      }
      if ((last.get(r.id) || "") < r.day) last.set(r.id, r.day);
    }
    const plannedToday = new Set(plot.due.map((t) => t.id));
    const scheduled = plot.due.filter((t) => t.period === 1);
    for (const period of [3, 7]) {
      const count = plot.due.filter((t) => t.period === period).length;
      const slot = plot.all
        .filter((t) => t.period === period)
        .sort(
          (a, b) =>
            (last.get(a.id) || "").localeCompare(last.get(b.id) || "") ||
            Number(plannedToday.has(b.id)) - Number(plannedToday.has(a.id))
        );
      scheduled.push(...slot.slice(0, count));
    }
    plot.due = scheduled;
  }
  const selected = new Set(plot.all.map((r) => r.keyword));
  return { ...plot, notFound: cfg.strategic.filter((k) => !selected.has(normalize(k))) };
}

export function buildJobs(plan: ReturnType<typeof schedule>, cfg: Tracking, now: number): Job[] {
  const day = trackingDay(now);
  const base = { day, location_code: site().locationCode, language_code: site().language };
  const jobs: Job[] = plan.due.map((row) => ({
    key: hash(["SERP", site().domain, day, row.keyword].join("|")),
    kind: "SERP",
    reserved: (600 * row.depth) / 10,
    request: { ...base, ...row },
  }));
  const eligible = plan.all
    .map((t) => t.keyword)
    .filter((k) => k.length <= 80 && k.split(" ").length <= 10 && /^[\p{L}\p{N} '-]+$/u.test(k));
  for (let i = 0; i < eligible.length; i += 1000) {
    jobs.push({
      key: hash(["VOLUME", site().domain, day.slice(0, 7), i].join("|")),
      kind: "VOLUME",
      reserved: 60000,
      request: { ...base, keywords: eligible.slice(i, i + 1000), include_adult_keywords: cfg.adultVolume },
    });
  }
  return jobs;
}

function periodStart(now: number) {
  return new Date(trackingDay(now).slice(0, 7) + "-01T00:00:00+03:00");
}
const cost = (row: { charged: number | null; reserved: number }) => row.charged ?? row.reserved;

export async function queueSummary() {
  const cfg = await trackingConfig();
  if (!isDatabaseConfigured()) {
    return {
      cfg,
      deferred: 0,
      notFound: [],
      assigned: 0,
      due: 0,
      groups: [0, 0, 0],
      month: 0,
      breakdown: [],
      today: 0,
      confirmed: 0,
      pending: 0,
      errors: [],
      failed: 0,
    };
  }
  const [plan, charges, pending, errors, notice] = await Promise.all([
    planned(cfg),
    prisma.seoProviderTask.findMany({
      where: { createdAt: { gte: periodStart(Date.now()) } },
      select: { kind: true, reserved: true, charged: true, createdAt: true, state: true },
    }),
    prisma.seoProviderTask.count({ where: { state: { in: ["PENDING", "READING", "SUBMITTING"] } } }),
    prisma.seoProviderTask.findMany({
      where: { state: { in: ["UNKNOWN", "FAILED"] } },
      orderBy: { updatedAt: "desc" },
      take: 5,
      select: { kind: true, note: true, state: true, updatedAt: true },
    }),
    prisma.siteSetting.findUnique({ where: { key: trackingKey + ".deferred" } }),
  ]);
  const deferred = notice?.valueJson as { day: string; count: number } | null;
  const sum = (list: typeof charges) => list.reduce((n, r) => n + cost(r), 0) / 1e6;
  return {
    cfg,
    deferred: deferred?.day === trackingDay(Date.now()) ? deferred.count : 0,
    notFound: plan.notFound,
    assigned: plan.all.length,
    due: plan.due.length,
    groups: [1, 3, 7].map((n) => plan.all.filter((t) => t.period === n).length),
    month: sum(charges),
    breakdown: [...new Set(charges.map((r) => r.kind))].map((kind) => ({
      kind,
      amount: sum(charges.filter((r) => r.kind === kind)),
    })),
    today: sum(charges.filter((r) => trackingDay(r.createdAt.getTime()) === trackingDay(Date.now()))),
    confirmed: sum(charges.filter((r) => r.charged != null)),
    pending,
    errors,
    failed: charges.filter((r) => ["FAILED", "UNKNOWN"].includes(r.state)).length,
  };
}

async function reserve(jobs: Job[], cfg: Tracking, now: number, available = Infinity) {
  return prisma.$transaction(
    async (tx) => {
      const key = "seo.budget." + installation.memorySchema;
      await writeSeoSetting(tx, key, {});
      const current = await tx.siteSetting.findUnique({ where: { key: trackingKey } });
      const saved = trackingSchema.safeParse(current?.valueJson);
      if (
        !saved.success ||
        !saved.data.enabled ||
        JSON.stringify(saved.data) !== JSON.stringify(trackingSchema.parse(cfg))
      ) {
        throw new Error("Takip ayarları değişti. Görevler gönderilmedi.");
      }
      const existing = await tx.seoProviderTask.findMany({
        where: { createdAt: { gte: periodStart(now) } },
        select: { key: true, kind: true, state: true, createdAt: true, charged: true, reserved: true },
      });
      const alreadySent = existing.some(
        (r) => r.kind === "SERP" && trackingDay(r.createdAt.getTime()) === trackingDay(now)
      );
      const seen = new Set(existing.map((r) => r.key));
      const inFlight = existing
        .filter((r) => r.state === "SUBMITTING")
        .reduce((n, r) => n + r.reserved, 0);
      let remaining = Math.min(
        available - inFlight,
        Math.floor((cfg.monthlyUsd ?? Infinity) * 1e6) - existing.reduce((n, r) => n + cost(r), 0)
      );
      const accepted: Job[] = [];
      let deferred = 0;
      for (const job of jobs) {
        if ((alreadySent && job.kind === "SERP") || seen.has(job.key)) continue;
        if (job.reserved > remaining) {
          deferred++;
          continue;
        }
        remaining -= job.reserved;
        accepted.push(job);
      }
      if (accepted.length) {
        await tx.seoProviderTask.createMany({
          data: accepted.map((job) => ({ ...job, state: "SUBMITTING", createdAt: new Date(now) })),
        });
      }
      return { accepted, deferred };
    },
    { isolationLevel: "ReadCommitted", timeout: 15000 }
  );
}

const root = "https://api.dataforseo.com/v3/";
function route(kind: string) {
  return root + (kind === "SERP" ? "serp/google/organic/" : "keywords_data/google_ads/search_volume/");
}
function headers(cfg: SeoProviderRuntimeConfig) {
  return {
    Authorization:
      "Basic " + Buffer.from(cfg.dataForSeoLogin + ":" + cfg.dataForSeoPassword).toString("base64"),
    "Content-Type": "application/json",
  };
}

export function providerRequest(job: Job) {
  const r = job.request;
  const common = { tag: job.key, location_code: r.location_code, language_code: r.language_code };
  return job.kind === "SERP"
    ? { ...common, priority: 1, device: "mobile", os: "android", depth: r.depth, keyword: r.keyword }
    : { ...common, keywords: r.keywords, include_adult_keywords: r.include_adult_keywords };
}

type Accepted = { id?: string; status_code: number; cost?: number; data?: { tag?: string } };

export async function prepareStandard(now = Date.now()) {
  const [conn, cfg] = await Promise.all([getSeoAutopilotConfig(), trackingConfig()]);
  if (conn.mode === "PAUSED") return { skipped: "Otopilot duraklatıldı" };
  const plan = await planned(cfg, now);
  const jobs = buildJobs(plan, cfg, now);
  const preview = { assigned: plan.all.length, due: plan.due.length };
  if (!cfg.enabled) return { ...preview, preview: true };
  if (!conn.dataForSeoLogin || !conn.dataForSeoPassword) {
    return { ...preview, error: "DataForSEO bağlantısı eksik." };
  }
  const account = await checkDataForSeo(conn);
  if (!account.ok || !account.balanceUsd || account.balanceUsd <= 0) {
    return { ...preview, sent: 0, error: account.message };
  }
  const available = Math.floor(account.balanceUsd * 1e6);
  const { accepted, deferred } = await reserve(jobs, cfg, now, available);
  let sent = 0;
  let failed = 0;

  for (const kind of ["SERP", "VOLUME"]) {
    const group = accepted.filter((j) => j.kind === kind);
    const size = kind === "SERP" ? 50 : 1;
    for (let i = 0; i < group.length; i += size) {
      const batch = group.slice(i, i + size);
      const [live, limits] = await Promise.all([getSeoAutopilotConfig(), trackingConfig()]);
      if (
        live.mode === "PAUSED" ||
        !limits.enabled ||
        (limits.monthlyUsd ?? Infinity) < (cfg.monthlyUsd ?? Infinity) ||
        live.dataForSeoLogin !== conn.dataForSeoLogin ||
        live.dataForSeoPassword !== conn.dataForSeoPassword
      ) {
        await prisma.seoProviderTask.updateMany({
          where: { key: { in: accepted.map((job) => job.key) }, state: "SUBMITTING" },
          data: { state: "CANCELLED", charged: 0, note: "Ayar değişti. Gönderilmedi." },
        });
        return { ...preview, sent, failed, deferred, error: "Ayarlar değişti. Kalan gönderimler durduruldu." };
      }
      let tasks: Accepted[] = [];
      try {
        const res = await fetch(route(kind) + "task_post", {
          method: "POST",
          headers: headers(conn),
          body: JSON.stringify(batch.map(providerRequest)),
          signal: AbortSignal.timeout(30000),
        });
        if (res.ok) {
          const payload = await res.json();
          if (Array.isArray(payload?.tasks)) {
            tasks = payload.tasks.filter((t: Accepted | null) => t && typeof t.status_code === "number");
          }
        }
      } catch {
        // ambiguous POST is not retried
      }
      const received = Date.now();
      for (const [index, job] of batch.entries()) {
        const match = tasks.find((t) => t.data?.tag === job.key);
        const task =
          match ||
          (batch.length === 1 && tasks.length === 1 && !tasks[index]?.data?.tag ? tasks[index] : undefined);
        const ok =
          task?.status_code === 20100 &&
          typeof task.id === "string" &&
          task.id.length > 0 &&
          task.id.length <= 64;
        const state = ok ? "PENDING" : task && task.status_code >= 40000 ? "FAILED" : "UNKNOWN";
        const note = ok
          ? null
          : state === "UNKNOWN"
            ? "Gönderim belirsiz. Sağlayıcıda etiketi kontrol edin."
            : "DataForSEO " + task?.status_code;
        await prisma.seoProviderTask.update({
          where: { key: job.key },
          data: {
            state,
            note,
            providerId: ok ? task?.id : null,
            charged:
              typeof task?.cost === "number" && task.cost >= 0 && state !== "UNKNOWN"
                ? Math.round(task.cost * 1e6)
                : null,
            nextPoll: ok ? new Date(received + (kind === "SERP" ? 45 : 180) * 60000) : null,
          },
        });
        if (ok) sent++;
        else failed++;
      }
    }
  }
  if (deferred) {
    const key = trackingKey + ".deferred";
    await writeSeoSetting(prisma, key, { day: trackingDay(now), count: deferred });
  }
  return {
    ...preview,
    sent,
    failed,
    deferred,
    ...(failed
      ? { error: "Gönderilemeyen veya belirsiz görevler var." }
      : deferred
        ? { error: "Bakiye veya aylık sınır nedeniyle ertelenen görevler var." }
        : {}),
  };
}

type Item = {
  type?: string;
  domain?: string;
  url?: string;
  rank_group?: number;
  items?: Array<{ title?: string }>;
};
type ResponseRow = {
  items?: Item[];
  keyword?: string;
  search_volume?: number | null;
  competition_index?: number | null;
  cpc?: number | null;
};

export function parseRanking(items: Item[]) {
  const organic = items.filter((i) => i.type === "organic" && i.domain);
  const hit = organic.find((i) => ownDomain(i.domain!));
  const overview = items.find((i) => i.type === "ai_overview");
  const paa = items
    .filter((i) => i.type === "people_also_ask")
    .flatMap((i) => i.items || [])
    .map((q) => (q.title || "").trim().replace(/\?+$/, ""))
    .filter((q) => isCommerciallyRelevantKeyword(q) && site().relevant(q))
    .slice(0, 3);
  return {
    position: hit?.rank_group && hit.rank_group > 0 ? hit.rank_group : null,
    url: hit?.url?.slice(0, 250) || null,
    competitors: organic
      .filter((i) => !ownDomain(i.domain!))
      .slice(0, 10)
      .map((i) => i.domain!),
    overview: overview ? mentionsSite(JSON.stringify(overview), true) : null,
    paa,
  };
}

async function storeResponse(task: SeoProviderTask, rows: ResponseRow[], claimedAt: Date) {
  const req = task.request as RequestData;
  const result = task.kind === "SERP" ? parseRanking(rows[0]?.items || []) : null;
  const requested = new Set(req.keywords);
  const metrics =
    task.kind === "VOLUME"
      ? rows
          .filter((r) => r.keyword && requested.has(normalize(r.keyword)) && !site().isExcluded(r.keyword))
          .map((r) => ({
            keyword: r.keyword!,
            volume: r.search_volume ?? null,
            adCompetition: r.competition_index ?? null,
            cpcUsd: r.cpc ?? null,
          }))
      : [];

  return prisma.$transaction(
    async (tx) => {
      const claimed = await tx.seoProviderTask.updateMany({
        where: { key: task.key, state: "READING", updatedAt: claimedAt },
        data: { state: "DONE", nextPoll: null, note: null, result: (result || metrics) as unknown as object },
      });
      if (!claimed.count) return false;
      if (req.location_code !== site().locationCode || req.language_code !== site().language) return;
      if (result && req.id && req.keyword && !site().isExcluded(req.keyword)) {
        const target = await tx.seoKeywordTarget.findUnique({ where: { id: req.id } });
        if (!target || (target.status && target.status !== "ACTIVE") || normalize(target.keyword) !== req.keyword) {
          return;
        }
        const id = { keywordTargetId: req.id, date: new Date(req.day), source: "DATAFORSEO" };
        const value = { position: result.position, url: result.url };
        await tx.seoRankSnapshot.upsert({
          where: { keywordTargetId_date_source: id },
          create: { ...id, ...value },
          update: value,
        });
        if (result.overview !== null && !mentionsSite(req.keyword)) {
          await tx.geoVisibilityProbe.create({
            data: {
              siloSlug: target.clusterKey.slice(0, 118),
              category: target.clusterKey.slice(0, 118),
              targetMarket: site().country,
              promptText: req.keyword.slice(0, 290),
              providerModel: "google-ai-overview",
              azulMentioned: result.overview,
              responseSnippet: JSON.stringify(result).slice(0, 600),
            },
          });
        }
        if (result.paa.length) {
          await tx.seoKeywordTarget.createMany({
            skipDuplicates: true,
            data: result.paa.map((keyword) => ({
              siloId: target.siloId,
              keyword,
              normalizedKeyword: normalize(keyword),
              targetLocale: site().language,
              targetCountry: site().country,
              clusterKey: target.clusterKey,
              tier: 3,
              sourceTrack: "GSC_DISCOVERY",
              intentType: "TECHNICAL_GUIDE",
              serpPreferredType: "BLOG",
              status: "CANDIDATE",
            })),
          });
        }
      }
      for (const metric of metrics) {
        if (metric.volume != null && metric.volume >= 0) {
          await tx.seoKeywordTarget.updateMany({
            where: { keyword: metric.keyword, status: "ACTIVE" },
            data: {
              monthlySearchVolume: metric.volume,
              ...(metric.cpcUsd != null ? { cpcUsd: metric.cpcUsd } : {}),
            },
          });
        }
      }
      return true;
    },
    { timeout: 60000 }
  );
}

export async function collectStandard(now = Date.now()) {
  const stats = { done: 0, waiting: 0, failed: 0 };
  if (!isDatabaseConfigured()) return { ...stats, skipped: true };
  const cfg = await getSeoAutopilotConfig();
  if (cfg.mode === "PAUSED" || !cfg.dataForSeoLogin || !cfg.dataForSeoPassword) {
    return { ...stats, skipped: true };
  }
  const stale = new Date(now - 15 * 60000);
  await prisma.seoProviderTask.updateMany({
    where: { state: "SUBMITTING", updatedAt: { lt: stale } },
    data: { state: "UNKNOWN", note: "Gönderim kesildi. Aynı görev yeniden ücretlendirilmemeli." },
  });
  await prisma.seoProviderTask.updateMany({
    where: { state: "READING", updatedAt: { lt: stale } },
    data: { state: "PENDING" },
  });
  const tasks = await prisma.seoProviderTask.findMany({
    where: { state: "PENDING", nextPoll: { lte: new Date(now) } },
    orderBy: { nextPoll: "asc" },
    take: 200,
  });

  async function collect(task: SeoProviderTask) {
    const claimedAt = new Date(Math.max(now, Date.now()));
    const lease = await prisma.seoProviderTask.updateMany({
      where: { key: task.key, state: "PENDING", nextPoll: { lte: new Date(now) } },
      data: { state: "READING", updatedAt: claimedAt },
    });
    if (!lease.count) return;
    let permanent = false;
    try {
      if (!task.providerId) {
        permanent = true;
        throw Error("Görev kimliği eksik");
      }
      const url =
        route(task.kind) +
        (task.kind === "SERP" ? "task_get/advanced/" : "task_get/") +
        encodeURIComponent(task.providerId);
      const res = await fetch(url, { headers: headers(cfg), signal: AbortSignal.timeout(20000) });
      if (!res.ok) throw Error("DataForSEO HTTP " + res.status);
      const data = (await res.json()) as {
        tasks?: Array<{ id: string; status_code: number; result?: ResponseRow[] }>;
      };
      const item = data.tasks?.[0];
      if (!item || item.id !== task.providerId) throw Error("Görev eşleşmedi");
      if (item.status_code !== 20000) {
        permanent =
          item.status_code >= 40000 &&
          item.status_code < 50000 &&
          ![40601, 40602, 40603].includes(item.status_code);
        throw Error("DataForSEO " + item.status_code);
      }
      if (!Array.isArray(item.result) || (task.kind === "SERP" && !Array.isArray(item.result[0]?.items))) {
        throw Error("Sonuç eksik");
      }
      const request = task.request as RequestData;
      if (
        task.kind === "SERP" &&
        item.result[0]?.keyword &&
        normalize(item.result[0].keyword) !== request.keyword
      ) {
        permanent = true;
        throw Error("Görev anahtar kelimesi eşleşmedi");
      }
      if ((await storeResponse(task, item.result, claimedAt)) !== false) stats.done++;
    } catch (err) {
      const failed = permanent || now - task.createdAt.getTime() > 2 * DAY;
      const changed = await prisma.seoProviderTask.updateMany({
        where: { key: task.key, state: "READING", updatedAt: claimedAt },
        data: {
          state: failed ? "FAILED" : "PENDING",
          nextPoll: failed ? null : new Date(now + 15 * 60000),
          note:
            err instanceof Error && /^(DataForSEO|Görev|Sonuç)/.test(err.message)
              ? err.message
              : "Sonuç okunamadı",
        },
      });
      if (!changed.count) return;
      if (failed) stats.failed++;
      else stats.waiting++;
    }
  }

  for (let i = 0; i < tasks.length; i += 5) {
    await Promise.all(tasks.slice(i, i + 5).map(collect));
  }
  return stats;
}
