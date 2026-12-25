import { z } from "zod";
import { prisma, isDatabaseConfigured } from "@/lib/db";
import { getConfidentialManufacturerNames } from "@/lib/database";
import {
  dayStart,
  reportPeriod,
  shiftDay,
  type PeriodInput,
  type ReportPeriod,
} from "@/lib/report-calendar";
import { extractJsonFromAiText, runAzulAI } from "@/lib/ai/azul-ai-engine";
import {
  checkAzulB2bCompliance,
  scrubConfidentialManufacturerNames,
} from "@/lib/ai/b2b-export-compliance";
import { site } from "./site-profile";
import { readReportSearch, termKey } from "./report-search";

const narrative = z.object({
  title: z.string().trim().min(4),
  executiveSummary: z.string().trim().min(30),
  sections: z
    .array(
      z.object({
        heading: z.string().trim().min(2),
        bullets: z.array(z.string().trim().min(4)).min(1),
      })
    )
    .min(4),
});

function sanitizeClientInfraSecrets(raw: string, confidentialNames: string[]): string {
  return scrubConfidentialManufacturerNames(raw, confidentialNames, "Azul Global Trade OEM")
    .replace(
      /\b(botas-litellm|botas_ai|amura_seo|azul_seo|pgvector|dataforseo|serpbear|litellm|claude|sonnet|opus|gemini|anthropic|openai|prisma|groq|nvidia|gpt-\d+)\b/gi,
      "analiz motoru"
    );
}

export function reportWording(text: string) {
  return text
    .replace(/coğrafi yapay zekâ görünürlüğü/gi, "yapay zekâ yanıtlarında marka görünürlüğü")
    .replace(/\bprobe sayısı/gi, "yoklama sayısı")
    .replace(/\b(null|undefined)\b/g, "ölçülmemiş");
}

export async function writeReportAnalysis(data: unknown, client: boolean) {
  const confidentialNames = await getConfidentialManufacturerNames().catch(() => []);
  const instructions = `Türkçe yazan kıdemli bir B2B İhracat SEO & GEO analistisin. ${
    client
      ? "Kurumsal sunum (CLIENT_PDF) raporunda altyapı, yapay zekâ model adları (Claude, LiteLLM, pgvector, DataForSEO vb.) ve gizli tedarikçi fabrika adlarını KESİNLİKLE anma."
      : "Yönetim kurulu için detaylı teknik B2B ihracat SEO ve GEO strateji raporu hazırla."
  }
Yalnızca sağlanan ölçümleri kullan. Tarih ve rakam uydurma. Geçici, eksik veya az gösterimli örneklerde kesin nedensellik iddia etme. null ve bulunmayan veriyi sıfır sayma. delta pozitifse ortalama sıra iyileşmiştir. ctr yüzde cinsindendir.
Tarım Makineleri (%70 ana lokomotif silo) ile diğer ihracat silolarının (Mermer/İnşaat Makineleri, Endüstriyel Ekipman, Gıda Emtiaları) izolasyonunu ve RFQ (Proforma teklif) dönüşüm performansını değerlendir.
Başlık, 4–6 cümle yönetici özeti ve 5–6 başlık altında ikişer-üçer somut madde yaz (Kapsam ve veri kalitesi, Arama ve silo eğilimleri, Yükselen sorgular ve ilk 10 fırsatları, B2B Ülke ihracat koridorları ve RFQ performansı, Yapay zekâ görünürlüğü, Öncelikli sonraki adımlar).
SADECE geçerli JSON döndür: {"title":"...","executiveSummary":"...","sections":[{"heading":"...","bullets":["...","..."]}]}`;

  const aiCall = await runAzulAI({
    playbookKey: "executive_report_writer",
    explicitModels: [
      { alias: "claude-sonnet-5", provider: "anthropic" },
      { alias: "claude-opus-5", provider: "anthropic" },
      { alias: "document-generator", provider: "nvidia" },
      { alias: "gemini-3.5-flash-lite", provider: "google" },
    ],
    expectJson: true,
    checkClientSecrets: client,
    temperature: 0.2,
    maxTokens: 4800,
    extraSystemPrompt: instructions,
    userPrompt: JSON.stringify(data),
  });

  if (!aiCall.ok) {
    throw Error(aiCall.error || "AI Rapor motoru yanıt vermedi. Lütfen tekrar deneyin.");
  }

  const parsed = narrative.safeParse(extractJsonFromAiText(aiCall.text));
  if (!parsed.success) {
    throw Error("AI Rapor JSON şeması tamamlanamadı. Yeniden deneyin.");
  }

  const cleanText = (s: string) =>
    reportWording(client ? sanitizeClientInfraSecrets(s, confidentialNames) : scrubConfidentialManufacturerNames(s, confidentialNames));

  const result = {
    title: cleanText(parsed.data.title).slice(0, 215),
    executiveSummary: cleanText(parsed.data.executiveSummary),
    sections: parsed.data.sections.map((s) => ({
      heading: cleanText(s.heading),
      bullets: s.bullets.map(cleanText),
    })),
    modelUsed: aiCall.modelUsed,
  };

  const compliance = await checkAzulB2bCompliance(JSON.stringify(result), {
    checkClientSecrets: client,
    checkInfraSecrets: client,
  });
  if (!compliance.passed) {
    throw Error("Rapor gizlilik/uyumluluk denetiminden geçemedi. Yeniden deneyin.");
  }
  return result;
}

export async function reportMetrics(range: ReportPeriod, client: boolean) {
  const createdAt = { gte: dayStart(range.start), lt: dayStart(shiftDay(range.end, 1)) };
  const date = { gte: new Date(range.start), lte: new Date(range.end) };
  const confidentialNames = await getConfidentialManufacturerNames().catch(() => []);

  async function visits(start: string, end: string) {
    if (!isDatabaseConfigured()) return { unique: 0, sessions: 0, views: 0, google: 0 };
    const rows = await prisma.siteVisitSession.findMany({
      where: { createdAt: { gte: dayStart(start), lt: dayStart(shiftDay(end, 1)) } },
      select: { sessionKey: true, pageViews: true, referrer: true },
    });
    return {
      unique: new Set(rows.map((r) => r.sessionKey.split(":")[0])).size,
      sessions: rows.length,
      views: rows.reduce((sum, r) => sum + r.pageViews, 0),
      google: rows.filter((r) => /google\./i.test(r.referrer || "")).length,
    };
  }

  const [
    search,
    targets,
    rankings,
    actions,
    audits,
    prior,
    geo,
    rfqCount,
    aiRfqs,
    buyerMessages,
    blogs,
    decisions,
    traffic,
    previousTraffic,
  ] = await Promise.all([
    readReportSearch(range),
    isDatabaseConfigured()
      ? prisma.seoKeywordTarget.findMany({
          where: { status: "ACTIVE" },
          orderBy: { opportunityScore: "desc" },
          select: {
            keyword: true,
            targetUrl: true,
            monthlySearchVolume: true,
            sourceTrack: true,
            clusterKey: true,
            createdAt: true,
          },
        })
      : Promise.resolve([]),
    isDatabaseConfigured()
      ? prisma.seoRankSnapshot.findMany({
          where: { date, source: { in: ["SERPBEAR", "DATAFORSEO"] } },
          orderBy: { date: "desc" },
          select: {
            date: true,
            position: true,
            source: true,
            url: true,
            keywordTarget: { select: { keyword: true } },
          },
        })
      : Promise.resolve([]),
    isDatabaseConfigured()
      ? prisma.seoAutonomousAction.findMany({
          where: { createdAt },
          select: { status: true, actionType: true },
        })
      : Promise.resolve([]),
    isDatabaseConfigured()
      ? prisma.seoSiteAuditRun.findMany({
          where: { createdAt },
          orderBy: { createdAt: "desc" },
          select: { overallScore: true, autoFixedCount: true, openIssuesCount: true, createdAt: true },
        })
      : Promise.resolve([]),
    isDatabaseConfigured()
      ? prisma.seoSiteAuditRun.findFirst({
          where: { createdAt: { lt: createdAt.gte } },
          orderBy: { createdAt: "desc" },
          select: { overallScore: true },
        })
      : Promise.resolve(null),
    isDatabaseConfigured()
      ? prisma.geoVisibilityProbe.findMany({
          where: { createdAt, providerModel: "chatgpt-web-search" },
          select: { azulMentioned: true },
        })
      : Promise.resolve([]),
    isDatabaseConfigured() ? prisma.quote.count({ where: { createdAt } }) : Promise.resolve(0),
    isDatabaseConfigured()
      ? prisma.quote.count({ where: { createdAt, aiReferrerSource: { not: null } } })
      : Promise.resolve(0),
    isDatabaseConfigured() ? prisma.contactMessage.count({ where: { createdAt } }) : Promise.resolve(0),
    isDatabaseConfigured()
      ? prisma.blogPost.count({ where: { status: "published", publishDate: createdAt } })
      : Promise.resolve(0),
    client || !isDatabaseConfigured()
      ? Promise.resolve([])
      : prisma.seoCouncilSession.findMany({
          where: { createdAt },
          orderBy: { createdAt: "desc" },
          take: 5,
          select: { finalVerdict: true },
        }),
    visits(range.start, range.end),
    visits(range.previousStart, range.previousEnd),
  ]);

  const targetMap = new Map(targets.map((t) => [termKey(t.keyword), t]));
  const last = new Map<string, (typeof rankings)[number]>();
  for (const r of rankings) {
    const k = termKey(r.keywordTarget.keyword);
    if (!last.has(k)) last.set(k, r);
  }

  const terms = [...search.terms];
  const keys = new Set(terms.map((t) => termKey(t.name)));
  for (const keyword of [
    ...targets.map((t) => t.keyword),
    ...[...last.values()].map((r) => r.keywordTarget.keyword),
  ]) {
    if (keys.has(termKey(keyword))) continue;
    keys.add(termKey(keyword));
    terms.push({ name: keyword, frequency: null, path: "", now: null, prev: null, delta: null });
  }

  const keywords = terms.map((t) => {
    const k = termKey(t.name);
    const target = targetMap.get(k);
    const snap = last.get(k);
    return {
      ...t,
      name: client ? sanitizeClientInfraSecrets(t.name, confidentialNames) : t.name,
      tracked: !!target,
      target: target?.targetUrl || "",
      volume: target?.monthlySearchVolume || null,
      rank: snap
        ? {
            position: snap.position === null ? null : Number(snap.position),
            day: snap.date.toISOString().slice(0, 10),
            source: client ? "Bağımsız" : snap.source,
            url: snap.url || "",
          }
        : null,
    };
  });

  const counts: Record<string, number> = {};
  for (const a of actions) counts[a.actionType] = (counts[a.actionType] ?? 0) + 1;

  const metrics = {
    version: 2,
    range,
    traffic,
    previousTraffic,
    periodDays: range.days,
    activeKeywordsCount: targets.length,
    totalClicks: search.summary.totals?.clicks ?? null,
    totalImpressions: search.summary.totals?.impressions ?? null,
    publishedGuidesCount: blogs,
    technicalActionsCount: actions.length,
    actions: client ? {} : counts,
    reviewLossCount: actions.filter((a) => a.status === "REVIEW_LOSS").length,
    winsKeptCount: actions.filter((a) => a.status === "KEPT_WIN").length,
    rolledBackCount: actions.filter((a) => a.status === "ROLLED_BACK").length,
    siteHealthScore: audits[0]?.overallScore ?? null,
    prevSiteHealthScore: prior?.overallScore ?? null,
    openIssues: audits[0]?.openIssuesCount ?? null,
    autoRepairedIssues: audits.length ? audits.reduce((n, a) => n + a.autoFixedCount, 0) : null,
    geoMentionRatePercent: geo.length
      ? Math.round((100 * geo.filter((g) => g.azulMentioned).length) / geo.length)
      : null,
    geoProbeCount: geo.length,
    b2bRfqCount: rfqCount,
    b2bBuyerMessagesCount: buyerMessages,
    aiAttributedOrders: aiRfqs,
    summary: search.summary,
    previous: search.previous,
    notes: search.notes,
    daily: search.daily,
    devices: search.devices,
    pages: search.pages,
    keywords,
  };

  const supply = client
    ? []
    : targets
        .filter((t) => ["COMPETITOR_GAP", "COUNTRY_IMPORT_INTENT"].includes(t.sourceTrack))
        .sort((a, b) => b.monthlySearchVolume - a.monthlySearchVolume)
        .slice(0, 10)
        .map(({ keyword, monthlySearchVolume, clusterKey }) => ({
          keyword,
          monthlySearchVolume,
          clusterName: clusterKey,
        }));

  const { keywords: all, pages, daily, geoProbeCount, geoMentionRatePercent, ...kpis } = metrics;
  const movers = all.filter((r) => r.delta !== null).sort((a, b) => b.delta! - a.delta!);
  const focus = [
    ...new Set([
      ...all.filter((t) => t.now).slice(0, 20),
      ...movers.filter((t) => t.delta! > 0).slice(0, 10),
      ...movers.filter((t) => t.delta! < 0).slice(-10),
      ...all.filter((t) => t.now?.position && t.now.position > 10 && t.now.position <= 20).slice(0, 10),
    ]),
  ];

  const brief = {
    brand: site().brand,
    ...kpis,
    yapayZekaYanitlarindaMarkaAnilmasi: {
      yoklamaSayisi: geoProbeCount,
      anilmaYuzdesi: geoMentionRatePercent,
    },
    gunler: daily.slice(-31),
    enCokGosterilenSayfalar: pages.slice(0, 12),
    sorguOrnekleri: focus,
    yukselen: movers.filter((t) => t.delta! > 0).length,
    dusen: movers.filter((t) => t.delta! < 0).length,
    konsey: decisions.map((d) => d.finalVerdict.slice(0, 450)),
    supply,
  };
  return { metrics, brief, supply };
}

export type ReportMetricsV2 = Awaited<ReturnType<typeof reportMetrics>>["metrics"];

export async function generateAiSeoReport(
  params: PeriodInput & {
    formatType: "CLIENT_PDF" | "INTERNAL_TECH";
    sendEmail?: boolean;
    scheduled?: boolean;
  }
) {
  const range = reportPeriod(params);
  const startDate = dayStart(range.start);
  const endDate = new Date(+dayStart(shiftDay(range.end, 1)) - 1);
  const formatType = params.formatType;
  const select = { id: true, title: true, formatType: true } as const;

  if (params.scheduled && isDatabaseConfigured()) {
    const saved = await prisma.seoMonthlyReport.findFirst({
      where: { formatType, startDate, endDate, periodLabel: range.label },
      select,
    });
    if (saved) return saved;
  }

  const client = formatType === "CLIENT_PDF";
  const { metrics, brief, supply } = await reportMetrics(range, client);
  const { title, executiveSummary, sections, modelUsed } = await writeReportAnalysis(brief, client);

  if (!isDatabaseConfigured()) {
    return { id: "offline-preview", title, formatType };
  }

  return prisma.seoMonthlyReport.create({
    select,
    data: {
      periodLabel: range.label,
      startDate,
      endDate,
      formatType,
      title,
      executiveSummary,
      metricsJson: metrics as unknown as object,
      sectionsJson: sections as unknown as object,
      supplyOpportunitiesJson: supply as unknown as object,
      generatedByModel: client ? null : modelUsed,
    },
  });
}
