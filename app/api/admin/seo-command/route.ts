import { NextResponse, type NextRequest } from "next/server";
import { requireAdminApiAuth } from "@/lib/auth";
import { prisma, isDatabaseConfigured } from "@/lib/db";
import {
  getConfidentialManufacturerNames,
  getCountryTradeHubs,
  getSilos,
} from "@/lib/database";
import {
  competitorDomain,
  installation,
  isSiteProperty,
  profileFields,
  profileKey,
  site,
} from "@/lib/seo/site-profile";
import { loadCurrentSiteProfile, withSiteProfile } from "@/lib/seo/site-settings";
import { writeSeoSetting } from "@/lib/seo/seo-setting-write";
import { seoOverview } from "@/lib/seo/seo-overview";
import { trackingKey, trackingSchema } from "@/lib/seo/seo-standard";
import { checkDataForSeo, checkSearchConsole } from "@/lib/seo/seo-connections";
import { reviewAction } from "@/lib/seo/seo-review";
import {
  discoverCompetitorKeywordsWithDataForSeo,
  fetchGscLiveQueryPages,
  getSeoAutopilotConfig,
  getTrackedCompetitors,
  inferPreferredSerpType,
  isCommerciallyRelevantKeyword,
  saveB2bSeoConfig,
  saveTrackedCompetitors,
} from "@/lib/seo/seo-data-providers";
import { runDeepTechnicalSeoAudit } from "@/lib/seo/seo-deep-auditor";
import {
  ensureProgrammaticCountryHubCreated,
  generateAiSeoReport,
  publishDailyAutonomousGuide,
  runDailySeoShift,
  runGeoVisibilityProbes,
  runMonthlySeoShift,
  runWeeklySeoGeoShift,
} from "@/lib/seo/seo-autopilot-engine";
import { runAutonomousLiveSentinelShift } from "@/lib/seo/seo-autonomous-agent";
import {
  ensureStrategyWeightsSeeded,
  runStrategyCouncilDebate,
} from "@/lib/ai/seo-council";
import {
  deleteAzulRule,
  listAzulRules,
  searchAzulSeoMemories,
  upsertAzulRule,
} from "@/lib/ai/azul-pgvector";
import { ensureDefaultGovernanceSeeded } from "@/lib/ai/azul-governance";
import { fetchLiteLlmQuotaSnapshot } from "@/lib/ai/litellm-client";
import {
  reIndexAllAzulEmbeddings,
  runModelWatchdogCheck,
} from "@/lib/ai/model-watchdog";
import { readCachedImpactReport, refreshImpactReport } from "@/lib/seo/seo-impact";
import {
  getTopicClusterOverview,
  refreshClusterLinks,
} from "@/lib/seo/seo-topic-clusters";
import { readCachedSiteHealth, runSiteHealthCheck } from "@/lib/seo/seo-site-health";
import {
  readCachedIndexMonitor,
  runIndexMonitorCheck,
} from "@/lib/seo/seo-index-monitor";
import {
  addBacklinkToMonitor,
  generatePenguinSafePrDraft,
  runBacklinkMonitorCheck,
  type PrPlatform,
} from "@/lib/seo/seo-pr-outreach";
import {
  readLinkOpportunities,
  redraftOpportunityPitch,
  runLinkOpportunityScan,
  updateLinkOpportunity,
} from "@/lib/seo/seo-link-opportunities";
import { readRunLogs } from "@/lib/seo/seo-run-log";
import { aggregatePairs } from "@/lib/seo/seo-daily";
import { indexContentNow } from "@/lib/ai/model-watchdog";
import { submitUrlsToIndexNow } from "@/lib/seo/indexnow";
import { plainText } from "@/lib/seo/seo-content-quality";
import { invalidateRedirectMapCache } from "@/lib/seo/redirect-cache";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const auth = await requireAdminApiAuth(request);
  if (!auth.ok) return auth.response;

  return withSiteProfile(
    async () => {
      await Promise.all([ensureDefaultGovernanceSeeded(), ensureStrategyWeightsSeeded()]);

      const [
        profile,
        cfg,
        overview,
        silos,
        hubs,
        confidentialNames,
        competitors,
        impactReport,
        clusterPlan,
        siteHealth,
        indexMonitor,
        linkOpps,
        runLogs,
        rules,
        memories,
        watchdog,
        litellmQuota,
        gscPairs,
      ] = await Promise.all([
        loadCurrentSiteProfile(),
        getSeoAutopilotConfig(),
        seoOverview(),
        getSilos("en"),
        getCountryTradeHubs(),
        getConfidentialManufacturerNames(),
        getTrackedCompetitors(),
        readCachedImpactReport(),
        getTopicClusterOverview(),
        readCachedSiteHealth(),
        readCachedIndexMonitor(),
        readLinkOpportunities(),
        readRunLogs(),
        listAzulRules(),
        searchAzulSeoMemories({ limit: 15 }),
        runModelWatchdogCheck(false),
        fetchLiteLlmQuotaSnapshot(),
        aggregatePairs().catch(() => []),
      ]);

      const dfsCheck =
        cfg.dataForSeoLogin && cfg.dataForSeoPassword
          ? await checkDataForSeo(cfg, 6000)
          : { ok: false, balanceUsd: null, message: "Tanımlı değil" };

      let latestAuditRecord = null;
      let keywordsRaw: Array<
        Awaited<ReturnType<typeof prisma.seoKeywordTarget.findMany>>[number] & {
          snapshots?: Array<{ position: unknown; date: Date; url: string | null }>;
        }
      > = [];
      let councilSessions: Awaited<ReturnType<typeof prisma.seoCouncilSession.findMany>> = [];
      let strategyWeights: Awaited<ReturnType<typeof prisma.seoStrategyWeight.findMany>> = [];
      let actions: Awaited<ReturnType<typeof prisma.seoAutonomousAction.findMany>> = [];
      let reports: Awaited<ReturnType<typeof prisma.seoMonthlyReport.findMany>> = [];
      let geoProbes: Awaited<ReturnType<typeof prisma.geoVisibilityProbe.findMany>> = [];
      let prDrafts: Awaited<ReturnType<typeof prisma.seoPrCampaignDraft.findMany>> = [];
      let backlinks: Awaited<ReturnType<typeof prisma.seoBacklinkMonitor.findMany>> = [];
      let blogsInReview: Array<{
        id: string;
        slug: string;
        siloSlug: string;
        title: string;
        seoScore: number;
        updatedAt: Date;
      }> = [];
      let notFoundLogs: Awaited<ReturnType<typeof prisma.notFoundLog.findMany>> = [];
      let urlRedirects: Awaited<ReturnType<typeof prisma.urlRedirect.findMany>> = [];

      if (isDatabaseConfigured()) {
        const [
          dbAudit,
          dbKws,
          dbCouncil,
          dbWeights,
          dbActions,
          dbReports,
          dbGeo,
          dbPr,
          dbBl,
          dbReviewBlogs,
          db404s,
          dbRedirects,
        ] = await Promise.all([
          prisma.seoSiteAuditRun
            .findFirst({
              orderBy: { createdAt: "desc" },
              include: { issues: { orderBy: { createdAt: "desc" }, take: 80 } },
            })
            .catch(() => null),
          prisma.seoKeywordTarget
            .findMany({
              orderBy: [{ opportunityScore: "desc" }, { monthlySearchVolume: "desc" }],
              take: 250,
              include: {
                snapshots: {
                  where: { source: "DATAFORSEO" },
                  orderBy: { date: "desc" },
                  take: 1,
                  select: { position: true, date: true, url: true },
                },
              },
            })
            .catch(() => []),
          prisma.seoCouncilSession
            .findMany({ orderBy: { createdAt: "desc" }, take: 12 })
            .catch(() => []),
          prisma.seoStrategyWeight
            .findMany({ orderBy: { weight: "desc" } })
            .catch(() => []),
          prisma.seoAutonomousAction
            .findMany({ orderBy: { createdAt: "desc" }, take: 80 })
            .catch(() => []),
          prisma.seoMonthlyReport
            .findMany({ orderBy: { createdAt: "desc" }, take: 16 })
            .catch(() => []),
          prisma.geoVisibilityProbe
            .findMany({ orderBy: { createdAt: "desc" }, take: 24 })
            .catch(() => []),
          prisma.seoPrCampaignDraft
            .findMany({ orderBy: { createdAt: "desc" }, take: 16 })
            .catch(() => []),
          prisma.seoBacklinkMonitor
            .findMany({ orderBy: { updatedAt: "desc" }, take: 40 })
            .catch(() => []),
          prisma.blogPost
            .findMany({
              where: { status: "in_review" },
              orderBy: { updatedAt: "desc" },
              take: 12,
              select: {
                id: true,
                slug: true,
                title: true,
                seoScore: true,
                updatedAt: true,
                silo: { select: { slug: true } },
              },
            })
            .catch(() => []),
          prisma.notFoundLog
            .findMany({
              where: { resolved: false },
              orderBy: [{ hitCount: "desc" }, { lastSeenAt: "desc" }],
              take: 30,
            })
            .catch(() => []),
          prisma.urlRedirect
            .findMany({
              orderBy: [{ hitCount: "desc" }, { createdAt: "desc" }],
              take: 40,
            })
            .catch(() => []),
        ]);

        latestAuditRecord = dbAudit || (await runDeepTechnicalSeoAudit({ autoRepair: false }));
        keywordsRaw = dbKws;
        councilSessions = dbCouncil;
        strategyWeights = dbWeights;
        actions = dbActions;
        reports = dbReports;
        geoProbes = dbGeo;
        prDrafts = dbPr;
        backlinks = dbBl;
        blogsInReview = dbReviewBlogs.map((b) => ({
          id: b.id,
          slug: b.slug,
          siloSlug: b.silo?.slug || "agricultural-machinery",
          title: b.title,
          seoScore: b.seoScore,
          updatedAt: b.updatedAt,
        }));
        notFoundLogs = db404s;
        urlRedirects = dbRedirects;
      }

      const auditSummary = (latestAuditRecord?.summaryJson as {
        supplierLeaksFound?: number;
        siloIsolationViolations?: number;
      } | null) || {};

      return NextResponse.json({
        siteUrl: installation.url,
        profile: profile.fields,
        discovered: {
          sector: profile.sector,
          audience: profile.audience,
          seeds: profile.seeds,
        },
        profileIssue: profile.profileIssue,
        gscMismatch: Boolean(cfg.gscSiteUrl && !isSiteProperty(cfg.gscSiteUrl)),
        confidentialShieldCount: confidentialNames.length,
        silos: silos.map((s) => ({
          slug: s.slug,
          name: s.name,
          priorityWeight: s.priorityWeight,
          isPrimaryLocomotive: s.isPrimaryLocomotive,
        })),
        countryHubs: hubs.map((h) => ({
          id: h.id,
          siloSlug: h.silo_slug,
          countryName: h.country_name,
          countrySlug: h.country_slug,
          transitTimeDays: h.transit_time_days,
          title: h.title,
        })),
        config: {
          ...cfg,
          litellmApiKey: cfg.litellmApiKey ? "••••••••" + cfg.litellmApiKey.slice(-4) : "",
          dataForSeoPassword: cfg.dataForSeoPassword ? "••••••••" : "",
          serpbearApiKey: cfg.serpbearApiKey ? "••••••••" : "",
          gscServiceAccountJson: cfg.gscServiceAccountJson ? "[CONFIGURED]" : "",
        },
        overview,
        latestAudit: latestAuditRecord
          ? {
              overallScore: latestAuditRecord.overallScore,
              pagesScanned: latestAuditRecord.pagesScanned,
              metaScore: latestAuditRecord.metaScore,
              contentScore: latestAuditRecord.contentScore,
              mediaScore: latestAuditRecord.mediaScore,
              b2bSpecsScore: latestAuditRecord.b2bSpecsScore,
              schemaScore: latestAuditRecord.schemaScore,
              crawlScore: latestAuditRecord.crawlScore,
              siloIsolationScore: latestAuditRecord.siloIsolationScore,
              complianceScore: latestAuditRecord.complianceScore,
              supplierLeaksFound: auditSummary.supplierLeaksFound ?? 0,
              siloIsolationViolations: auditSummary.siloIsolationViolations ?? 0,
              openIssuesCount: latestAuditRecord.openIssuesCount,
              autoFixedCount: latestAuditRecord.autoFixedCount,
              issues: latestAuditRecord.issues.map((i) => ({
                id: i.id,
                targetUrl: i.targetUrl,
                issueCode: i.issueCode,
                severity: i.severity,
                status: i.status,
                message: i.message,
                fixedValue: i.fixedValue,
              })),
            }
          : null,
        impactReport,
        clusterPlan,
        siteHealth,
        indexMonitor,
        gscLive: gscPairs.slice(0, 100).map((p) => ({
          query: p.query,
          pageUrl: p.page,
          clicks: p.clicks,
          impressions: p.impressions,
          position: p.position > 0 ? Number(p.position.toFixed(1)) : null,
        })),
        keywords: keywordsRaw.map((k) => ({
          id: k.id,
          keyword: k.keyword,
          clusterKey: k.clusterKey,
          sourceTrack: k.sourceTrack,
          serpPreferredType: k.serpPreferredType,
          status: k.status,
          monthlySearchVolume: k.monthlySearchVolume,
          opportunityScore: Number(k.opportunityScore),
          currentPosition: k.currentPosition != null ? Number(k.currentPosition) : null,
          previousPosition: k.previousPosition != null ? Number(k.previousPosition) : null,
          clicks28d: k.clicks28d,
          impressions28d: k.impressions28d,
          targetUrl: k.targetUrl,
          lastCheckedAt: k.lastCheckedAt ? k.lastCheckedAt.toISOString() : null,
          createdAt: k.createdAt.toISOString(),
          standard: k.snapshots?.[0]
            ? {
                position:
                  k.snapshots[0].position != null ? Number(k.snapshots[0].position) : null,
                day: k.snapshots[0].date.toISOString(),
                url: k.snapshots[0].url,
              }
            : null,
        })),
        competitors,
        councilSessions: councilSessions.map((c) => ({
          id: c.id,
          sessionType: c.sessionType,
          siloSlug: c.siloSlug,
          topic: c.topic,
          proposerModel: c.proposerModel,
          criticModel: c.criticModel,
          judgeModel: c.judgeModel,
          proposerThesis: c.proposerThesis,
          criticCounter: c.criticCounter,
          finalVerdict: c.finalVerdict,
          memoryLearned: c.memoryLearned,
          createdAt: c.createdAt.toISOString(),
        })),
        strategyWeights: strategyWeights.map((w) => ({
          id: w.id,
          strategyKey: w.strategyKey,
          label: w.label,
          weight: Number(w.weight),
          winCount: w.winCount,
          lossCount: w.lossCount,
        })),
        actions: actions.map((a) => ({
          id: a.id,
          actionType: a.actionType,
          siloSlug: a.siloSlug,
          targetUrl: a.targetUrl,
          status: a.status,
          isWildcardExperiment: a.isWildcardExperiment,
          providerModel: a.providerModel || a.makerModel,
          criticScore: a.criticScore != null ? Number(a.criticScore) : null,
          rationale: a.rationale,
          createdAt: a.createdAt.toISOString(),
        })),
        reports: reports.map((r) => ({
          id: r.id,
          periodLabel: r.periodLabel,
          formatType: r.formatType,
          title: r.title,
          executiveSummary: r.executiveSummary,
          createdAt: r.createdAt.toISOString(),
        })),
        geoProbes: geoProbes.map((g) => ({
          id: g.id,
          siloSlug: g.siloSlug,
          providerModel: g.providerModel,
          promptText: g.promptText,
          azulMentioned: g.azulMentioned,
          gapActionNeeded: g.gapActionNeeded,
          createdAt: g.createdAt.toISOString(),
        })),
        prDrafts: prDrafts.map((p) => ({
          id: p.id,
          platform: p.platform,
          title: p.title,
          targetUrl: p.targetUrl,
          anchorText: p.anchorText,
          anchorCategory: p.anchorCategory,
          contentHtml: p.contentHtml,
          createdAt: p.createdAt.toISOString(),
        })),
        backlinks: backlinks.map((b) => ({
          id: b.id,
          sourceUrl: b.sourceUrl,
          targetUrl: b.targetUrl,
          platform: b.platform,
          httpStatus: b.httpStatus,
          status: b.status,
        })),
        linkOpps,
        runLogs,
        blogsInReview: blogsInReview.map((b) => ({
          id: b.id,
          slug: b.slug,
          siloSlug: b.siloSlug,
          title: b.title,
          seoScore: b.seoScore,
          updatedAt: b.updatedAt.toISOString(),
        })),
        notFoundLogs: notFoundLogs.map((n) => ({
          id: n.id,
          path: n.path,
          referrer: n.referrer,
          hitCount: n.hitCount,
          suggestedTarget: n.suggestedTarget,
          lastSeenAt: n.lastSeenAt.toISOString(),
        })),
        urlRedirects: urlRedirects.map((r) => ({
          id: r.id,
          fromPath: r.fromPath,
          toPath: r.toPath,
          statusCode: r.statusCode,
          isActive: r.isActive,
          hitCount: r.hitCount,
          reason: r.reason,
        })),
        quota: {
          litellm: litellmQuota,
          dataForSeoBalanceUsd: dfsCheck.balanceUsd,
          dataForSeoMessage: dfsCheck.message,
        },
        rules,
        memories,
        watchdog,
      });
    },
    { allowRepair: true }
  );
}

export async function POST(request: NextRequest) {
  const auth = await requireAdminApiAuth(request);
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();
    const action = String(body.action || "");

    // Direct destructive rollback is permanently disabled (HTTP 409) in favor of review suggestions!
    if (action === "rollback_action") {
      return NextResponse.json(
        {
          ok: false,
          error:
            "Doğrudan geri alma güvenlik nedeniyle kapalıdır. Lütfen 'review_action' ile inceleme önerisi oluşturun.",
        },
        { status: 409 }
      );
    }

    return await withSiteProfile(
      async () => {
        switch (action) {
          case "save_profile": {
            const parsed = profileFields.safeParse(body.profile);
            if (!parsed.success) {
              return NextResponse.json(
                { ok: false, error: "Geçersiz site profili alanları." },
                { status: 400 }
              );
            }
            if (isDatabaseConfigured()) {
              await writeSeoSetting(prisma, profileKey, parsed.data);
            }
            return NextResponse.json({ ok: true, profile: parsed.data });
          }

          case "save_tracking": {
            const parsed = trackingSchema.safeParse(body.tracking);
            if (!parsed.success) {
              return NextResponse.json(
                { ok: false, error: parsed.error.issues[0]?.message || "Geçersiz takip ayarları." },
                { status: 400 }
              );
            }
            if (isDatabaseConfigured()) {
              await writeSeoSetting(prisma, trackingKey, {
                ...parsed.data,
                adultVolume: false,
              });
            }
            return NextResponse.json({ ok: true });
          }

          case "save_silo_weights": {
            const saved = await saveB2bSeoConfig({ siloWeights: body.siloWeights || {} });
            return NextResponse.json({ ok: true, siloWeights: saved.siloWeights });
          }

          case "save_config": {
            const payload = { ...(body.config || {}) };
            if (String(payload.litellmApiKey || "").startsWith("••••")) delete payload.litellmApiKey;
            if (String(payload.dataForSeoPassword || "").startsWith("••••")) {
              delete payload.dataForSeoPassword;
            }
            if (String(payload.serpbearApiKey || "").startsWith("••••")) delete payload.serpbearApiKey;
            if (payload.gscServiceAccountJson === "[CONFIGURED]") {
              delete payload.gscServiceAccountJson;
            }
            if (payload.gscSiteUrl && !isSiteProperty(payload.gscSiteUrl)) {
              return NextResponse.json(
                { ok: false, error: "Search Console mülkü site alan adıyla uyuşmuyor." },
                { status: 400 }
              );
            }
            const saved = await saveB2bSeoConfig(payload);
            return NextResponse.json({ ok: true, saved: { mode: saved.mode } });
          }

          case "test_connections": {
            const cfg = await getSeoAutopilotConfig();
            const [google, dataForSeo] = await Promise.all([
              checkSearchConsole(cfg),
              checkDataForSeo(cfg),
            ]);
            return NextResponse.json({ ok: true, google, dataForSeo });
          }

          case "run_deep_audit":
          case "run_audit": {
            const audit = await runDeepTechnicalSeoAudit({
              triggerSource: "ADMIN_MANUAL",
              autoRepair: Boolean(body.autoRepair ?? true),
              maxRepairs: Number(body.maxRepairs ?? 20),
            });
            return NextResponse.json({ ok: true, audit });
          }

          case "run_daily_shift": {
            const res = await runDailySeoShift();
            return NextResponse.json({ ok: true, ...res });
          }

          case "run_weekly_shift": {
            const res = await runWeeklySeoGeoShift();
            return NextResponse.json({ ok: true, ...res });
          }

          case "run_monthly_shift": {
            const res = await runMonthlySeoShift();
            return NextResponse.json({ ok: true, ...res });
          }

          case "run_sentinel_shift": {
            const res = await runAutonomousLiveSentinelShift();
            return NextResponse.json({ ok: true, ...res });
          }

          case "publish_guide_now":
          case "generate_guide": {
            const res = await publishDailyAutonomousGuide({
              forceWildcard: Boolean(body.forceWildcard),
              siloSlug: body.siloSlug,
              topic: body.topic,
            });
            return NextResponse.json(res, { status: res.ok ? 200 : 422 });
          }

          case "create_country_hub": {
            const countryName = String(body.countryName || "").trim();
            const res = await ensureProgrammaticCountryHubCreated(
              countryName
                ? {
                    siloSlug: String(body.siloSlug || "agricultural-machinery"),
                    countryName,
                    countrySlug: countryName.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
                  }
                : undefined
            );
            return NextResponse.json({ ok: true, ...res });
          }

          case "refresh_impact": {
            const report = await refreshImpactReport();
            return NextResponse.json({ ok: true, report });
          }

          case "refresh_cluster_links": {
            const res = await refreshClusterLinks();
            return NextResponse.json({ ok: true, ...res });
          }

          case "run_site_health": {
            const report = await runSiteHealthCheck();
            return NextResponse.json({ ok: true, report });
          }

          case "run_index_monitor": {
            const report = await runIndexMonitorCheck();
            return NextResponse.json({ ok: true, report });
          }

          case "fetch_gsc_live": {
            const res = await fetchGscLiveQueryPages(Number(body.days || 90));
            return NextResponse.json(res);
          }

          case "add_competitor": {
            const dom = competitorDomain(String(body.domain || ""));
            if (!dom) {
              return NextResponse.json(
                { ok: false, error: "Geçerli bir rakip alan adı girin." },
                { status: 400 }
              );
            }
            const list = await getTrackedCompetitors();
            if (!list.some((c) => c.domain === dom)) {
              list.push({
                domain: dom,
                label: String(body.label || "B2B Rakip").slice(0, 80),
                estMonthlyTraffic: 0,
                organicKeywords: 0,
                source: "Manuel",
                lastScannedAt: new Date().toISOString().slice(0, 10),
              });
              await saveTrackedCompetitors(list);
            }
            return NextResponse.json({ ok: true });
          }

          case "remove_competitor": {
            const dom = String(body.domain || "").toLowerCase();
            const list = (await getTrackedCompetitors()).filter((c) => c.domain !== dom);
            await saveTrackedCompetitors(list);
            return NextResponse.json({ ok: true });
          }

          case "mine_competitors": {
            const res = await discoverCompetitorKeywordsWithDataForSeo({
              maxCompetitors: 3,
              maxKeywordsPerCompetitor: 50,
            });
            return NextResponse.json({ ok: true, ...res });
          }

          case "add_keyword": {
            const kw = String(body.keyword || "")
              .trim()
              .toLowerCase()
              .slice(0, 185);
            if (!kw || !isCommerciallyRelevantKeyword(kw)) {
              return NextResponse.json(
                { ok: false, error: "Geçersiz veya B2B kapsamı dışında anahtar kelime." },
                { status: 400 }
              );
            }
            const clusterKey = String(
              body.clusterKey || body.clusterName || "agricultural-machinery"
            ).slice(0, 118);
            if (isDatabaseConfigured()) {
              const silo = await prisma.silo.findUnique({ where: { slug: clusterKey } });
              await prisma.seoKeywordTarget.upsert({
                where: {
                  keyword_targetLocale_targetCountry: {
                    keyword: kw,
                    targetLocale: site().language,
                    targetCountry: site().country,
                  },
                },
                create: {
                  siloId: silo?.id || null,
                  keyword: kw,
                  normalizedKeyword: kw,
                  targetLocale: site().language,
                  targetCountry: site().country,
                  clusterKey,
                  tier: 2,
                  sourceTrack: String(body.sourceTrack || "CATALOG_DRIVEN").slice(0, 32),
                  serpPreferredType: inferPreferredSerpType(kw),
                  opportunityScore: 72,
                  status: "ACTIVE",
                },
                update: {
                  status: "ACTIVE",
                  clusterKey,
                },
              });
            }
            return NextResponse.json({ ok: true });
          }

          case "run_council_debate": {
            const res = await runStrategyCouncilDebate(
              body.sessionType === "MONTHLY_BOARD" ? "MONTHLY_BOARD" : "WEEKLY_DEBATE",
              String(body.siloSlug || "agricultural-machinery")
            );
            return NextResponse.json(res, { status: res.ok ? 200 : 502 });
          }

          case "review_action": {
            const res = await reviewAction(String(body.actionId || ""));
            return NextResponse.json(res, { status: res.ok ? 200 : 404 });
          }

          case "generate_report": {
            const rep = await generateAiSeoReport({
              formatType: body.formatType === "INTERNAL_TECH" ? "INTERNAL_TECH" : "CLIENT_PDF",
              period: body.period,
              start: body.start,
              end: body.end,
              days: body.days != null ? Number(body.days) : undefined,
            });
            return NextResponse.json({ ok: true, report: rep });
          }

          case "run_geo_probes": {
            const res = await runGeoVisibilityProbes();
            return NextResponse.json({ ok: true, ...res });
          }

          case "generate_pr_draft": {
            const res = await generatePenguinSafePrDraft({
              platform: (body.platform || "TRADE_PORTAL") as PrPlatform,
              siloSlug: body.siloSlug || "agricultural-machinery",
            });
            return NextResponse.json(res, { status: res.ok ? 200 : 502 });
          }

          case "scan_link_opps": {
            const res = await runLinkOpportunityScan({ draftTop: 4 });
            return NextResponse.json(res);
          }

          case "update_link_opp": {
            const item = await updateLinkOpportunity({
              domain: String(body.domain || ""),
              status: body.status,
              contactEmails: body.contactEmails,
              note: body.note,
              wonUrl: body.wonUrl,
            });
            return NextResponse.json({ ok: true, item });
          }

          case "draft_link_opp_pitch": {
            const item = await redraftOpportunityPitch(String(body.domain || ""));
            return NextResponse.json({ ok: true, item });
          }

          case "add_backlink_monitor": {
            const row = await addBacklinkToMonitor({
              sourceUrl: String(body.sourceUrl || ""),
              targetUrl: String(body.targetUrl || installation.url),
              platform: String(body.platform || "EXTERNAL"),
            });
            return NextResponse.json({ ok: true, row });
          }

          case "check_backlinks": {
            const res = await runBacklinkMonitorCheck();
            return NextResponse.json({ ok: true, ...res });
          }

          case "ping_watchdog": {
            const wd = await runModelWatchdogCheck(true);
            return NextResponse.json({ ok: true, watchdog: wd });
          }

          case "reindex_pgvector": {
            const res = await reIndexAllAzulEmbeddings(300, 250);
            return NextResponse.json(res, { status: res.ok ? 200 : 500 });
          }

          case "add_rule": {
            const title = String(body.title || "").trim().slice(0, 180);
            const content = String(body.content || "").trim().slice(0, 1500);
            if (!title || !content) {
              return NextResponse.json(
                { ok: false, error: "Kural başlığı ve içeriği zorunludur." },
                { status: 400 }
              );
            }
            await upsertAzulRule({
              id: `rule-${Date.now()}`,
              scope: body.scope === "SILO" ? "SILO" : "GLOBAL",
              scopeKey: String(body.scopeKey || "all").slice(0, 75),
              ruleType: ["DO", "DONT", "EXCLUSION", "THRESHOLD"].includes(body.ruleType)
                ? body.ruleType
                : "DO",
              title,
              content,
              priority: 75,
              isActive: true,
              source: "ADMIN",
            });
            return NextResponse.json({ ok: true });
          }

          case "delete_rule": {
            await deleteAzulRule(String(body.id || ""));
            return NextResponse.json({ ok: true });
          }

          case "approve_review_blog": {
            const blogId = String(body.blogId || "").trim();
            if (!blogId || !isDatabaseConfigured()) {
              return NextResponse.json({ ok: false, error: "Geçersiz rehber ID." }, { status: 400 });
            }
            const blog = await prisma.blogPost.findUnique({
              where: { id: blogId },
              include: { silo: { select: { slug: true } } },
            });
            if (!blog) {
              return NextResponse.json({ ok: false, error: "Rehber bulunamadı." }, { status: 404 });
            }
            const siloSlug = blog.silo?.slug || "agricultural-machinery";
            const canonicalUrl = `/en/${siloSlug}/guides/${blog.slug}`;
            await prisma.blogPost.update({
              where: { id: blog.id },
              data: { status: "published", publishDate: new Date() },
            });
            await prisma.seoAutonomousAction
              .updateMany({
                where: { targetEntityType: "BLOG", targetEntityId: blog.id, status: "IN_REVIEW" },
                data: { status: "APPLIED_OBSERVING" },
              })
              .catch(() => {});
            await indexContentNow({
              entityType: "BLOG",
              entityId: blog.id,
              siloSlug,
              url: canonicalUrl,
              title: blog.title,
              bodyText: `${blog.focusKeyword || ""} ${blog.excerpt} ${plainText(blog.content).slice(0, 600)}`,
            }).catch(() => {});
            await submitUrlsToIndexNow([canonicalUrl, `/en/blog/${blog.slug}`, "/sitemap.xml"]).catch(
              () => {}
            );
            return NextResponse.json({ ok: true, url: canonicalUrl });
          }

          case "delete_review_blog": {
            const blogId = String(body.blogId || "").trim();
            if (!blogId || !isDatabaseConfigured()) {
              return NextResponse.json({ ok: false, error: "Geçersiz rehber ID." }, { status: 400 });
            }
            await prisma.blogPost.update({
              where: { id: blogId },
              data: { status: "archived" },
            });
            return NextResponse.json({ ok: true });
          }

          case "add_url_redirect": {
            if (!isDatabaseConfigured()) {
              return NextResponse.json({ ok: false, error: "Veritabanı kapalı." }, { status: 400 });
            }
            const rawFrom = String(body.fromPath || "").trim().split(/[?#]/)[0];
            const rawTo = String(body.toPath || "").trim();
            const fromPath =
              rawFrom.length > 1 && rawFrom.endsWith("/") ? rawFrom.slice(0, -1) : rawFrom;
            if (
              !fromPath.startsWith("/") ||
              fromPath.startsWith("/admin") ||
              fromPath.startsWith("/api") ||
              !rawTo ||
              (!rawTo.startsWith("/") && !/^https?:\/\//i.test(rawTo)) ||
              fromPath === rawTo
            ) {
              return NextResponse.json(
                { ok: false, error: "Geçerli bir kaynak (/eski-yol) ve hedef (/en/...) girin." },
                { status: 400 }
              );
            }
            const statusCode = Number(body.statusCode) === 302 ? 302 : 301;
            const redirect = await prisma.urlRedirect.upsert({
              where: { fromPath },
              create: {
                fromPath,
                toPath: rawTo,
                statusCode,
                isActive: true,
                reason: body.reason ? String(body.reason).slice(0, 240) : "Admin 301 Yönlendirme",
              },
              update: {
                toPath: rawTo,
                statusCode,
                isActive: true,
              },
            });
            await prisma.notFoundLog
              .updateMany({
                where: { path: { in: [fromPath, `${fromPath}/`] } },
                data: { resolved: true, suggestedTarget: rawTo },
              })
              .catch(() => {});
            invalidateRedirectMapCache();
            return NextResponse.json({ ok: true, redirect });
          }

          case "delete_url_redirect": {
            const id = String(body.id || "").trim();
            if (id && isDatabaseConfigured()) {
              await prisma.urlRedirect.delete({ where: { id } }).catch(() => {});
              invalidateRedirectMapCache();
            }
            return NextResponse.json({ ok: true });
          }

          case "resolve_404": {
            const id = String(body.id || "").trim();
            if (id && isDatabaseConfigured()) {
              await prisma.notFoundLog
                .update({ where: { id }, data: { resolved: true } })
                .catch(() => {});
            }
            return NextResponse.json({ ok: true });
          }

          default:
            return NextResponse.json(
              { ok: false, error: `Bilinmeyen işlem: ${action}` },
              { status: 400 }
            );
        }
      },
      { allowRepair: action === "save_profile" || action === "save_config" }
    );
  } catch (error: unknown) {
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : "İşlem başarısız oldu." },
      { status: 500 }
    );
  }
}
