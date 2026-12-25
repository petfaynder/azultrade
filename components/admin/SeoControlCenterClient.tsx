"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  Brain,
  CheckCircle2,
  Copy,
  Database,
  ExternalLink,
  FileText,
  Globe,
  Layers,
  Loader2,
  Mic,
  MicOff,
  Play,
  Plus,
  Radar,
  RefreshCw,
  RotateCcw,
  Save,
  ShieldCheck,
  Sliders,
  Sparkles,
  Trash2,
  TrendingUp,
} from "lucide-react";
import { reportPeriod, turkeyDay } from "@/lib/report-calendar";
import type { Check, AccountCheck } from "@/lib/seo/seo-connections";
import { SeoObservation, TrackingForm, type Overview } from "./SeoObservation";

type TabId =
  | "ACTIVITY"
  | "OVERVIEW"
  | "KEYWORDS"
  | "COUNCIL"
  | "REPORTS"
  | "GEO_PR"
  | "GOVERNANCE";

const LINK_OPP_STATUS_LABELS: Record<string, string> = {
  NEW: "Yeni Fırsat",
  DRAFT_READY: "Taslak Hazır",
  CONTACTED: "E-posta Gönderildi",
  LINK_WON: "Link Kazanıldı ✓",
  REJECTED: "Olumsuz",
  IGNORED: "Yoksay",
};

interface SeoRunRecordUi {
  id: string;
  task: string;
  startedAt: string;
  finishedAt: string;
  durationMs: number;
  status: "OK" | "WARN" | "FAILED";
  steps: Array<{
    name: string;
    label: string;
    status: "OK" | "WARN" | "FAILED";
    durationMs: number;
    detail?: string;
    error?: string;
    aiModels?: Array<{ model: string; ok: number; fail: number; lastError?: string }>;
  }>;
}

interface DashboardPayload {
  siteUrl: string;
  profile: {
    brand: string;
    sector: string;
    audience: string;
    tone: string;
    advantages: string[];
    seeds: string[];
    excludedTerms: string[];
    country: string;
    language: string;
    locationCode: number;
  };
  discovered: {
    sector: string;
    audience: string;
    seeds: string[];
  };
  profileIssue: boolean;
  gscMismatch: boolean;
  confidentialShieldCount: number;
  silos: Array<{
    slug: string;
    name: string;
    priorityWeight: number;
    isPrimaryLocomotive: boolean;
  }>;
  countryHubs: Array<{
    id: string;
    siloSlug: string;
    countryName: string;
    countrySlug: string;
    transitTimeDays: string;
    title: string;
  }>;
  config: {
    mode: "FULL_AUTO" | "SEMI_AUTO" | "PAUSED";
    maxBlogsPerDay: number;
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
  };
  overview: Overview;
  latestAudit: {
    overallScore: number;
    pagesScanned: number;
    metaScore: number;
    contentScore: number;
    mediaScore: number;
    b2bSpecsScore: number;
    schemaScore: number;
    crawlScore: number;
    siloIsolationScore: number;
    complianceScore: number;
    supplierLeaksFound: number;
    siloIsolationViolations: number;
    openIssuesCount: number;
    autoFixedCount: number;
    issues: Array<{
      id: string;
      targetUrl: string;
      issueCode: string;
      severity: string;
      status: string;
      message: string;
      fixedValue?: string | null;
    }>;
  } | null;
  impactReport: {
    ok: boolean;
    error?: string;
    siteTrendRatio: number | null;
    overall: { UP: number; NEUTRAL: number; DOWN: number; WAITING: number; NODATA: number };
    rows: Array<{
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
    }>;
  } | null;
  clusterPlan: Array<{
    key: string;
    label: string;
    siloSlug: string;
    isFocus: boolean;
    totalVolume: number;
    headKeyword: string;
    pillar: { id: string; slug: string; title: string; words: number } | null;
    supports: Array<{ id: string; slug: string; title: string }>;
  }>;
  siteHealth: {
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
    sitemap: {
      urlCount: number;
      sampled: number;
      badStatus: Array<{ url: string; status: number }>;
      robotsHasSitemap: boolean;
    };
  } | null;
  indexMonitor: {
    generatedAt: string;
    indexedCount: number;
    notIndexedCount: number;
    errorCount: number;
    issues: string[];
    results: Array<{
      label: string;
      url: string;
      ok: boolean;
      indexed: boolean;
      verdict?: string;
      coverageState?: string;
      robotsBlocked?: boolean;
      canonicalMismatch?: boolean;
      error?: string;
    }>;
  } | null;
  gscLive: Array<{
    query: string;
    pageUrl: string;
    clicks: number;
    impressions: number;
    position: number | null;
  }>;
  keywords: Array<{
    id: string;
    keyword: string;
    clusterKey: string;
    sourceTrack: string;
    serpPreferredType: string;
    status: string;
    monthlySearchVolume: number;
    opportunityScore: number;
    currentPosition: number | null;
    previousPosition: number | null;
    clicks28d: number;
    impressions28d: number;
    targetUrl: string | null;
    lastCheckedAt: string | null;
    createdAt: string;
    standard?: { position: number | null; day: string; url: string | null } | null;
  }>;
  competitors: Array<{
    domain: string;
    label: string;
    estMonthlyTraffic: number;
    organicKeywords: number;
    source: string;
    lastScannedAt: string;
  }>;
  councilSessions: Array<{
    id: string;
    sessionType: string;
    siloSlug?: string | null;
    topic: string;
    proposerModel: string;
    criticModel: string;
    judgeModel?: string | null;
    proposerThesis: string;
    criticCounter: string;
    finalVerdict: string;
    memoryLearned?: string | null;
    createdAt: string;
  }>;
  strategyWeights: Array<{
    id: string;
    strategyKey: string;
    label: string;
    weight: number;
    winCount: number;
    lossCount: number;
  }>;
  actions: Array<{
    id: string;
    actionType: string;
    siloSlug?: string | null;
    targetUrl: string;
    status: string;
    isWildcardExperiment: boolean;
    providerModel?: string | null;
    criticScore?: number | null;
    rationale?: string | null;
    createdAt: string;
  }>;
  reports: Array<{
    id: string;
    periodLabel: string;
    formatType: string;
    title: string;
    executiveSummary: string;
    createdAt: string;
  }>;
  geoProbes: Array<{
    id: string;
    siloSlug: string;
    providerModel: string;
    promptText: string;
    azulMentioned: boolean;
    gapActionNeeded?: string | null;
    createdAt: string;
  }>;
  prDrafts: Array<{
    id: string;
    platform: string;
    title: string;
    targetUrl: string;
    anchorText: string;
    anchorCategory: string;
    contentHtml: string;
    createdAt: string;
  }>;
  backlinks: Array<{
    id: string;
    sourceUrl: string;
    targetUrl: string;
    platform: string;
    httpStatus?: number | null;
    status: string;
  }>;
  linkOpps: {
    items: Array<{
      domain: string;
      score: number;
      kind: "BLOG_MEDIA" | "DIRECTORY";
      country?: string;
      linkedCompetitors: string[];
      sampleUrls: string[];
      sampleTitles: string[];
      contactEmails: string[];
      status: string;
      pitch?: {
        subject: string;
        body: string;
        targetUrl: string;
        angle?: string;
        draftedAt: string;
      } | null;
      wonUrl?: string;
      note?: string;
    }>;
    lastRun: {
      at: string;
      ok: boolean;
      error?: string;
      competitorsScanned: string[];
      rawLinksSeen: number;
      skipped: Record<string, number>;
      newFound: number;
      updated: number;
      drafted: number;
    } | null;
  };
  runLogs: {
    runs: SeoRunRecordUi[];
    sentinelRuns: SeoRunRecordUi[];
  };
  blogsInReview: Array<{
    id: string;
    slug: string;
    siloSlug?: string;
    title: string;
    seoScore: number;
    updatedAt: string;
  }>;
  notFoundLogs?: Array<{
    id: string;
    path: string;
    referrer?: string | null;
    hitCount: number;
    suggestedTarget?: string | null;
    lastSeenAt: string;
  }>;
  urlRedirects?: Array<{
    id: string;
    fromPath: string;
    toPath: string;
    statusCode: number;
    isActive: boolean;
    hitCount: number;
    reason?: string | null;
  }>;
  quota: {
    litellm: {
      connected: boolean;
      keyAlias: string | null;
      spendUsd: number;
      maxBudgetUsd: number | null;
      remainingBudgetUsd: number | null;
      budgetResetAt: string | null;
      rpmLimit: number | null;
      tpmLimit: number | null;
      softBudgetCooldown: boolean;
      modelSpend: Array<{ model: string; spendUsd: number }>;
      circuitBreaker: Array<{ alias: string; remainingSec: number }>;
      error?: string;
    } | null;
    dataForSeoBalanceUsd: number | null;
    dataForSeoMessage: string;
  };
  rules: Array<{
    id: string;
    scope: string;
    scopeKey: string;
    ruleType: string;
    title: string;
    content: string;
    priority: number;
    source: string;
  }>;
  memories: Array<{
    id: string;
    category: string;
    siloSlug: string;
    summary: string;
    createdAt: string;
  }>;
  watchdog: {
    litellmReachable: boolean;
    registeredModelsCount: number;
    providerBreakdown: Record<string, number>;
    pgvector: {
      connected: boolean;
      mode: string;
      memoriesCount: number;
      embeddingsCount: number;
      rulesCount: number;
      lastError?: string | null;
    };
    roleChecks: Array<{
      role: string;
      label: string;
      ok: boolean;
      modelUsed: string;
      provider: string;
      latencyMs: number;
    }>;
  } | null;
}

export function SeoControlCenterClient() {
  const [tab, setTab] = useState<TabId>("ACTIVITY");
  const [actFilter, setActFilter] = useState<"ALL" | "PROBLEM">("ALL");
  const [data, setData] = useState<DashboardPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [toast, setToast] = useState<{ type: "ok" | "err"; msg: string } | null>(null);

  // Keyword, Competitor & Country Hub form states
  const [newKw, setNewKw] = useState("");
  const [newKwCluster, setNewKwCluster] = useState("agricultural-machinery");
  const [newKwTrack, setNewKwTrack] = useState("CATALOG_DRIVEN");
  const [newCompDomain, setNewCompDomain] = useState("");
  const [newCompLabel, setNewCompLabel] = useState("Global B2B Rakip");
  const [newHubSilo, setNewHubSilo] = useState("agricultural-machinery");
  const [newHubCountry, setNewHubCountry] = useState("");
  const [kwSortBy, setKwSortBy] = useState<
    "monthlySearchVolume" | "opportunityScore" | "currentPosition" | "traffic" | "createdAt"
  >("opportunityScore");
  const [kwSortDir, setKwSortDir] = useState<"desc" | "asc">("desc");

  // Reports
  const [reportFormat, setReportFormat] = useState<"CLIENT_PDF" | "INTERNAL_TECH">("CLIENT_PDF");
  const [periodChoice, setPeriodChoice] = useState("lastWeek");
  const [reportMonth, setReportMonth] = useState("");
  const [reportStart, setReportStart] = useState("");
  const [reportEnd, setReportEnd] = useState("");
  const reportInput = /^\d+$/.test(periodChoice)
    ? { period: "rolling", days: Number(periodChoice) }
    : {
        period: periodChoice,
        start: periodChoice === "month" ? reportMonth : reportStart,
        end: reportEnd,
      };
  let periodPreview = "";
  try {
    periodPreview = reportPeriod(reportInput).label;
  } catch {
    // incomplete custom dates
  }

  // PR & Backlinks
  const [prPlatform, setPrPlatform] = useState<
    "TRADE_PORTAL" | "MEDIUM" | "SUBSTACK" | "LINKEDIN_PULSE" | "WHITEPRESS" | "COLLABORATOR" | "R10"
  >("TRADE_PORTAL");
  const [blSourceUrl, setBlSourceUrl] = useState("");
  const [blTargetUrl, setBlTargetUrl] = useState("");
  const [blPlatform, setBlPlatform] = useState("TRADE_PORTAL");
  const [oppOpen, setOppOpen] = useState<string | null>(null);
  const [oppFilter, setOppFilter] = useState<"ACTIVE" | "ALL">("ACTIVE");

  // GSC 28 / 90 day toggle
  const [gscRange, setGscRange] = useState<28 | 90>(28);
  const [gsc90Rows, setGsc90Rows] = useState<DashboardPayload["gscLive"] | null>(null);
  const [gsc90Loading, setGsc90Loading] = useState(false);

  // Voice Rule Editor & 301 Redirect Manager
  const [ruleTitle, setRuleTitle] = useState("");
  const [redirFrom, setRedirFrom] = useState("");
  const [redirTo, setRedirTo] = useState("");
  const [ruleContent, setRuleContent] = useState("");
  const [ruleType, setRuleType] = useState<"DO" | "DONT" | "EXCLUSION" | "THRESHOLD">("DO");
  const [recording, setRecording] = useState(false);
  const mediaRecRef = useRef<MediaRecorder | null>(null);

  const [cfgForm, setCfgForm] = useState<DashboardPayload["config"] | null>(null);
  const [siloWeightsForm, setSiloWeightsForm] = useState<Record<string, number>>({});
  const [checks, setChecks] = useState<{
    google: Check;
    dataForSeo: AccountCheck;
  } | null>(null);

  const loadAll = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/seo-command", { cache: "no-store" });
      if (!res.ok) throw new Error("SEO Komuta verileri yüklenemedi.");
      const json = (await res.json()) as DashboardPayload;
      setData(json);
      setBlTargetUrl((prev) => prev || json.siteUrl + "/en/agricultural-machinery");
      setCfgForm(json.config);
      setSiloWeightsForm(json.config.siloWeights || {});
    } catch (e) {
      setToast({ type: "err", msg: e instanceof Error ? e.message : "Bağlantı hatası" });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const switchGscRange = useCallback(
    async (next: 28 | 90) => {
      setGscRange(next);
      if (next === 90 && gsc90Rows === null && !gsc90Loading) {
        setGsc90Loading(true);
        try {
          const res = await fetch("/api/admin/seo-command", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "fetch_gsc_live", days: 90 }),
          });
          const json = (await res.json()) as {
            ok?: boolean;
            rows?: DashboardPayload["gscLive"];
            error?: string;
          };
          if (json.ok && Array.isArray(json.rows)) {
            setGsc90Rows(json.rows);
          } else {
            setToast({ type: "err", msg: json.error || "90 günlük GSC verisi alınamadı." });
            setGscRange(28);
          }
        } catch {
          setToast({ type: "err", msg: "90 günlük GSC verisi alınamadı." });
          setGscRange(28);
        } finally {
          setGsc90Loading(false);
        }
      }
    },
    [gsc90Rows, gsc90Loading]
  );

  async function runAction(
    actionKey: string,
    payload: Record<string, unknown>,
    successMsg: string
  ) {
    setBusy(actionKey);
    setToast(null);
    try {
      const res = await fetch("/api/admin/seo-command", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: actionKey, ...payload }),
      });
      const json = await res.json();
      if (!res.ok || json.ok === false) {
        throw new Error(json.error || "İşlem tamamlanamadı.");
      }
      if (actionKey === "test_connections") {
        setChecks(json);
        setData((prev) =>
          prev?.quota
            ? {
                ...prev,
                quota: {
                  ...prev.quota,
                  dataForSeoBalanceUsd: json.dataForSeo.balanceUsd,
                  dataForSeoMessage: json.dataForSeo.message,
                },
              }
            : prev
        );
        return;
      }
      setToast({ type: "ok", msg: successMsg });
      await loadAll();
    } catch (e) {
      setToast({ type: "err", msg: e instanceof Error ? e.message : "Hata oluştu." });
    } finally {
      setBusy(null);
    }
  }

  async function toggleVoiceRuleDictation() {
    if (recording && mediaRecRef.current) {
      mediaRecRef.current.stop();
      setRecording(false);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream);
      const chunks: BlobPart[] = [];
      rec.ondataavailable = (ev) => chunks.push(ev.data);
      rec.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunks, { type: "audio/webm" });
        const fd = new FormData();
        fd.append("audio", blob, "voice.webm");
        setBusy("voice");
        try {
          const res = await fetch("/api/admin/seo-command/voice", { method: "POST", body: fd });
          const json = await res.json();
          if (!res.ok || !json.ok) throw new Error(json.error || "Whisper çözümlenemedi.");
          setRuleContent((prev) => (prev ? `${prev} ${json.text}` : json.text));
          setToast({ type: "ok", msg: "Sesli Türkçe kural metne dönüştürüldü (whisper-tr)." });
        } catch (err) {
          setToast({ type: "err", msg: err instanceof Error ? err.message : "Ses hatası" });
        } finally {
          setBusy(null);
        }
      };
      mediaRecRef.current = rec;
      rec.start();
      setRecording(true);
    } catch {
      setToast({ type: "err", msg: "Mikrofon izni alınamadı." });
    }
  }

  if (loading || !data) {
    return (
      <div className="flex min-h-[420px] items-center justify-center gap-2 text-sm text-[#475467]">
        <Loader2 className="h-5 w-5 animate-spin text-blue-600" />
        <span>Azul Global Trade SEO &amp; GEO Komuta Merkezi yükleniyor...</span>
      </div>
    );
  }

  const { overview } = data;
  const geoMentioned = overview.geo.web.mentions;
  const geoRate = overview.geo.web.total
    ? "%" + Math.round((geoMentioned * 100) / overview.geo.web.total)
    : "—";
  const healthScore = data.latestAudit?.overallScore ?? 0;
  const leaksCount = data.latestAudit?.supplierLeaksFound ?? 0;

  return (
    <div className="space-y-6">
      {/* Üst Başlık & Hızlı Vardiya Tetikleyiciler */}
      <div className="flex flex-wrap items-start justify-between gap-4 rounded-2xl border border-[#EAECF0] bg-white p-5 shadow-sm">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-bold text-blue-700">
              <Radar className="h-3.5 w-3.5" />
              <span>TAM OTONOM B2B İHRACAT SEO &amp; GEO MOTORU</span>
            </span>
            <span
              className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                data.config.mode === "FULL_AUTO"
                  ? "bg-emerald-50 text-emerald-700"
                  : data.config.mode === "SEMI_AUTO"
                    ? "bg-amber-50 text-amber-700"
                    : "bg-rose-50 text-rose-700"
              }`}
            >
              Mod: {data.config.mode}
            </span>
            <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
              Gizli Fabrika Kalkanı: {data.confidentialShieldCount} Üretici Korumada ({leaksCount} Sızıntı)
            </span>
            <span className="rounded-full bg-[#F2F4F7] px-2.5 py-0.5 text-[11px] font-semibold text-[#344054]">
              LiteLLM:{" "}
              {data.watchdog?.litellmReachable
                ? `${data.watchdog.registeredModelsCount} Model Aktif`
                : "Beklemede"}
            </span>
            <span className="rounded-full bg-[#F2F4F7] px-2.5 py-0.5 text-[11px] font-semibold text-[#344054]">
              pgvector:{" "}
              {data.watchdog?.pgvector.connected
                ? `${data.watchdog.pgvector.memoriesCount} Hafıza / ${data.watchdog.pgvector.embeddingsCount} Vektör`
                : "Fallback"}
            </span>
          </div>
          <h1 className="text-2xl font-bold text-[#101828]">
            {data.profile.brand} SEO &amp; GEO Komuta Merkezi
          </h1>
          {data.profileIssue && (
            <p role="alert" className="text-xs font-semibold text-red-700">
              Ayarlar sekmesinden SEO site profilini kontrol edip kaydedin.
            </p>
          )}
          {data.gscMismatch && (
            <p role="alert" className="text-xs font-semibold text-red-700">
              Search Console mülkü site adresiyle uyuşmuyor. Ayarlar sekmesinden mülkü düzeltin.
            </p>
          )}
          <p className="text-xs text-[#667085]">
            %70 Tarım Makineleri Lokomotif Silo • %100 Silo İzolasyonu • 5 Dil (EN/AR/FR/ES/RU) • 21 Gün Gözlem &amp; Sayfa Koruması
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={busy !== null}
            onClick={() =>
              runAction(
                "run_deep_audit",
                { autoRepair: true, maxRepairs: 20 },
                "150+ kriterli B2B Teknik, Silo İzolasyonu ve Gizlilik Taraması tamamlandı."
              )
            }
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {busy === "run_deep_audit" ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Activity className="h-3.5 w-3.5" />
            )}
            <span>Tam Tarama &amp; Kaynakta Onar</span>
          </button>

          <button
            type="button"
            disabled={busy !== null}
            onClick={() =>
              runAction("run_daily_shift", {}, "Gece SEO vardiyası başarıyla çalıştırıldı.")
            }
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#D0D5DD] bg-white px-3 py-2 text-xs font-semibold text-[#344054] hover:bg-[#F9FAFB] disabled:opacity-50"
          >
            {busy === "run_daily_shift" ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Play className="h-3.5 w-3.5 text-blue-600" />
            )}
            <span>Günlük Vardiya</span>
          </button>

          <button
            type="button"
            disabled={busy !== null}
            onClick={() =>
              runAction(
                "publish_guide_now",
                { forceWildcard: false },
                "Yeni Silo-izole B2B Mühendislik Rehberi üretildi ve değerlendirildi."
              )
            }
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#D0D5DD] bg-white px-3 py-2 text-xs font-semibold text-[#344054] hover:bg-[#F9FAFB] disabled:opacity-50"
          >
            {busy === "publish_guide_now" ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Sparkles className="h-3.5 w-3.5 text-cyan-600" />
            )}
            <span>Şimdi Rehber Yayınla</span>
          </button>
        </div>
      </div>

      {toast && (
        <div
          className={`flex items-center justify-between rounded-xl border px-4 py-3 text-xs font-medium ${
            toast.type === "ok"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-rose-200 bg-rose-50 text-rose-800"
          }`}
        >
          <span>{toast.msg}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="font-bold opacity-70 hover:opacity-100"
          >
            ×
          </button>
        </div>
      )}

      <SeoObservation data={overview} />

      {/* 5 Ana KPI Kartı */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <div className="rounded-2xl border border-[#EAECF0] bg-white p-4">
          <p className="text-[11px] font-semibold text-[#667085]">Site Teknik Sağlık Skoru</p>
          <p
            className={`mt-1 text-3xl font-extrabold tabular-nums ${
              healthScore >= 85
                ? "text-emerald-600"
                : healthScore >= 65
                  ? "text-amber-600"
                  : "text-rose-600"
            }`}
          >
            {healthScore}
            <span className="text-sm font-medium text-[#98A2B3]">/100</span>
          </p>
          <p className="mt-1 text-[11px] text-[#667085]">
            {data.latestAudit
              ? `${data.latestAudit.autoFixedCount} kaynakta onarıldı`
              : "İlk taramayı başlatın"}
          </p>
        </div>

        <div className="rounded-2xl border border-[#EAECF0] bg-white p-4">
          <p className="text-[11px] font-semibold text-[#667085]">Takip Edilen B2B Kelime</p>
          <p className="mt-1 text-3xl font-extrabold text-[#101828] tabular-nums">
            {overview.active}
          </p>
          <p className="mt-1 text-[11px] text-[#667085]">{overview.keywords} toplam kayıt</p>
        </div>

        <div className="rounded-2xl border border-[#EAECF0] bg-white p-4">
          <p className="text-[11px] font-semibold text-[#667085]">Web Aramalı GEO</p>
          <p className="mt-1 text-3xl font-extrabold text-blue-600 tabular-nums">{geoRate}</p>
          <p className="mt-1 text-[11px] text-[#667085]">
            {geoMentioned}/{overview.geo.web.total} ölçüm · 28 gün
          </p>
        </div>

        <div className="rounded-2xl border border-[#EAECF0] bg-white p-4">
          <p className="text-[11px] font-semibold text-[#667085]">B2B Proforma RFQ &amp; AI</p>
          <p className="mt-1 text-3xl font-extrabold text-[#101828] tabular-nums">
            {overview.aiGross}
          </p>
          <p className="mt-1 text-[11px] text-emerald-700 font-semibold tabular-nums">
            {overview.aiCount} yapay zekâ yönlendirmeli talep
          </p>
        </div>

        <div className="rounded-2xl border border-[#EAECF0] bg-white p-4">
          <p className="text-[11px] font-semibold text-[#667085]">Otonom SEO İşlemleri</p>
          <p className="mt-1 text-3xl font-extrabold text-[#101828] tabular-nums">
            {overview.actions}
          </p>
          <p className="mt-1 text-[11px] text-[#667085]">
            {overview.observing} gözlemde • {overview.reviewLoss} inceleme
          </p>
        </div>
      </div>

      {/* 7 Sekme Menüsü */}
      <div className="flex flex-wrap gap-1.5 border-b border-[#EAECF0] pb-2">
        {[
          { id: "ACTIVITY" as TabId, label: "Canlı Günlük & Hatalar", icon: Activity },
          { id: "OVERVIEW" as TabId, label: "Derin Teknik Sağlık & Silolar", icon: ShieldCheck },
          { id: "KEYWORDS" as TabId, label: "Kelimeler & Ülke Koridorları", icon: TrendingUp },
          { id: "COUNCIL" as TabId, label: "AI Konsey ve İnceleme", icon: Brain },
          { id: "REPORTS" as TabId, label: "AI Rapor Üretici (PDF)", icon: FileText },
          { id: "GEO_PR" as TabId, label: "GEO, Link Fırsatı & PR Bekçisi", icon: Globe },
          { id: "GOVERNANCE" as TabId, label: "Modeller, pgvector & Ayarlar", icon: Database },
        ].map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                active
                  ? "bg-gradient-to-r from-blue-600 to-cyan-600 text-white shadow-sm"
                  : "bg-white text-[#475467] border border-[#EAECF0] hover:bg-[#F9FAFB]"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {data.quota?.dataForSeoBalanceUsd != null && data.quota.dataForSeoBalanceUsd <= 1 && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-800">
          DataForSEO bakiyesi ${data.quota.dataForSeoBalanceUsd.toFixed(4)}.{" "}
          {data.quota.dataForSeoBalanceUsd <= 0
            ? "Ücretli API işlemleri için bakiye yok (ücretsiz GSC + LiteLLM + pgvector modülleri çalışmaya devam eder)."
            : "Bakiye düşük."}
        </div>
      )}

      {/* ==================== TAB 0: CANLI GÜNLÜK & HATALAR ==================== */}
      {tab === "ACTIVITY" &&
        (() => {
          const TASK_LABEL: Record<string, string> = {
            seo_daily: "Gece Vardiyası (her gece 03:30)",
            seo_weekly: "Haftalık Büyüme & Konsey (Pzt/Per 05:00)",
            seo_monthly: "Aylık Büyük Kurul (Ayın 1'i 06:00)",
            seo_sentinel: "4 Saatlik Canlı Bekçi",
          };
          const statusStyle = (s: string) =>
            s === "OK"
              ? "bg-emerald-50 text-emerald-700 border-emerald-200"
              : s === "WARN"
                ? "bg-amber-50 text-amber-800 border-amber-200"
                : "bg-rose-50 text-rose-700 border-rose-200";
          const statusText = (s: string) =>
            s === "OK" ? "BAŞARILI" : s === "WARN" ? "UYARI / YEDEKLE" : "HATA";
          const fmt = (iso: string) =>
            new Date(iso).toLocaleString("tr-TR", {
              day: "2-digit",
              month: "2-digit",
              hour: "2-digit",
              minute: "2-digit",
            });
          const fmtDur = (ms: number) =>
            ms >= 60000
              ? `${Math.floor(ms / 60000)} dk ${Math.round((ms % 60000) / 1000)} sn`
              : `${Math.max(1, Math.round(ms / 1000))} sn`;

          const runs = data.runLogs?.runs || [];
          const sentinelRuns = data.runLogs?.sentinelRuns || [];
          const lastOf = (task: string) => runs.find((r) => r.task === task);

          const modelAgg = new Map<string, { ok: number; fail: number; lastError?: string }>();
          for (const r of [...runs.slice(0, 8), ...sentinelRuns.slice(0, 4)]) {
            for (const st of r.steps) {
              for (const m of st.aiModels || []) {
                const cur = modelAgg.get(m.model) || { ok: 0, fail: 0 };
                cur.ok += m.ok;
                cur.fail += m.fail;
                if (m.lastError) cur.lastError = m.lastError;
                modelAgg.set(m.model, cur);
              }
            }
          }
          const modelRows = [...modelAgg.entries()].sort(
            (a, b) => b[1].ok + b[1].fail - (a[1].ok + a[1].fail)
          );

          const problemActions = data.actions.filter(
            (a) =>
              a.status === "ROLLED_BACK" ||
              a.status === "REVIEW_LOSS" ||
              a.status === "IN_REVIEW"
          );
          const shownActions = (actFilter === "PROBLEM" ? problemActions : data.actions).slice(
            0,
            80
          );

          const renderRun = (r: SeoRunRecordUi, open: boolean) => (
            <details key={r.id} open={open} className="rounded-xl border border-[#EAECF0] bg-white">
              <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-2 px-4 py-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${statusStyle(r.status)}`}
                  >
                    {statusText(r.status)}
                  </span>
                  <span className="text-xs font-bold text-[#101828]">
                    {TASK_LABEL[r.task] || r.task}
                  </span>
                </div>
                <span className="text-[11px] text-[#667085] tabular-nums">
                  {fmt(r.startedAt)} • süre {fmtDur(r.durationMs)} • {r.steps.length} adım
                </span>
              </summary>
              <div className="divide-y divide-[#F2F4F7] border-t border-[#F2F4F7]">
                {r.steps.map((st, i) => (
                  <div key={`${r.id}-${i}`} className="px-4 py-2.5 text-xs space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span
                          className={`rounded border px-1.5 py-0.5 text-[10px] font-bold ${statusStyle(st.status)}`}
                        >
                          {statusText(st.status)}
                        </span>
                        <span className="font-semibold text-[#101828]">{st.label}</span>
                      </div>
                      <span className="text-[11px] text-[#98A2B3] tabular-nums">
                        {fmtDur(st.durationMs)}
                      </span>
                    </div>
                    {st.detail && (
                      <p className="text-[11px] text-[#475467] break-words">{st.detail}</p>
                    )}
                    {st.error && (
                      <p className="rounded bg-rose-50 px-2 py-1 text-[11px] font-semibold text-rose-700 break-words">
                        Not / Uyarı: {st.error}
                      </p>
                    )}
                    {st.aiModels && st.aiModels.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-0.5">
                        {st.aiModels.map((m) => (
                          <span
                            key={m.model}
                            title={m.lastError || ""}
                            className={`rounded border px-1.5 py-0.5 font-mono text-[10px] ${
                              m.fail > 0
                                ? "border-amber-200 bg-amber-50 text-amber-900"
                                : "border-[#EAECF0] bg-[#F9FAFB] text-[#344054]"
                            }`}
                          >
                            {m.model}: {m.ok} başarılı{m.fail > 0 ? ` / ${m.fail} hata` : ""}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </details>
          );

          return (
            <div className="space-y-6">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {(["seo_daily", "seo_weekly", "seo_monthly"] as const).map((task) => {
                  const r = lastOf(task);
                  return (
                    <div
                      key={task}
                      className="rounded-2xl border border-[#EAECF0] bg-white p-4 space-y-1.5"
                    >
                      <p className="text-[11px] font-bold uppercase text-[#667085]">
                        {TASK_LABEL[task]}
                      </p>
                      {r ? (
                        <>
                          <span
                            className={`inline-block rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${statusStyle(r.status)}`}
                          >
                            {statusText(r.status)}
                          </span>
                          <p className="text-xs text-[#475467]">
                            {fmt(r.startedAt)} • {fmtDur(r.durationMs)}
                          </p>
                        </>
                      ) : (
                        <p className="text-xs font-semibold text-amber-700">
                          Henüz kayıtlı çalışma yok (vardiyada dolacak)
                        </p>
                      )}
                    </div>
                  );
                })}
                <div className="rounded-2xl border border-[#EAECF0] bg-white p-4 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <p className="text-[11px] font-bold uppercase text-[#667085]">
                      {TASK_LABEL.seo_sentinel}
                    </p>
                    <button
                      type="button"
                      disabled={busy !== null}
                      onClick={() =>
                        runAction(
                          "run_sentinel_shift",
                          {},
                          "4 saatlik canlı bekçi kontrolü tamamlandı."
                        )
                      }
                      className="text-[11px] font-semibold text-blue-600 hover:underline"
                    >
                      Şimdi Çalıştır
                    </button>
                  </div>
                  {sentinelRuns[0] ? (
                    <>
                      <span
                        className={`inline-block rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${statusStyle(sentinelRuns[0].status)}`}
                      >
                        {statusText(sentinelRuns[0].status)}
                      </span>
                      <p className="text-xs text-[#475467]">
                        {fmt(sentinelRuns[0].startedAt)} • {fmtDur(sentinelRuns[0].durationMs)}
                      </p>
                    </>
                  ) : (
                    <p className="text-xs font-semibold text-amber-700">
                      Henüz kayıt yok (4 saatte bir çalışır)
                    </p>
                  )}
                </div>
              </div>

              {(data.blogsInReview?.length || 0) > 0 && (
                <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 space-y-2.5">
                  <p className="text-xs font-bold text-amber-900">
                    Kalite kapısında inceleme bekleyen B2B rehberler ({data.blogsInReview.length})
                  </p>
                  <ul className="space-y-2 text-xs text-amber-900">
                    {data.blogsInReview.map((b) => {
                      const guidePath = `/en/${b.siloSlug || "agricultural-machinery"}/guides/${b.slug}`;
                      return (
                        <li
                          key={b.id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white/80 px-3 py-2"
                        >
                          <div>
                            <p className="font-semibold text-[#101828]">{b.title}</p>
                            <p className="font-mono text-[11px] text-[#667085]">
                              {guidePath} • SEO Skoru: {b.seoScore}/100
                            </p>
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              disabled={busy !== null}
                              onClick={() =>
                                runAction(
                                  "approve_review_blog",
                                  { blogId: b.id },
                                  `"${b.title}" onaylanarak yayına alındı ve pgvector indeksine eklendi.`
                                )
                              }
                              className="cursor-pointer rounded-md bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-700"
                            >
                              Onayla &amp; Yayınla
                            </button>
                            <button
                              type="button"
                              disabled={busy !== null}
                              onClick={() =>
                                runAction(
                                  "delete_review_blog",
                                  { blogId: b.id },
                                  `"${b.title}" arşivlendi.`
                                )
                              }
                              className="cursor-pointer rounded-md border border-rose-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-50"
                            >
                              Arşivle
                            </button>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}

              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-sm font-bold text-[#101828]">
                    Vardiya Günlüğü — her adımın süresi, sonucu ve çalışan yapay zekâ modelleri
                  </h2>
                  <button
                    type="button"
                    disabled={busy !== null}
                    onClick={() => loadAll()}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#D0D5DD] bg-white px-3 py-1.5 text-xs font-semibold text-[#344054]"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    <span>Yenile</span>
                  </button>
                </div>
                {runs.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-[#D0D5DD] bg-white p-6 text-center text-xs text-[#667085]">
                    İlk adım adım vardiya kaydı gece 03:30 vardiyasında veya sağ üstteki &ldquo;Günlük Vardiya&rdquo; butonuyla oluşacak.
                  </p>
                ) : (
                  runs.slice(0, 12).map((r, idx) => renderRun(r, idx === 0))
                )}
              </div>

              {sentinelRuns.length > 0 && (
                <div className="space-y-2">
                  <h3 className="text-sm font-bold text-[#101828]">
                    Canlı Bekçi (4 saatte bir) — son kontroller
                  </h3>
                  {sentinelRuns.slice(0, 6).map((r) => renderRun(r, false))}
                </div>
              )}

              {modelRows.length > 0 && (
                <div className="rounded-2xl border border-[#EAECF0] bg-white p-5 space-y-3">
                  <h3 className="text-sm font-bold text-[#101828]">
                    Yapay Zekâ Model Karnesi (son vardiyalar)
                  </h3>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-[#EAECF0] bg-[#F9FAFB] text-[11px] font-bold text-[#475467]">
                        <tr>
                          <th className="px-3 py-2">Model</th>
                          <th className="px-3 py-2">Başarılı çağrı</th>
                          <th className="px-3 py-2">Başarısız çağrı</th>
                          <th className="px-3 py-2">Son hata</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F2F4F7]">
                        {modelRows.map(([model, st]) => (
                          <tr key={model}>
                            <td className="px-3 py-2 font-mono font-semibold text-[#101828]">
                              {model}
                            </td>
                            <td className="px-3 py-2 tabular-nums text-emerald-700">{st.ok}</td>
                            <td
                              className={`px-3 py-2 tabular-nums ${
                                st.fail > 0 ? "font-bold text-rose-600" : "text-[#98A2B3]"
                              }`}
                            >
                              {st.fail}
                            </td>
                            <td className="px-3 py-2 text-[11px] text-[#667085] break-words">
                              {st.lastError || "—"}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              <div className="rounded-2xl border border-[#EAECF0] bg-white p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-[#101828]">
                    İşlem Defteri — sitede yapılan her değişiklik ({data.actions.length} kayıt)
                  </h3>
                  <select
                    value={actFilter}
                    onChange={(e) => setActFilter(e.target.value as "ALL" | "PROBLEM")}
                    className="rounded-lg border border-[#D0D5DD] px-2.5 py-1.5 text-xs"
                  >
                    <option value="ALL">Tümü</option>
                    <option value="PROBLEM">
                      İnceleme bekleyen / sorunlular ({problemActions.length})
                    </option>
                  </select>
                </div>
                <div className="max-h-[520px] overflow-y-auto divide-y divide-[#F2F4F7] text-xs">
                  {shownActions.map((a) => (
                    <div key={a.id} className="py-2.5 space-y-0.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                              a.status === "ROLLED_BACK" || a.status === "REVIEW_LOSS"
                                ? "bg-rose-50 text-rose-700"
                                : "bg-blue-50 text-blue-700"
                            }`}
                          >
                            {a.actionType}
                          </span>
                          {a.siloSlug && (
                            <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                              {a.siloSlug}
                            </span>
                          )}
                          <span className="font-mono text-[11px] font-semibold text-[#344054]">
                            {a.targetUrl}
                          </span>
                        </div>
                        <span className="text-[11px] text-[#98A2B3] tabular-nums">
                          {fmt(a.createdAt)}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#667085]">
                        Model:{" "}
                        <span className="font-mono font-semibold">{a.providerModel || "—"}</span>
                        {a.criticScore != null ? ` • Eleştirmen puanı: ${a.criticScore}/10` : ""} •
                        Durum: {a.status}
                      </p>
                      {a.rationale && (
                        <p className="text-[11px] text-[#475467] break-words">{a.rationale}</p>
                      )}
                    </div>
                  ))}
                  {shownActions.length === 0 && (
                    <p className="py-6 text-center text-xs text-[#667085]">Bu filtrede kayıt yok.</p>
                  )}
                </div>
              </div>
            </div>
          );
        })()}

      {/* ==================== TAB 1: DERİN TEKNİK SAĞLIK & SİLOLAR ==================== */}
      {tab === "OVERVIEW" && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Çoklu Silo Ağırlık Komutası (%70 Tarım Makineleri Lokomotif) */}
          <div className="lg:col-span-12 rounded-2xl border border-blue-200 bg-gradient-to-r from-blue-50/70 via-white to-cyan-50/50 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="flex items-center gap-2 text-sm font-bold text-[#101828]">
                  <Sliders className="h-4 w-4 text-blue-600" />
                  <span>Çoklu Silo Bütçe &amp; İçerik Öncelik Dağılımı (%70 Tarım Makineleri Lokomotifi)</span>
                </h2>
                <p className="text-xs text-[#667085]">
                  Her silo kendi teknik rehberleri, ülke ihracat koridorları ve iç link ağında %100 izole çalışır (Gıda ile Tarım Makineleri asla birbirine çapraz link vermez).
                </p>
              </div>
              <button
                type="button"
                disabled={busy !== null}
                onClick={() =>
                  runAction(
                    "save_silo_weights",
                    { siloWeights: siloWeightsForm },
                    "Silo öncelik ağırlıkları kaydedildi."
                  )
                }
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
              >
                <Save className="h-3.5 w-3.5" />
                <span>Silo Ağırlıklarını Kaydet</span>
              </button>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {data.silos.map((s) => {
                const val = siloWeightsForm[s.slug] ?? s.priorityWeight;
                return (
                  <div key={s.slug} className="rounded-xl border border-[#EAECF0] bg-white p-3.5 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#101828]">{s.name}</span>
                      <span className="rounded-full bg-blue-50 px-2 py-0.5 text-xs font-extrabold text-blue-700 tabular-nums">
                        %{val}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={5}
                      max={85}
                      value={val}
                      onChange={(e) =>
                        setSiloWeightsForm((prev) => ({
                          ...prev,
                          [s.slug]: Number(e.target.value),
                        }))
                      }
                      className="w-full accent-blue-600"
                    />
                    <div className="flex items-center justify-between text-[11px] text-[#667085]">
                      <span>/en/{s.slug}</span>
                      {s.isPrimaryLocomotive && (
                        <span className="font-bold text-emerald-700">ANA LOKOMOTİF</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Etki Panosu */}
          <div className="lg:col-span-12 rounded-2xl border border-[#EAECF0] bg-white p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="max-w-3xl">
                <h2 className="text-sm font-bold text-[#101828]">
                  Etki Panosu: Yaptığımız Değişiklikler İşe Yarıyor mu?
                </h2>
                <p className="text-xs text-[#667085]">
                  Her aksiyondan önceki 14 gün ile sonraki günler Google Search Console&apos;da sayfa bazında karşılaştırılır; site geneli eğilimi düzeltme olarak uygulanır. Kendiliğinden yıkıcı geri alma yapmaz.
                </p>
              </div>
              <button
                type="button"
                disabled={busy !== null}
                onClick={() => runAction("refresh_impact", {}, "Etki raporu güncellendi.")}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white disabled:opacity-60"
              >
                {busy === "refresh_impact" ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <TrendingUp className="h-3.5 w-3.5" />
                )}
                <span>Şimdi Hesapla</span>
              </button>
            </div>
            {!data.impactReport ? (
              <p className="text-xs text-[#667085]">
                Henüz rapor yok. Gece vardiyası otomatik hesaplar ya da &ldquo;Şimdi Hesapla&rdquo;ya basın.
              </p>
            ) : !data.impactReport.ok ? (
              <p className="text-xs text-amber-800">Durum: {data.impactReport.error}</p>
            ) : (
              <div className="space-y-3">
                <div className="flex flex-wrap gap-2 text-[11px] font-semibold">
                  <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-emerald-700">
                    Artış: {data.impactReport.overall.UP}
                  </span>
                  <span className="rounded-full bg-slate-100 px-2.5 py-1 text-slate-700">
                    Nötr: {data.impactReport.overall.NEUTRAL}
                  </span>
                  <span className="rounded-full bg-rose-50 px-2.5 py-1 text-rose-700">
                    Düşüş: {data.impactReport.overall.DOWN}
                  </span>
                  <span className="rounded-full bg-amber-50 px-2.5 py-1 text-amber-700">
                    Ölçüm bekliyor: {data.impactReport.overall.WAITING}
                  </span>
                  <span className="rounded-full bg-slate-50 px-2.5 py-1 text-slate-500">
                    Yetersiz veri: {data.impactReport.overall.NODATA}
                  </span>
                  {data.impactReport.siteTrendRatio != null && (
                    <span className="rounded-full bg-blue-50 px-2.5 py-1 text-blue-700">
                      Site geneli gösterim eğilimi ×{data.impactReport.siteTrendRatio}
                    </span>
                  )}
                </div>
                <div className="max-h-72 overflow-y-auto divide-y divide-[#F2F4F7] text-xs">
                  {data.impactReport.rows
                    .filter((r) => r.verdict !== "WAITING")
                    .slice(0, 30)
                    .map((r) => (
                      <div
                        key={r.actionId}
                        className="py-2 flex flex-wrap items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-[#101828]">{r.url}</p>
                          <p className="text-[11px] text-[#667085]">
                            {r.actionType} · {r.ageDays} gün önce · günlük gösterim{" "}
                            {r.beforeImprPerDay} → {r.afterImprPerDay} · tıklama {r.beforeClicks} →{" "}
                            {r.afterClicks}
                          </p>
                        </div>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                            r.verdict === "UP"
                              ? "bg-emerald-50 text-emerald-700"
                              : r.verdict === "DOWN"
                                ? "bg-rose-50 text-rose-700"
                                : "bg-slate-100 text-slate-600"
                          }`}
                        >
                          {r.verdict === "UP"
                            ? "ARTIŞ"
                            : r.verdict === "DOWN"
                              ? "DÜŞÜŞ"
                              : r.verdict === "NODATA"
                                ? "VERİ YOK"
                                : "NÖTR"}
                        </span>
                      </div>
                    ))}
                </div>
              </div>
            )}
          </div>

          {/* Silo-İzole Konu Kümeleri */}
          <div className="lg:col-span-12 rounded-2xl border border-[#EAECF0] bg-white p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="max-w-3xl">
                <h2 className="text-sm font-bold text-[#101828]">
                  Silo-İzole Konu Kümeleri (Pillar Ana Mühendislik Rehberi + Destek Yazıları)
                </h2>
                <p className="text-xs text-[#667085]">
                  Her kümede önce kapsamlı bir Pillar (1.500+ kelime) rehber yazılır, ardından alt ithalat/teknik sorulara destek yazıları üretilip kendi silosu içinde çift yönlü bağlanır.
                </p>
              </div>
              <button
                type="button"
                disabled={busy !== null}
                onClick={() =>
                  runAction("refresh_cluster_links", {}, "Silo içi küme iç linkleri güncellendi.")
                }
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#D0D5DD] px-3 py-1.5 text-xs font-semibold text-[#344054] disabled:opacity-60"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>İç Linkleri Yenile</span>
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-[#EAECF0] text-left text-[11px] text-[#667085]">
                    <th className="py-2 pr-3 font-semibold">Konu Kümesi</th>
                    <th className="py-2 pr-3 font-semibold">Silo</th>
                    <th className="py-2 pr-3 font-semibold">Aylık Hacim</th>
                    <th className="py-2 pr-3 font-semibold">Pillar Rehber</th>
                    <th className="py-2 pr-3 font-semibold">Destek Yazısı</th>
                    <th className="py-2 font-semibold">Sıradaki Adım</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F2F4F7]">
                  {(data.clusterPlan || []).map((c) => (
                    <tr key={c.key}>
                      <td className="py-2 pr-3 font-semibold text-[#101828]">
                        {c.label}
                        {!c.isFocus && (
                          <span className="ml-1 text-[10px] font-normal text-[#98A2B3]">
                            (ikincil silo)
                          </span>
                        )}
                      </td>
                      <td className="py-2 pr-3 font-mono text-[11px] text-blue-700">{c.siloSlug}</td>
                      <td className="py-2 pr-3 tabular-nums">
                        {c.totalVolume.toLocaleString("tr-TR")}
                      </td>
                      <td className="py-2 pr-3">
                        {c.pillar ? (
                          <a
                            href={`/en/${c.siloSlug}/guides/${c.pillar.slug}`}
                            target="_blank"
                            rel="noreferrer"
                            className="text-blue-600 underline"
                          >
                            {c.pillar.title.slice(0, 48)} ({c.pillar.words} kelime)
                          </a>
                        ) : (
                          <span className="text-amber-700 font-semibold">Sırada</span>
                        )}
                      </td>
                      <td className="py-2 pr-3 tabular-nums">{c.supports.length}</td>
                      <td className="py-2 text-[#667085]">
                        {!c.pillar
                          ? `Pillar: "${c.headKeyword.slice(0, 42)}"`
                          : "Destek mühendislik yazısı"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Site Sağlığı (PageSpeed, JSON-LD, Sitemap) */}
          <div className="lg:col-span-12 rounded-2xl border border-[#EAECF0] bg-white p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="max-w-3xl">
                <h2 className="text-sm font-bold text-[#101828]">
                  Canlı Site Sağlığı: Mobil PageSpeed, JSON-LD Şemaları &amp; Sitemap
                </h2>
                <p className="text-xs text-[#667085]">
                  Canlı vitrinde mobil PageSpeed, B2B ürün/silo/rehber JSON-LD şemaları ve sitemap/robots kontrolü.
                </p>
              </div>
              <button
                type="button"
                disabled={busy !== null}
                onClick={() => runAction("run_site_health", {}, "Canlı site sağlığı denetimi tamamlandı.")}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white disabled:opacity-60"
              >
                {busy === "run_site_health" ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <ShieldCheck className="h-3.5 w-3.5" />
                )}
                <span>Şimdi Denetle</span>
              </button>
            </div>
            {!data.siteHealth ? (
              <p className="text-xs text-[#667085]">
                Henüz denetim yok. &ldquo;Şimdi Denetle&rdquo; butonuna tıklayın.
              </p>
            ) : (
              <div className="space-y-3 text-xs">
                <p className="text-[11px] text-[#667085]">
                  Son denetim: {new Date(data.siteHealth.generatedAt).toLocaleString("tr-TR")}
                </p>
                {data.siteHealth.issues.length === 0 ? (
                  <p className="rounded-lg bg-emerald-50 px-3 py-2 font-semibold text-emerald-700">
                    Kritik bulgu yok.
                  </p>
                ) : (
                  <ul className="list-disc space-y-1 rounded-lg bg-amber-50 px-6 py-2 text-amber-800">
                    {data.siteHealth.issues.map((i, idx) => (
                      <li key={idx}>{i}</li>
                    ))}
                  </ul>
                )}
                <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
                  {data.siteHealth.pageSpeed.map((p) => (
                    <div key={p.url} className="rounded-xl border border-[#EAECF0] p-3">
                      <p className="font-semibold text-[#101828]">{p.label}</p>
                      {p.ok ? (
                        <p className="text-[11px] text-[#475467]">
                          Performans <b>{p.performance}</b> · SEO <b>{p.seo}</b>
                          <br />
                          LCP {((p.lcpMs ?? 0) / 1000).toFixed(1)} sn · CLS {p.cls}
                        </p>
                      ) : (
                        <p className="text-[11px] text-amber-700">{p.error}</p>
                      )}
                    </div>
                  ))}
                </div>
                <p className="text-[11px] text-[#475467]">
                  Sitemap: {data.siteHealth.sitemap.urlCount} URL · örneklenen{" "}
                  {data.siteHealth.sitemap.sampled} · hatalı{" "}
                  {data.siteHealth.sitemap.badStatus.length} · robots.txt Sitemap satırı{" "}
                  {data.siteHealth.sitemap.robotsHasSitemap ? "var ✓" : "YOK"}
                </p>
              </div>
            )}
          </div>

          {/* İndeksleme Durumu (GSC URL Inspection) */}
          <div className="lg:col-span-6 rounded-2xl border border-[#EAECF0] bg-white p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="max-w-xl">
                <h2 className="text-sm font-bold text-[#101828]">İndeksleme Durumu (URL Inspection)</h2>
                <p className="text-xs text-[#667085]">
                  Google&apos;ın örnek silo, ürün, ülke koridoru ve rehber sayfalarını indeksleme durumu.
                </p>
              </div>
              <button
                type="button"
                disabled={busy !== null}
                onClick={() => runAction("run_index_monitor", {}, "İndeksleme izleyici tamamlandı.")}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white disabled:opacity-60"
              >
                {busy === "run_index_monitor" ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <ShieldCheck className="h-3.5 w-3.5" />
                )}
                <span>Şimdi Kontrol Et</span>
              </button>
            </div>
            {!data.indexMonitor ? (
              <p className="text-xs text-[#667085]">
                Henüz kontrol yok. &ldquo;Şimdi Kontrol Et&rdquo; (GSC servis hesabı gerekir).
              </p>
            ) : (
              <div className="space-y-3 text-xs">
                <div className="flex gap-3">
                  <span className="rounded-lg bg-emerald-50 px-3 py-1.5 font-semibold text-emerald-700">
                    İndeksli: {data.indexMonitor.indexedCount}
                  </span>
                  <span className="rounded-lg bg-amber-50 px-3 py-1.5 font-semibold text-amber-700">
                    İndekssiz: {data.indexMonitor.notIndexedCount}
                  </span>
                  {data.indexMonitor.errorCount > 0 && (
                    <span className="rounded-lg bg-rose-50 px-3 py-1.5 font-semibold text-rose-700">
                      Bilgi/Hata: {data.indexMonitor.errorCount}
                    </span>
                  )}
                </div>
                <div className="max-h-60 overflow-auto rounded-lg border border-[#EAECF0]">
                  <table className="w-full text-left text-[11px]">
                    <thead className="sticky top-0 bg-[#F9FAFB] text-[#667085]">
                      <tr>
                        <th className="px-2 py-1.5">Sayfa</th>
                        <th className="px-2 py-1.5">Durum</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.indexMonitor.results.map((r) => (
                        <tr key={r.url} className="border-t border-[#EAECF0]">
                          <td className="px-2 py-1.5">
                            <a
                              href={r.url}
                              target="_blank"
                              rel="noreferrer"
                              className="text-blue-600 hover:underline"
                            >
                              {r.label}
                            </a>
                          </td>
                          <td className="px-2 py-1.5">
                            {!r.ok ? (
                              <span className="text-amber-700">{r.error}</span>
                            ) : r.indexed ? (
                              <span className="text-emerald-700">İndeksli ({r.coverageState})</span>
                            ) : (
                              <span className="text-amber-700">
                                İndeksli değil ({r.coverageState || r.verdict})
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>

          {/* Search Console Canlı (28 Gün / 90 Gün) */}
          <div className="lg:col-span-6 rounded-2xl border border-[#EAECF0] bg-white p-5 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-sm font-bold text-[#101828]">Search Console · Sorgu ve Sayfa</h2>
                <p className="text-xs text-[#667085]">
                  {gscRange === 90
                    ? "90 günlük canlı API sorgusu"
                    : (overview.search?.pairDays ?? 0) + " / 28 gün yüklendi"}
                </p>
              </div>
              <div className="inline-flex rounded-lg border border-[#D0D5DD] bg-[#F9FAFB] p-0.5 text-[11px] font-semibold">
                <button
                  type="button"
                  onClick={() => switchGscRange(28)}
                  className={`rounded-md px-2.5 py-1 transition ${
                    gscRange === 28 ? "bg-blue-600 text-white" : "text-[#475467]"
                  }`}
                >
                  Son 28 Gün
                </button>
                <button
                  type="button"
                  onClick={() => switchGscRange(90)}
                  disabled={gsc90Loading}
                  className={`rounded-md px-2.5 py-1 transition ${
                    gscRange === 90 ? "bg-blue-600 text-white" : "text-[#475467]"
                  }`}
                >
                  {gsc90Loading ? "Yükleniyor..." : "Son 90 Gün"}
                </button>
              </div>
            </div>
            {(() => {
              const activeRows = gscRange === 90 ? gsc90Rows || [] : data.gscLive || [];
              if (activeRows.length === 0) {
                return (
                  <p className="text-xs text-[#667085]">
                    Son {gscRange} günde kayıt yok (Search Console servis hesabı bağlandığında otomatik dolar).
                  </p>
                );
              }
              return (
                <div className="max-h-60 overflow-auto rounded-lg border border-[#EAECF0]">
                  <table className="w-full text-left text-[11px]">
                    <thead className="sticky top-0 bg-[#F9FAFB] text-[#667085]">
                      <tr>
                        <th className="px-2 py-1.5">Sorgu</th>
                        <th className="px-2 py-1.5">Sayfa</th>
                        <th className="px-2 py-1.5 text-right">Gösterim</th>
                        <th className="px-2 py-1.5 text-right">Tık</th>
                        <th className="px-2 py-1.5 text-right">Sıra</th>
                      </tr>
                    </thead>
                    <tbody>
                      {activeRows.slice(0, 100).map((r, idx) => (
                        <tr key={`${r.query}-${idx}`} className="border-t border-[#EAECF0]">
                          <td className="px-2 py-1.5">{r.query}</td>
                          <td className="max-w-[200px] truncate px-2 py-1.5 text-[#667085]">
                            {r.pageUrl.replace(/^https?:\/\/[^/]+/i, "")}
                          </td>
                          <td className="px-2 py-1.5 text-right">{r.impressions}</td>
                          <td className="px-2 py-1.5 text-right">{r.clicks}</td>
                          <td className="px-2 py-1.5 text-right">{r.position ?? "-"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              );
            })()}
          </div>

          {/* 6 Boyutlu Teknik + B2B Gizlilik Karnesi */}
          <div className="lg:col-span-5 rounded-2xl border border-[#EAECF0] bg-white p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-[#101828]">
                6 Boyutlu B2B Teknik &amp; Gizlilik Karnesi
              </h2>
              <span className="text-xs font-semibold text-[#667085]">
                {data.latestAudit?.pagesScanned || 0} sayfa tarandı
              </span>
            </div>
            {data.latestAudit ? (
              <div className="space-y-3">
                {[
                  { label: "Meta Başlık, Açıklama & CTR", val: data.latestAudit.metaScore, max: 20 },
                  { label: "H1/H2 Hiyerarşi & Mühendislik Derinliği", val: data.latestAudit.contentScore, max: 20 },
                  { label: "Medya Alt & B2B GTİP/Konteyner Verisi", val: data.latestAudit.mediaScore, max: 15 },
                  { label: "JSON-LD Şema Bütünlüğü", val: data.latestAudit.schemaScore, max: 15 },
                  { label: "%100 Silo İzolasyonu & İç Linkler", val: data.latestAudit.crawlScore, max: 15 },
                  { label: "Tedarikçi Gizlilik & Sertifika Kalkanı", val: data.latestAudit.complianceScore, max: 15 },
                ].map((bar) => {
                  const pct = Math.round((bar.val / bar.max) * 100);
                  return (
                    <div key={bar.label} className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="font-medium text-[#344054]">{bar.label}</span>
                        <span className="font-bold tabular-nums text-[#101828]">
                          {bar.val}/{bar.max}
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-[#F2F4F7]">
                        <div
                          className={`h-full rounded-full ${
                            pct >= 80 ? "bg-emerald-500" : pct >= 55 ? "bg-amber-500" : "bg-rose-500"
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-xs text-[#667085]">
                Sağ üstten <strong>Tam Tarama &amp; Kaynakta Onar</strong> butonuna tıklayın.
              </p>
            )}
          </div>

          <div className="lg:col-span-7 rounded-2xl border border-[#EAECF0] bg-white p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-[#101828]">
                Son Taramada Tespit Edilen &amp; Kaynakta Onarılan Kusurlar
              </h2>
              <span className="text-xs text-[#667085]">
                Açık: {data.latestAudit?.openIssuesCount || 0} • Onarılan:{" "}
                {data.latestAudit?.autoFixedCount || 0}
              </span>
            </div>
            <div className="max-h-[420px] overflow-y-auto divide-y divide-[#F2F4F7]">
              {(data.latestAudit?.issues || []).map((iss) => (
                <div key={iss.id} className="py-3 flex items-start justify-between gap-3 text-xs">
                  <div className="space-y-0.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                          iss.status === "AUTO_FIXED"
                            ? "bg-emerald-50 text-emerald-700"
                            : iss.severity === "CRITICAL"
                              ? "bg-rose-50 text-rose-700"
                              : "bg-amber-50 text-amber-700"
                        }`}
                      >
                        {iss.status === "AUTO_FIXED" ? "ONARILDI (SSR)" : iss.severity}
                      </span>
                      <span className="font-mono text-[11px] font-semibold text-[#344054]">
                        {iss.targetUrl}
                      </span>
                      <span className="text-[10px] text-[#98A2B3]">{iss.issueCode}</span>
                    </div>
                    <p className="text-[#475467]">{iss.message}</p>
                    {iss.fixedValue && (
                      <p className="text-[11px] text-emerald-700">✓ Uygulanan: {iss.fixedValue}</p>
                    )}
                  </div>
                </div>
              ))}
              {(!data.latestAudit || data.latestAudit.issues.length === 0) && (
                <p className="py-8 text-center text-xs text-[#667085]">
                  Açık kusur bulunmuyor veya henüz tarama yapılmadı.
                </p>
              )}
            </div>
          </div>

          {/* Canlı 404 Kırık URL İzleyici & 301 Kalıcı Yönlendirme Yöneticisi */}
          <div className="lg:col-span-12 grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="rounded-2xl border border-[#EAECF0] bg-white p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-[#101828]">
                  Canlı 404 Kırık URL İzleyici ({data.notFoundLogs?.length || 0})
                </h2>
                <span className="text-[11px] text-[#667085]">
                  3+ kez 404 dönenler pgvector ile otomatik eşleştirilir
                </span>
              </div>
              <div className="max-h-60 overflow-y-auto divide-y divide-[#F2F4F7] text-xs">
                {(data.notFoundLogs || []).map((nf) => (
                  <div key={nf.id} className="py-2 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-mono font-semibold text-[#101828]">{nf.path}</p>
                      <p className="text-[11px] text-[#667085]">
                        {nf.hitCount} kez 404 • {new Date(nf.lastSeenAt).toLocaleDateString("tr-TR")}
                        {nf.suggestedTarget ? ` → Öneri: ${nf.suggestedTarget}` : ""}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setRedirFrom(nf.path);
                          if (nf.suggestedTarget) setRedirTo(nf.suggestedTarget);
                        }}
                        className="cursor-pointer rounded border border-blue-200 bg-blue-50 px-2 py-1 text-[11px] font-semibold text-blue-700"
                      >
                        301 Hazırla
                      </button>
                      <button
                        type="button"
                        disabled={busy !== null}
                        onClick={() =>
                          runAction("resolve_404", { id: nf.id }, "404 kaydı çözüldü olarak işaretlendi.")
                        }
                        className="cursor-pointer rounded border border-[#D0D5DD] px-2 py-1 text-[11px] text-[#475467]"
                      >
                        Yoksay
                      </button>
                    </div>
                  </div>
                ))}
                {(!data.notFoundLogs || data.notFoundLogs.length === 0) && (
                  <p className="py-6 text-center text-xs text-[#667085]">
                    Çözülmemiş kırık URL (404) kaydı yok.
                  </p>
                )}
              </div>
            </div>

            <div className="rounded-2xl border border-[#EAECF0] bg-white p-5 space-y-3">
              <h2 className="text-sm font-bold text-[#101828]">
                Aktif 301 Kalıcı URL Yönlendirmeleri ({data.urlRedirects?.length || 0})
              </h2>
              <div className="flex flex-wrap gap-2">
                <input
                  value={redirFrom}
                  onChange={(e) => setRedirFrom(e.target.value)}
                  placeholder="Eski yol (/old-path)"
                  className="flex-1 min-w-[140px] rounded-lg border border-[#D0D5DD] px-2.5 py-1.5 text-xs font-mono"
                />
                <input
                  value={redirTo}
                  onChange={(e) => setRedirTo(e.target.value)}
                  placeholder="Hedef yol (/en/agricultural-machinery)"
                  className="flex-1 min-w-[180px] rounded-lg border border-[#D0D5DD] px-2.5 py-1.5 text-xs font-mono"
                />
                <button
                  type="button"
                  disabled={busy !== null || !redirFrom.trim() || !redirTo.trim()}
                  onClick={async () => {
                    await runAction(
                      "add_url_redirect",
                      { fromPath: redirFrom, toPath: redirTo, statusCode: 301 },
                      `301 yönlendirme kaydedildi: ${redirFrom} → ${redirTo}`
                    );
                    setRedirFrom("");
                    setRedirTo("");
                  }}
                  className="cursor-pointer inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>301 Ekle</span>
                </button>
              </div>
              <div className="max-h-52 overflow-y-auto divide-y divide-[#F2F4F7] text-xs">
                {(data.urlRedirects || []).map((rd) => (
                  <div key={rd.id} className="py-2 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate font-mono text-[11px] text-[#101828]">
                        {rd.fromPath} → <span className="text-blue-700 font-semibold">{rd.toPath}</span>
                      </p>
                      <p className="text-[10px] text-[#667085]">
                        HTTP {rd.statusCode} • {rd.hitCount} yönlendirme
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={busy !== null}
                      onClick={() =>
                        runAction("delete_url_redirect", { id: rd.id }, "Yönlendirme kaldırıldı.")
                      }
                      className="cursor-pointer text-rose-600 hover:text-rose-800 p-1"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
                {(!data.urlRedirects || data.urlRedirects.length === 0) && (
                  <p className="py-6 text-center text-xs text-[#667085]">
                    Henüz tanımlı 301 yönlendirme bulunmuyor.
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== TAB 2: KELİMELER & ÜLKE KORİDORLARI ==================== */}
      {tab === "KEYWORDS" && (
        <div className="space-y-6">
          {(() => {
            const act = data.keywords.filter((k) => k.status === "ACTIVE");
            const noPage = act.filter((k) => !k.targetUrl);
            const noImpr = act.filter((k) => k.targetUrl && k.impressions28d === 0);
            const seen = act.filter((k) => k.impressions28d > 0);
            const top = seen.filter((k) => k.currentPosition != null && k.currentPosition < 8);
            const striking = seen.filter(
              (k) => k.currentPosition != null && k.currentPosition >= 8 && k.currentPosition <= 30
            );
            const rising = act.filter(
              (k) =>
                k.currentPosition != null &&
                k.previousPosition != null &&
                k.previousPosition - k.currentPosition >= 2
            );
            const falling = act.filter(
              (k) =>
                k.currentPosition != null &&
                k.previousPosition != null &&
                k.currentPosition - k.previousPosition >= 3
            );
            const untracked = act.filter((k) => k.currentPosition == null);
            const tile = (label: string, n: number, tone: string) => (
              <div className={`rounded-xl border px-3 py-2 ${tone}`}>
                <p className="text-lg font-bold">{n}</p>
                <p className="text-[11px] font-semibold">{label}</p>
              </div>
            );
            return (
              <div className="rounded-2xl border border-[#EAECF0] bg-white p-5 space-y-3">
                <h2 className="text-sm font-bold text-[#101828]">
                  B2B Kelime Sağlığı ({act.length} aktif kelime)
                </h2>
                <div className="grid grid-cols-2 gap-2 md:grid-cols-4 lg:grid-cols-8">
                  {tile("Hedef sayfası yok", noPage.length, "border-rose-200 bg-rose-50 text-rose-800")}
                  {tile("Sayfa var, gösterim yok", noImpr.length, "border-amber-200 bg-amber-50 text-amber-800")}
                  {tile("Gösterim alıyor", seen.length, "border-emerald-200 bg-emerald-50 text-emerald-800")}
                  {tile("İlk 8", top.length, "border-emerald-200 bg-emerald-50 text-emerald-800")}
                  {tile("8-30. sıra (sıçrama)", striking.length, "border-sky-200 bg-sky-50 text-sky-800")}
                  {tile("Yükselen", rising.length, "border-emerald-200 bg-emerald-50 text-emerald-800")}
                  {tile("Düşen", falling.length, "border-rose-200 bg-rose-50 text-rose-800")}
                  {tile("Sırası ölçülmemiş", untracked.length, "border-slate-200 bg-slate-50 text-slate-700")}
                </div>
              </div>
            );
          })()}

          {/* Takip Edilen Global B2B Rakipler */}
          <div className="rounded-2xl border border-[#EAECF0] bg-white p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-bold text-[#101828]">
                  Takip Edilen Global B2B İhracat Rakipleri · {data.profile.country} ({data.competitors.length})
                </h2>
                <p className="text-[11px] text-[#667085]">
                  Büyük pazaryerleri (Alibaba, Amazon vb.) otomatik elenir; yalnızca gerçek makine/emtia ihracatçıları izlenir.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  value={newCompDomain}
                  onChange={(e) => setNewCompDomain(e.target.value)}
                  placeholder="rakipdomain.com"
                  className="w-40 rounded-lg border border-[#D0D5DD] px-2.5 py-1.5 text-xs"
                />
                <input
                  value={newCompLabel}
                  onChange={(e) => setNewCompLabel(e.target.value)}
                  placeholder="Segment"
                  className="w-36 rounded-lg border border-[#D0D5DD] px-2.5 py-1.5 text-xs"
                />
                <button
                  type="button"
                  disabled={busy !== null || !newCompDomain.trim()}
                  onClick={async () => {
                    await runAction(
                      "add_competitor",
                      { domain: newCompDomain, label: newCompLabel },
                      `"${newCompDomain}" rakip listesine eklendi.`
                    );
                    setNewCompDomain("");
                  }}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Rakip Ekle</span>
                </button>
                <button
                  type="button"
                  disabled={busy !== null}
                  onClick={() =>
                    runAction(
                      "mine_competitors",
                      {},
                      "Rakiplerin ilk 20 B2B kelimeleri taranıp havuza aktarıldı."
                    )
                  }
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#D0D5DD] bg-[#F9FAFB] px-3 py-1.5 text-xs font-semibold text-[#344054]"
                >
                  {busy === "mine_competitors" ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <RefreshCw className="h-3.5 w-3.5" />
                  )}
                  <span>Rakiplerden Kelime Çek</span>
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#EAECF0] bg-[#F9FAFB] text-[11px] font-bold text-[#475467]">
                  <tr>
                    <th className="px-3 py-2">Rakip Domain</th>
                    <th className="px-3 py-2">Segment</th>
                    <th className="px-3 py-2">Tahmini Aylık Trafik (ETV)</th>
                    <th className="px-3 py-2">Organik Kelime</th>
                    <th className="px-3 py-2 text-right">İşlem</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F2F4F7]">
                  {data.competitors.map((c) => (
                    <tr key={c.domain} className="hover:bg-[#F9FAFB]">
                      <td className="px-3 py-2 font-mono font-semibold text-[#101828]">
                        <a
                          href={`https://${c.domain}`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 hover:text-blue-600"
                        >
                          <span>{c.domain}</span>
                          <ExternalLink className="h-3 w-3 text-[#98A2B3]" />
                        </a>
                      </td>
                      <td className="px-3 py-2 text-[#475467]">{c.label}</td>
                      <td className="px-3 py-2 font-bold text-emerald-700 tabular-nums">
                        {c.estMonthlyTraffic > 0
                          ? `~${c.estMonthlyTraffic.toLocaleString("tr-TR")} / ay`
                          : "—"}
                      </td>
                      <td className="px-3 py-2 tabular-nums text-[#344054]">
                        {c.organicKeywords > 0 ? c.organicKeywords.toLocaleString("tr-TR") : "—"}
                      </td>
                      <td className="px-3 py-2 text-right">
                        <button
                          type="button"
                          disabled={busy !== null}
                          onClick={() =>
                            runAction(
                              "remove_competitor",
                              { domain: c.domain },
                              `"${c.domain}" listeden çıkarıldı.`
                            )
                          }
                          className="cursor-pointer text-[11px] font-semibold text-rose-600 hover:underline"
                        >
                          Sil
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Yeni Kelime Ekle & Haftalık Madencilik */}
          <div className="flex flex-wrap items-end justify-between gap-3 rounded-2xl border border-[#EAECF0] bg-white p-4">
            <div className="flex flex-wrap items-end gap-2">
              <div>
                <label className="block text-[11px] font-semibold text-[#475467]">
                  Yeni B2B Hedef Kelime (İngilizce)
                </label>
                <input
                  value={newKw}
                  onChange={(e) => setNewKw(e.target.value)}
                  placeholder="vertical tmr feed mixer exporter turkey"
                  className="mt-1 w-64 rounded-lg border border-[#D0D5DD] px-3 py-1.5 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#475467]">Silo / Küme</label>
                <select
                  value={newKwCluster}
                  onChange={(e) => setNewKwCluster(e.target.value)}
                  className="mt-1 rounded-lg border border-[#D0D5DD] px-3 py-1.5 text-xs"
                >
                  {data.silos.map((s) => (
                    <option key={s.slug} value={s.slug}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#475467]">Kaynak Hattı</label>
                <select
                  value={newKwTrack}
                  onChange={(e) => setNewKwTrack(e.target.value)}
                  className="mt-1 rounded-lg border border-[#D0D5DD] px-3 py-1.5 text-xs"
                >
                  <option value="CATALOG_DRIVEN">Silo Katalog (CATALOG_DRIVEN)</option>
                  <option value="COUNTRY_IMPORT_INTENT">Ülke İthalat Niyeti (COUNTRY_IMPORT)</option>
                  <option value="COMPETITOR_GAP">Rakip Boşluğu (COMPETITOR_GAP)</option>
                  <option value="GSC_DISCOVERY">GSC Keşif</option>
                </select>
              </div>
              <button
                type="button"
                disabled={busy !== null || !newKw.trim()}
                onClick={async () => {
                  await runAction(
                    "add_keyword",
                    { keyword: newKw, clusterKey: newKwCluster, sourceTrack: newKwTrack },
                    `"${newKw}" hedef kelime havuzuna eklendi.`
                  );
                  setNewKw("");
                }}
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Ekle</span>
              </button>
            </div>

            <button
              type="button"
              disabled={busy !== null}
              onClick={() =>
                runAction(
                  "run_weekly_shift",
                  {},
                  "Haftalık çift hatlı B2B kelime madenciliği, GEO testi ve ülke koridoru üretimi tamamlandı."
                )
              }
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#D0D5DD] bg-[#F9FAFB] px-3 py-1.5 text-xs font-semibold text-[#344054] hover:bg-white"
            >
              {busy === "run_weekly_shift" ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <RefreshCw className="h-3.5 w-3.5" />
              )}
              <span>Çift Hatlı Kelime Madenciliği + Haftalık Vardiya</span>
            </button>
          </div>

          {/* Kelime Tablosu */}
          <div className="overflow-x-auto rounded-2xl border border-[#EAECF0] bg-white">
            {(() => {
              const toggleKwSort = (
                col:
                  | "monthlySearchVolume"
                  | "opportunityScore"
                  | "currentPosition"
                  | "traffic"
                  | "createdAt"
              ) => {
                if (kwSortBy === col) {
                  setKwSortDir((d) => (d === "desc" ? "asc" : "desc"));
                } else {
                  setKwSortBy(col);
                  setKwSortDir(col === "currentPosition" ? "asc" : "desc");
                }
              };
              const sortIcon = (col: typeof kwSortBy) =>
                kwSortBy === col ? (kwSortDir === "desc" ? " ↓" : " ↑") : " ↕";

              const sortedKeywords = [...data.keywords].sort((a, b) => {
                if (kwSortBy === "currentPosition") {
                  const pa = a.currentPosition == null ? null : Number(a.currentPosition);
                  const pb = b.currentPosition == null ? null : Number(b.currentPosition);
                  if (pa === null && pb === null) return 0;
                  if (pa === null) return 1;
                  if (pb === null) return -1;
                  return kwSortDir === "asc" ? pa - pb : pb - pa;
                }
                if (kwSortBy === "createdAt") {
                  const ta = a.createdAt ? new Date(a.createdAt).getTime() : 0;
                  const tb = b.createdAt ? new Date(b.createdAt).getTime() : 0;
                  return kwSortDir === "desc" ? tb - ta : ta - tb;
                }
                const va =
                  kwSortBy === "traffic"
                    ? a.clicks28d * 1000 + a.impressions28d
                    : Number(a[kwSortBy] ?? 0);
                const vb =
                  kwSortBy === "traffic"
                    ? b.clicks28d * 1000 + b.impressions28d
                    : Number(b[kwSortBy] ?? 0);
                return kwSortDir === "desc" ? vb - va : va - vb;
              });

              return (
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#EAECF0] bg-[#F9FAFB] text-[11px] font-bold text-[#475467]">
                    <tr>
                      <th className="px-4 py-3">Anahtar Kelime</th>
                      <th className="px-4 py-3">Silo / SERP Tipi</th>
                      <th className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => toggleKwSort("monthlySearchVolume")}
                          className="cursor-pointer hover:text-blue-600"
                        >
                          {data.profile.country} Hacim{sortIcon("monthlySearchVolume")}
                        </button>
                      </th>
                      <th className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => toggleKwSort("opportunityScore")}
                          className="cursor-pointer hover:text-blue-600"
                        >
                          Fırsat{sortIcon("opportunityScore")}
                        </button>
                      </th>
                      <th className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => toggleKwSort("currentPosition")}
                          className="cursor-pointer hover:text-blue-600"
                        >
                          GSC / Mobil Sıra{sortIcon("currentPosition")}
                        </button>
                      </th>
                      <th className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => toggleKwSort("traffic")}
                          className="cursor-pointer hover:text-blue-600"
                        >
                          28g Tık / Göst.{sortIcon("traffic")}
                        </button>
                      </th>
                      <th className="px-4 py-3">Hedef URL</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F2F4F7]">
                    {sortedKeywords.slice(0, 120).map((kw) => {
                      const delta =
                        kw.previousPosition != null && kw.currentPosition != null
                          ? Number((kw.previousPosition - kw.currentPosition).toFixed(1))
                          : null;
                      return (
                        <tr key={kw.id} className="hover:bg-[#F9FAFB]">
                          <td className="px-4 py-2.5 font-semibold text-[#101828]">{kw.keyword}</td>
                          <td className="px-4 py-2.5">
                            <span className="rounded bg-blue-50 px-1.5 py-0.5 text-[10px] font-bold text-blue-700">
                              {kw.clusterKey}
                            </span>
                            <span className="ml-1 text-[10px] text-[#667085]">
                              {kw.serpPreferredType}
                            </span>
                          </td>
                          <td className="px-4 py-2.5 tabular-nums">
                            {kw.monthlySearchVolume
                              ? kw.monthlySearchVolume.toLocaleString("tr-TR")
                              : "—"}
                          </td>
                          <td className="px-4 py-2.5 font-bold text-blue-700 tabular-nums">
                            {kw.opportunityScore}
                          </td>
                          <td className="px-4 py-2.5 tabular-nums">
                            {kw.currentPosition ? (
                              <span className="font-bold text-[#101828]">
                                {kw.currentPosition}
                                {delta !== null && delta !== 0 && (
                                  <span
                                    className={`ml-1 text-[11px] ${
                                      delta > 0 ? "text-emerald-600" : "text-rose-600"
                                    }`}
                                  >
                                    {delta > 0 ? `+${delta} ↑` : `${delta} ↓`}
                                  </span>
                                )}
                              </span>
                            ) : (
                              <span className="text-[#98A2B3]">Bekleniyor</span>
                            )}
                            {kw.standard && (
                              <p className="mt-0.5 text-[11px] text-[#475467]">
                                Mobil · {kw.standard.position ?? "50+"} ·{" "}
                                {kw.standard.day.slice(0, 10)}
                              </p>
                            )}
                          </td>
                          <td className="px-4 py-2.5 tabular-nums text-[#475467]">
                            {kw.clicks28d} / {kw.impressions28d}
                          </td>
                          <td className="px-4 py-2.5 font-mono text-[11px] text-[#475467]">
                            {kw.targetUrl || "—"}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              );
            })()}
          </div>

          {/* Programatik Ülke × Silo İhracat Koridorları */}
          <div className="rounded-2xl border border-[#EAECF0] bg-white p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="flex items-center gap-2 text-sm font-bold text-[#101828]">
                  <Layers className="h-4 w-4 text-blue-600" />
                  <span>
                    Otonom Programatik Ülke × Silo İhracat Koridorları (/en/[silo]/export-to/[country])
                  </span>
                </h3>
                <p className="text-xs text-[#667085]">
                  Her ülke koridoru liman transit sürelerini, gümrük uygunluk belgelerini (PVoC, SONCAP, SABER, EUR.1) ve 40ft HC konteyner yükleme tablolarını içerir.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={newHubSilo}
                  onChange={(e) => setNewHubSilo(e.target.value)}
                  className="rounded-lg border border-[#D0D5DD] px-2.5 py-1.5 text-xs"
                >
                  {data.silos.map((s) => (
                    <option key={s.slug} value={s.slug}>
                      {s.name}
                    </option>
                  ))}
                </select>
                <input
                  value={newHubCountry}
                  onChange={(e) => setNewHubCountry(e.target.value)}
                  placeholder="Ülke adı (ör. Nigeria, Morocco)"
                  className="w-48 rounded-lg border border-[#D0D5DD] px-2.5 py-1.5 text-xs"
                />
                <button
                  type="button"
                  disabled={busy !== null}
                  onClick={async () => {
                    await runAction(
                      "create_country_hub",
                      { siloSlug: newHubSilo, countryName: newHubCountry },
                      "Yeni Ülke × Silo ihracat koridoru üretildi."
                    );
                    setNewHubCountry("");
                  }}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white"
                >
                  {busy === "create_country_hub" ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Plus className="h-3.5 w-3.5" />
                  )}
                  <span>Ülke Koridoru Üret</span>
                </button>
              </div>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {data.countryHubs.map((h) => (
                <Link
                  key={h.id}
                  href={`/en/${h.siloSlug}/export-to/${h.countrySlug}`}
                  target="_blank"
                  className="rounded-xl border border-[#EAECF0] p-3.5 hover:border-blue-600 transition space-y-1"
                >
                  <p className="text-xs font-bold text-[#101828]">{h.title}</p>
                  <p className="text-[11px] text-[#667085]">
                    {h.countryName} • {h.transitTimeDays}
                  </p>
                  <p className="text-[11px] font-semibold text-blue-600 inline-flex items-center gap-1">
                    <span>/en/{h.siloSlug}/export-to/{h.countrySlug}</span>
                    <ExternalLink className="h-3 w-3" />
                  </p>
                </Link>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ==================== TAB 3: AI KONSEY VE İNCELEME ==================== */}
      {tab === "COUNCIL" && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#EAECF0] bg-white p-4">
            <div>
              <h2 className="text-sm font-bold text-[#101828]">
                Çoklu Yapay Zekâ İhracat Münazara &amp; Uzlaşı Konseyi (%20 R&amp;D Wildcard)
              </h2>
              <p className="text-xs text-[#667085]">
                Google/NVIDIA (Büyüme Tezi) → Groq/Cloudflare (Red-Team Şeytanın Avukatı) → Claude Opus 5 (Başhakem) çapraz sağlayıcı denetimi.
              </p>
            </div>
            <button
              type="button"
              disabled={busy !== null}
              onClick={() =>
                runAction(
                  "run_council_debate",
                  { sessionType: "WEEKLY_DEBATE" },
                  "3 sağlayıcılı Yapay Zekâ Konsey Münazarası tamamlandı."
                )
              }
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white"
            >
              {busy === "run_council_debate" ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Brain className="h-3.5 w-3.5" />
              )}
              <span>Konseyi Şimdi Topla</span>
            </button>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="lg:col-span-7 space-y-4">
              {data.councilSessions.map((cs) => (
                <div
                  key={cs.id}
                  className="rounded-2xl border border-[#EAECF0] bg-white p-5 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-[10px] font-bold text-blue-700">
                      {cs.sessionType}
                    </span>
                    <span className="text-[11px] text-[#667085]">
                      {new Date(cs.createdAt).toLocaleString("tr-TR")}
                    </span>
                  </div>
                  <h3 className="text-sm font-bold text-[#101828]">{cs.topic}</h3>
                  <div className="grid grid-cols-1 gap-2 text-[11px] sm:grid-cols-3">
                    <div className="rounded-lg bg-[#F9FAFB] p-2.5">
                      <p className="font-bold text-[#344054]">1. Tez ({cs.proposerModel})</p>
                      <p className="mt-1 text-[#475467] line-clamp-4">{cs.proposerThesis}</p>
                    </div>
                    <div className="rounded-lg bg-amber-50/70 p-2.5">
                      <p className="font-bold text-amber-900">2. Red-Team ({cs.criticModel})</p>
                      <p className="mt-1 text-amber-800 line-clamp-4">{cs.criticCounter}</p>
                    </div>
                    <div className="rounded-lg bg-emerald-50/80 p-2.5">
                      <p className="font-bold text-emerald-900">
                        3. Başhakem ({cs.judgeModel || "Hakem"})
                      </p>
                      <p className="mt-1 text-emerald-800">{cs.finalVerdict}</p>
                    </div>
                  </div>
                  {cs.memoryLearned && (
                    <p className="rounded-lg border border-blue-200 bg-blue-50/60 px-3 py-2 text-[11px] text-blue-900">
                      <strong>Konsey Uzlaşı Notu:</strong> {cs.memoryLearned}
                    </p>
                  )}
                </div>
              ))}
              {data.councilSessions.length === 0 && (
                <div className="rounded-2xl border border-dashed border-[#D0D5DD] bg-white p-8 text-center text-xs text-[#667085]">
                  Henüz Konsey tutanağı oluşmadı. &ldquo;Konseyi Şimdi Topla&rdquo; ile ilk çapraz firma münazarasını başlatabilirsiniz.
                </div>
              )}
            </div>

            <div className="lg:col-span-5 space-y-4">
              <div className="rounded-2xl border border-[#EAECF0] bg-white p-5 space-y-3">
                <h3 className="text-sm font-bold text-[#101828]">Öz-Öğrenen Strateji Ağırlıkları</h3>
                <div className="space-y-2">
                  {data.strategyWeights.map((w) => (
                    <div
                      key={w.id}
                      className="flex items-center justify-between rounded-lg bg-[#F9FAFB] px-3 py-2 text-xs"
                    >
                      <div>
                        <p className="font-semibold text-[#101828]">{w.label}</p>
                        <p className="text-[10px] text-[#667085]">
                          {w.winCount}W / {w.lossCount}L
                        </p>
                      </div>
                      <span className="font-mono text-xs font-bold text-blue-700">
                        {w.weight.toFixed(2)}×
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl border border-[#EAECF0] bg-white p-5 space-y-3">
                <h3 className="text-sm font-bold text-[#101828]">
                  Son işlemler ve yıkıcı olmayan inceleme talepleri
                </h3>
                <div className="max-h-96 overflow-y-auto divide-y divide-[#F2F4F7]">
                  {data.actions.map((act) => (
                    <div
                      key={act.id}
                      className="py-2.5 flex items-start justify-between gap-2 text-xs"
                    >
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-1.5">
                          <span className="font-bold text-[#101828]">{act.actionType}</span>
                          {act.isWildcardExperiment && (
                            <span className="rounded bg-cyan-50 px-1.5 py-0.5 text-[10px] font-bold text-cyan-700">
                              %20 WILDCARD
                            </span>
                          )}
                          <span className="rounded bg-[#F2F4F7] px-1.5 py-0.5 text-[10px] font-semibold">
                            {act.status}
                          </span>
                        </div>
                        <p className="font-mono text-[11px] text-[#475467]">{act.targetUrl}</p>
                        {act.rationale && (
                          <p className="text-[11px] text-[#667085]">{act.rationale}</p>
                        )}
                      </div>
                      {act.status !== "ROLLED_BACK" && (
                        <button
                          type="button"
                          disabled={busy !== null}
                          onClick={() =>
                            runAction(
                              "review_action",
                              { actionId: act.id },
                              "Geri alma incelemesi önerilere kaydedildi. Canlı sayfa değiştirilmedi."
                            )
                          }
                          className="shrink-0 cursor-pointer inline-flex items-center gap-1 rounded-md border border-rose-200 px-2 py-1 text-[10px] font-semibold text-rose-700 hover:bg-rose-50"
                        >
                          <RotateCcw className="h-3 w-3" />
                          <span>İncelemeye ekle</span>
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== TAB 4: AI RAPOR ÜRETİCİ ==================== */}
      {tab === "REPORTS" && (
        <div className="space-y-6">
          <div className="rounded-2xl border border-[#EAECF0] bg-white p-5 space-y-4">
            <h2 className="text-sm font-bold text-[#101828]">
              Claude Sonnet 5 ile Kurumsal B2B İhracat &amp; SEO Raporu Oluştur
            </h2>
            <p className="text-xs text-[#667085]">
              Format B (Kurumsal Sunum PDF) raporlarında iç altyapı araçları ve gizli partner fabrika adları deterministik olarak maskelenir.
            </p>
            <div className="flex flex-wrap items-end gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-[#475467]">
                  Rapor Formatı
                </label>
                <select
                  value={reportFormat}
                  onChange={(e) =>
                    setReportFormat(e.target.value as "CLIENT_PDF" | "INTERNAL_TECH")
                  }
                  className="mt-1 rounded-lg border border-[#D0D5DD] px-3 py-2 text-xs font-semibold"
                >
                  <option value="CLIENT_PDF">
                    Format B — Kurumsal Yönetim / Müşteri Sunum Raporu (Sırsız PDF)
                  </option>
                  <option value="INTERNAL_TECH">
                    Format A — Detaylı Teknik, Silo &amp; İhracat Koridor Raporu (İç Kullanım)
                  </option>
                </select>
              </div>
              <div>
                <label
                  htmlFor="report-window"
                  className="block text-[11px] font-semibold text-[#475467]"
                >
                  Rapor Dönemi
                </label>
                <select
                  id="report-window"
                  value={periodChoice}
                  onChange={(e) => setPeriodChoice(e.target.value)}
                  className="mt-1 rounded-lg border border-[#D0D5DD] px-3 py-2 text-xs font-semibold"
                >
                  <option value="thisWeek">Bu hafta</option>
                  <option value="lastWeek">Geçen hafta</option>
                  <option value="thisMonth">Bu ay</option>
                  <option value="lastMonth">Geçen ay</option>
                  <option value="month">Tamamlanmış ay seç</option>
                  <option value="custom">Özel tarih aralığı</option>
                  {[7, 14, 30, 90, 365].map((n) => (
                    <option value={n} key={n}>
                      Son {n} gün
                    </option>
                  ))}
                </select>
              </div>
              {periodChoice === "month" && (
                <label className="grid gap-1 text-xs">
                  Takvim ayı
                  <input
                    className="rounded-lg border p-2"
                    type="month"
                    value={reportMonth}
                    max={reportPeriod({ period: "lastMonth" }).start.slice(0, 7)}
                    onChange={(e) => setReportMonth(e.target.value)}
                  />
                </label>
              )}
              {periodChoice === "custom" && (
                <>
                  <label className="grid gap-1 text-xs">
                    Başlangıç
                    <input
                      className="rounded-lg border p-2"
                      type="date"
                      value={reportStart}
                      max={reportEnd || turkeyDay(new Date())}
                      onChange={(e) => setReportStart(e.target.value)}
                    />
                  </label>
                  <label className="grid gap-1 text-xs">
                    Bitiş (dahil)
                    <input
                      className="rounded-lg border p-2"
                      type="date"
                      value={reportEnd}
                      min={reportStart}
                      max={turkeyDay(new Date())}
                      onChange={(e) => setReportEnd(e.target.value)}
                    />
                  </label>
                </>
              )}
              <button
                type="button"
                disabled={busy !== null || !periodPreview}
                onClick={() =>
                  runAction(
                    "generate_report",
                    { formatType: reportFormat, ...reportInput },
                    "AI Raporu oluşturuldu! Aşağıdan açıp PDF olarak indirebilirsiniz."
                  )
                }
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
              >
                {busy === "generate_report" ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <FileText className="h-3.5 w-3.5" />
                )}
                <span>
                  {busy === "generate_report" ? "Veriler analiz ediliyor…" : "AI Rapor Üret"}
                </span>
              </button>
            </div>
            <p aria-live="polite" className="text-xs font-semibold text-blue-700">
              {periodPreview || "Geçerli bir başlangıç ve bitiş tarihi seçin."}
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {data.reports.map((rep) => (
              <div
                key={rep.id}
                className="rounded-2xl border border-[#EAECF0] bg-white p-5 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                      rep.formatType === "CLIENT_PDF"
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-slate-100 text-slate-700"
                    }`}
                  >
                    {rep.formatType === "CLIENT_PDF" ? "KURUMSAL SUNUM PDF" : "TEKNİK İÇ RAPOR"}
                  </span>
                  <span className="text-[11px] text-[#667085]">{rep.periodLabel}</span>
                </div>
                <h3 className="text-sm font-bold text-[#101828]">{rep.title}</h3>
                <p className="text-xs text-[#475467] line-clamp-3">{rep.executiveSummary}</p>
                <div className="pt-1 flex items-center justify-between">
                  <span className="text-[11px] text-[#98A2B3]">
                    {new Date(rep.createdAt).toLocaleString("tr-TR", {
                      timeZone: "Europe/Istanbul",
                    })}
                  </span>
                  <Link
                    href={`/admin/seo-command/rapor/${rep.id}`}
                    target="_blank"
                    className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
                  >
                    <span>Raporu Aç / PDF Yazdır</span>
                    <ExternalLink className="h-3 w-3" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ==================== TAB 5: GEO, LİNK FIRSATI & PR BEKÇİSİ ==================== */}
      {tab === "GEO_PR" && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* GEO Radarı */}
            <div className="rounded-2xl border border-[#EAECF0] bg-white p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-[#101828]">Çoklu Yapay Zekâ B2B GEO Radarı</h2>
                <button
                  type="button"
                  disabled={busy !== null}
                  onClick={() =>
                    runAction("run_geo_probes", {}, "Çoklu sağlayıcı GEO görünürlük testi tamamlandı.")
                  }
                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white"
                >
                  {busy === "run_geo_probes" ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Radar className="h-3.5 w-3.5" />
                  )}
                  <span>Şimdi Test Et</span>
                </button>
              </div>
              <div className="max-h-80 overflow-y-auto divide-y divide-[#F2F4F7]">
                {data.geoProbes.map((g) => (
                  <div key={g.id} className="py-2.5 text-xs space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[10px] text-[#667085]">
                        {g.providerModel} • {g.siloSlug}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          g.azulMentioned
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-amber-50 text-amber-700"
                        }`}
                      >
                        {g.azulMentioned ? `${data.profile.brand} ANILDI ✓` : "HENÜZ ANILMADI"}
                      </span>
                    </div>
                    <p className="font-medium text-[#101828]">{g.promptText}</p>
                    {g.gapActionNeeded && (
                      <p className="text-[11px] text-blue-700">→ {g.gapActionNeeded}</p>
                    )}
                  </div>
                ))}
                {data.geoProbes.length === 0 && (
                  <p className="py-4 text-xs text-[#667085]">
                    İlk GEO görünürlük ölçümünü başlatmak için &ldquo;Şimdi Test Et&rdquo; butonuna tıklayın.
                  </p>
                )}
              </div>
            </div>

            {/* Penguin Korumalı Dış B2B PR Taslakları */}
            <div className="rounded-2xl border border-[#EAECF0] bg-white p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-[#101828]">
                  Dış Sektörel Yayın / PR Yazıları (Penguin Korumalı)
                </h2>
                <div className="flex items-center gap-2">
                  <select
                    value={prPlatform}
                    onChange={(e) => setPrPlatform(e.target.value as typeof prPlatform)}
                    className="rounded-lg border border-[#D0D5DD] px-2.5 py-1 text-xs"
                  >
                    <option value="TRADE_PORTAL">Global Trade / Agri Portal (EN)</option>
                    <option value="MEDIUM">Medium (DR95 EN)</option>
                    <option value="LINKEDIN_PULSE">LinkedIn Pulse B2B (EN)</option>
                    <option value="SUBSTACK">Substack (EN)</option>
                    <option value="WHITEPRESS">WhitePress Global</option>
                    <option value="COLLABORATOR">Collaborator.pro</option>
                    <option value="R10">R10 / İhracat Blog (TR)</option>
                  </select>
                  <button
                    type="button"
                    disabled={busy !== null}
                    onClick={() =>
                      runAction(
                        "generate_pr_draft",
                        { platform: prPlatform },
                        `${prPlatform} B2B tanıtım yazısı üretildi.`
                      )
                    }
                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white"
                  >
                    {busy === "generate_pr_draft" ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Sparkles className="h-3.5 w-3.5" />
                    )}
                    <span>Üret</span>
                  </button>
                </div>
              </div>
              <div className="max-h-80 overflow-y-auto divide-y divide-[#F2F4F7]">
                {data.prDrafts.map((pr) => (
                  <div key={pr.id} className="py-3 text-xs space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded bg-blue-50 px-2 py-0.5 text-[10px] font-bold text-blue-700">
                        {pr.platform} • {pr.anchorCategory}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard.writeText(`<h1>${pr.title}</h1>\n${pr.contentHtml}`);
                          setToast({
                            type: "ok",
                            msg: "Tanıtım yazısı HTML olarak panoya kopyalandı.",
                          });
                        }}
                        className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-semibold text-blue-600 hover:underline"
                      >
                        <Copy className="h-3 w-3" />
                        <span>HTML Kopyala</span>
                      </button>
                    </div>
                    <p className="font-bold text-[#101828]">{pr.title}</p>
                    <p className="text-[11px] text-[#667085]">
                      Çapa: <strong>{pr.anchorText}</strong> → {pr.targetUrl}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Link Fırsatı Bulucu */}
          <div className="rounded-2xl border border-[#EAECF0] bg-white p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="max-w-3xl">
                <h2 className="text-sm font-bold text-[#101828]">
                  B2B Link Fırsatı Bulucu (Rakip Backlink &amp; Sektörel Dergi/Dizin Keşfi)
                </h2>
                <p className="text-xs text-[#667085]">
                  Sektörel tarım/endüstri yayınlarını ve rakiplere link veren dizinleri bulur, iletişim e-postasını keşfeder ve İngilizce kurumsal tanıtım e-postası <b>taslağı</b> hazırlar (otomatik spam göndermez).
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={oppFilter}
                  onChange={(e) => setOppFilter(e.target.value as "ACTIVE" | "ALL")}
                  className="rounded-lg border border-[#D0D5DD] px-2 py-1.5 text-xs"
                >
                  <option value="ACTIVE">Açık fırsatlar</option>
                  <option value="ALL">Tümü</option>
                </select>
                <button
                  type="button"
                  disabled={busy !== null}
                  onClick={() => runAction("scan_link_opps", {}, "B2B link fırsat taraması tamamlandı.")}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white disabled:opacity-60"
                >
                  {busy === "scan_link_opps" ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Radar className="h-3.5 w-3.5" />
                  )}
                  <span>Şimdi Tara</span>
                </button>
              </div>
            </div>

            {data.linkOpps?.lastRun && (
              <div className="rounded-lg border border-blue-200 bg-blue-50/60 px-3 py-2 text-[11px] text-blue-900">
                Son tarama: {new Date(data.linkOpps.lastRun.at).toLocaleString("tr-TR")} —{" "}
                {data.linkOpps.lastRun.newFound} yeni fırsat, {data.linkOpps.lastRun.drafted} e-posta taslağı.
                {data.linkOpps.lastRun.error ? ` (${data.linkOpps.lastRun.error})` : ""}
              </div>
            )}

            {(() => {
              const items = (data.linkOpps?.items || []).filter((o) =>
                oppFilter === "ALL"
                  ? true
                  : !["LINK_WON", "REJECTED", "IGNORED"].includes(o.status)
              );
              if (items.length === 0) {
                return (
                  <p className="text-xs text-[#667085]">
                    Henüz kayıtlı fırsat yok. &ldquo;Şimdi Tara&rdquo; ile sektörel yayın ve dizin keşfini başlatın.
                  </p>
                );
              }
              return (
                <div className="divide-y divide-[#F2F4F7] text-xs">
                  {items.slice(0, 60).map((o) => {
                    const open = oppOpen === o.domain;
                    return (
                      <div key={o.domain} className="py-3 space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="min-w-0">
                            <p className="font-semibold text-[#101828]">
                              {o.domain}{" "}
                              <span className="ml-1 rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-bold text-blue-700">
                                Skor {o.score}
                              </span>{" "}
                              <span className="text-[10px] font-normal text-[#667085]">
                                {o.kind === "DIRECTORY" ? "B2B Dizin" : "Sektörel Yayın/Blog"}
                              </span>
                            </p>
                            <p className="truncate text-[11px] text-[#667085]">
                              {o.sampleTitles[0] || o.sampleUrls[0]}
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <select
                              value={o.status}
                              disabled={busy !== null}
                              onChange={(e) => {
                                const status = e.target.value;
                                let wonUrl: string | undefined;
                                if (status === "LINK_WON") {
                                  const u = window.prompt(
                                    "Linkin yayınlandığı sayfa URL'si (Backlink Bekçisi'ne eklenir):",
                                    o.wonUrl || ""
                                  );
                                  if (u && /^https?:\/\//i.test(u.trim())) wonUrl = u.trim();
                                }
                                runAction(
                                  "update_link_opp",
                                  { domain: o.domain, status, wonUrl },
                                  "Fırsat durumu güncellendi."
                                );
                              }}
                              className="rounded-lg border border-[#D0D5DD] px-2 py-1 text-[11px]"
                            >
                              {Object.entries(LINK_OPP_STATUS_LABELS).map(([k, v]) => (
                                <option key={k} value={k}>
                                  {v}
                                </option>
                              ))}
                            </select>
                            <button
                              type="button"
                              onClick={() => setOppOpen(open ? null : o.domain)}
                              className="cursor-pointer rounded-lg border border-[#D0D5DD] px-2.5 py-1 text-[11px] font-semibold text-[#344054]"
                            >
                              {open ? "Kapat" : "Detay & Taslak"}
                            </button>
                          </div>
                        </div>

                        {open && (
                          <div className="space-y-2 rounded-xl bg-[#F9FAFB] p-3">
                            <p className="text-[11px] text-[#475467]">
                              <b>İletişim:</b>{" "}
                              {o.contactEmails.length > 0
                                ? o.contactEmails.join(", ")
                                : "E-posta bulunamadı — sitenin iletişim sayfasına göz atın."}
                            </p>
                            {o.pitch ? (
                              <div className="space-y-1.5">
                                <p className="text-[11px] font-semibold text-[#101828]">
                                  Konu: {o.pitch.subject}
                                </p>
                                <pre className="whitespace-pre-wrap rounded-lg border border-[#EAECF0] bg-white p-2.5 font-sans text-[11px] leading-relaxed text-[#344054]">
                                  {o.pitch.body}
                                </pre>
                                <div className="flex flex-wrap gap-2">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      navigator.clipboard?.writeText(
                                        `Subject: ${o.pitch!.subject}\n\n${o.pitch!.body}`
                                      );
                                      setToast({ type: "ok", msg: "Taslak kopyalandı." });
                                    }}
                                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#D0D5DD] px-2.5 py-1 text-[11px] font-semibold text-[#344054]"
                                  >
                                    <Copy className="h-3 w-3" />
                                    <span>Kopyala</span>
                                  </button>
                                  {o.contactEmails[0] && (
                                    <a
                                      href={`mailto:${o.contactEmails[0]}?subject=${encodeURIComponent(o.pitch.subject)}&body=${encodeURIComponent(o.pitch.body)}`}
                                      className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-2.5 py-1 text-[11px] font-semibold text-white"
                                    >
                                      <span>E-posta uygulamasında aç</span>
                                    </a>
                                  )}
                                </div>
                              </div>
                            ) : null}
                            <button
                              type="button"
                              disabled={busy !== null}
                              onClick={() =>
                                runAction(
                                  "draft_link_opp_pitch",
                                  { domain: o.domain },
                                  "İletişim taranıp İngilizce B2B e-posta taslağı hazırlandı."
                                )
                              }
                              className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#D0D5DD] px-2.5 py-1 text-[11px] font-semibold text-[#344054]"
                            >
                              <Sparkles className="h-3 w-3" />
                              <span>{o.pitch ? "Taslağı Yenile" : "Taslak Hazırla"}</span>
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              );
            })()}
          </div>

          {/* Backlink Bekçisi */}
          <div className="rounded-2xl border border-[#EAECF0] bg-white p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-bold text-[#101828]">
                  Backlink Bekçisi (Silinme &amp; Nofollow Denetimi)
                </h2>
                <p className="text-xs text-[#667085]">
                  Dış yayınlarda çıkan makalelerinizi ekleyin; sistem her hafta linkin aktif ve dofollow kaldığını doğrular.
                </p>
              </div>
              <button
                type="button"
                disabled={busy !== null}
                onClick={() =>
                  runAction("check_backlinks", {}, "Tüm dış backlinklerin canlılık kontrolü tamamlandı.")
                }
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#D0D5DD] px-3 py-1.5 text-xs font-semibold text-[#344054]"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Tümünü Şimdi Kontrol Et</span>
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              <input
                value={blSourceUrl}
                onChange={(e) => setBlSourceUrl(e.target.value)}
                placeholder="Yayınlanan dış yazı URL (https://...)"
                className="flex-1 min-w-[240px] rounded-lg border border-[#D0D5DD] px-3 py-1.5 text-xs"
              />
              <input
                value={blTargetUrl}
                onChange={(e) => setBlTargetUrl(e.target.value)}
                placeholder="Hedef sayfa adresi"
                className="w-64 rounded-lg border border-[#D0D5DD] px-3 py-1.5 text-xs"
              />
              <input
                value={blPlatform}
                onChange={(e) => setBlPlatform(e.target.value)}
                placeholder="Platform"
                className="w-36 rounded-lg border border-[#D0D5DD] px-3 py-1.5 text-xs"
              />
              <button
                type="button"
                disabled={busy !== null || !blSourceUrl.startsWith("http")}
                onClick={async () => {
                  await runAction(
                    "add_backlink_monitor",
                    { sourceUrl: blSourceUrl, targetUrl: blTargetUrl, platform: blPlatform },
                    "Dış link Backlink Bekçisine eklendi ve kontrol edildi."
                  );
                  setBlSourceUrl("");
                }}
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Takibe Al</span>
              </button>
            </div>
            <div className="divide-y divide-[#F2F4F7] text-xs">
              {data.backlinks.map((bl) => (
                <div
                  key={bl.id}
                  className="py-2.5 flex flex-wrap items-center justify-between gap-2"
                >
                  <div>
                    <p className="font-semibold text-[#101828]">{bl.sourceUrl}</p>
                    <p className="text-[11px] text-[#667085]">
                      {bl.platform} → {bl.targetUrl} (HTTP {bl.httpStatus || "-"})
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                      bl.status === "ALIVE"
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-rose-50 text-rose-700"
                    }`}
                  >
                    {bl.status === "ALIVE" ? "AKTİF & DOFOLLOW ✓" : bl.status}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ==================== TAB 6: YÖNETİŞİM, PGVECTOR, MODELLER & AYARLAR ==================== */}
      {tab === "GOVERNANCE" && cfgForm && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Sol: Model Watchdog + Kota + Sesli Kural Editörü */}
          <div className="lg:col-span-7 space-y-6">
            <div className="rounded-2xl border border-[#EAECF0] bg-white p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-[#101828]">
                  LiteLLM 5 Sağlayıcı &amp; pgvector 768-dim (`azul_seo`) Sağlık Ekranı
                </h2>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={busy !== null}
                    onClick={() =>
                      runAction("ping_watchdog", {}, "5 uzman rol canlı ping testi tamamlandı.")
                    }
                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#D0D5DD] px-3 py-1.5 text-xs font-semibold text-[#344054]"
                  >
                    {busy === "ping_watchdog" ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Activity className="h-3.5 w-3.5" />
                    )}
                    <span>Canlı Ping Testi</span>
                  </button>
                  <button
                    type="button"
                    disabled={busy !== null}
                    onClick={() =>
                      runAction(
                        "reindex_pgvector",
                        {},
                        "768-boyutlu pgvector Silo içerik indeksleri güncellendi."
                      )
                    }
                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white"
                  >
                    {busy === "reindex_pgvector" ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Database className="h-3.5 w-3.5" />
                    )}
                    <span>Tek Tık pgvector Re-Index</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 sm:grid-cols-5 text-xs">
                {Object.entries(data.watchdog?.providerBreakdown || {}).map(([prov, count]) => (
                  <div
                    key={prov}
                    className="rounded-xl border border-[#EAECF0] bg-[#F9FAFB] p-3"
                  >
                    <p className="uppercase text-[10px] font-bold text-[#667085]">{prov}</p>
                    <p className="text-lg font-extrabold text-[#101828]">{count} model</p>
                  </div>
                ))}
              </div>

              {data.quota && (
                <div className="rounded-xl border border-[#EAECF0] bg-[#FCFCFD] p-4 space-y-3 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-bold text-[#101828]">
                      Canlı Kota, Harcama &amp; Devre Kesici Durumu
                    </p>
                    {data.quota.litellm?.keyAlias && (
                      <span className="rounded bg-blue-50 px-2 py-0.5 font-mono text-[10px] font-semibold text-blue-700">
                        {data.quota.litellm.keyAlias}
                      </span>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    <div className="rounded-lg border border-[#EAECF0] bg-white p-2.5">
                      <p className="text-[10px] font-semibold text-[#667085]">LiteLLM Harcama</p>
                      <p className="text-sm font-extrabold text-[#101828] tabular-nums">
                        ${(data.quota.litellm?.spendUsd ?? 0).toFixed(3)}
                      </p>
                    </div>
                    <div className="rounded-lg border border-[#EAECF0] bg-white p-2.5">
                      <p className="text-[10px] font-semibold text-[#667085]">
                        LiteLLM Bütçe / Kalan
                      </p>
                      <p className="text-sm font-extrabold text-emerald-700 tabular-nums">
                        {data.quota.litellm?.maxBudgetUsd != null
                          ? `$${(data.quota.litellm.remainingBudgetUsd ?? 0).toFixed(2)} / $${data.quota.litellm.maxBudgetUsd}`
                          : "Limitsiz"}
                      </p>
                    </div>
                    <div className="rounded-lg border border-[#EAECF0] bg-white p-2.5">
                      <p className="text-[10px] font-semibold text-[#667085]">RPM / TPM Limiti</p>
                      <p className="text-sm font-extrabold text-[#344054] tabular-nums">
                        {data.quota.litellm?.rpmLimit || "∞"} /{" "}
                        {data.quota.litellm?.tpmLimit || "∞"}
                      </p>
                    </div>
                    <div className="rounded-lg border border-[#EAECF0] bg-white p-2.5">
                      <p className="text-[10px] font-semibold text-[#667085]">DataForSEO Bakiye</p>
                      <p className="text-sm font-extrabold text-blue-700 tabular-nums">
                        {data.quota.dataForSeoBalanceUsd != null
                          ? `$${data.quota.dataForSeoBalanceUsd.toFixed(4)}`
                          : data.quota.dataForSeoMessage}
                      </p>
                    </div>
                  </div>
                </div>
              )}

              <div className="divide-y divide-[#F2F4F7] text-xs">
                {(data.watchdog?.roleChecks || []).map((rc) => (
                  <div key={rc.role} className="py-2 flex items-center justify-between">
                    <div>
                      <p className="font-semibold text-[#101828]">{rc.label}</p>
                      <p className="font-mono text-[10px] text-[#667085]">{rc.modelUsed}</p>
                    </div>
                    <span
                      className={`inline-flex items-center gap-1 font-bold ${
                        rc.ok ? "text-emerald-600" : "text-amber-600"
                      }`}
                    >
                      {rc.ok ? (
                        <CheckCircle2 className="h-3.5 w-3.5" />
                      ) : (
                        <AlertTriangle className="h-3.5 w-3.5" />
                      )}
                      <span>{rc.ok ? `${rc.latencyMs || "<100"} ms` : "Yedek/Hazır"}</span>
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* 3 Seviyeli B2B Anayasa & Sesli Kural Editörü (whisper-tr) */}
            <div className="rounded-2xl border border-[#EAECF0] bg-white p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="flex items-center gap-1.5 text-sm font-bold text-[#101828]">
                  <ShieldCheck className="h-4 w-4 text-blue-600" />
                  <span>3 Seviyeli B2B İhracat Anayasası &amp; Kural Editörü</span>
                </h2>
                <button
                  type="button"
                  onClick={toggleVoiceRuleDictation}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${
                    recording
                      ? "bg-rose-600 text-white animate-pulse"
                      : "border border-[#D0D5DD] bg-[#F9FAFB] text-[#344054]"
                  }`}
                >
                  {recording ? (
                    <MicOff className="h-3.5 w-3.5" />
                  ) : (
                    <Mic className="h-3.5 w-3.5 text-blue-600" />
                  )}
                  <span>
                    {recording ? "Kaydı Durdur" : "Sesli Kural Söyle (whisper-tr)"}
                  </span>
                </button>
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                <input
                  value={ruleTitle}
                  onChange={(e) => setRuleTitle(e.target.value)}
                  placeholder="Kural başlığı"
                  className="sm:col-span-2 rounded-lg border border-[#D0D5DD] px-3 py-1.5 text-xs"
                />
                <select
                  value={ruleType}
                  onChange={(e) => setRuleType(e.target.value as typeof ruleType)}
                  className="rounded-lg border border-[#D0D5DD] px-3 py-1.5 text-xs font-semibold"
                >
                  <option value="DO">DO (Zorunlu Yap)</option>
                  <option value="DONT">DONT (Kesin Yasak)</option>
                  <option value="THRESHOLD">THRESHOLD (Eşik)</option>
                  <option value="EXCLUSION">EXCLUSION (Hariç Tut)</option>
                </select>
                <textarea
                  value={ruleContent}
                  onChange={(e) => setRuleContent(e.target.value)}
                  rows={2}
                  placeholder="Tüm yapay zekâ modellerine otomatik enjekte edilecek B2B ihracat kuralı..."
                  className="sm:col-span-3 rounded-lg border border-[#D0D5DD] px-3 py-2 text-xs"
                />
                <button
                  type="button"
                  disabled={busy !== null || !ruleTitle.trim() || !ruleContent.trim()}
                  onClick={async () => {
                    await runAction(
                      "add_rule",
                      {
                        title: ruleTitle,
                        content: ruleContent,
                        ruleType,
                        scope: "GLOBAL",
                        scopeKey: "all",
                      },
                      "Yeni kural tüm modellere enjekte edilmek üzere kaydedildi."
                    );
                    setRuleTitle("");
                    setRuleContent("");
                  }}
                  className="inline-flex cursor-pointer items-center justify-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Kural Ekle</span>
                </button>
              </div>

              <div className="max-h-72 overflow-y-auto divide-y divide-[#F2F4F7] text-xs">
                {data.rules.map((r) => (
                  <div key={r.id} className="py-2.5 flex items-start justify-between gap-2">
                    <div>
                      <span className="rounded bg-[#F2F4F7] px-1.5 py-0.5 text-[10px] font-bold text-[#344054]">
                        {r.ruleType}
                      </span>
                      <span className="ml-1.5 font-bold text-[#101828]">{r.title}</span>
                      <p className="mt-0.5 text-[11px] text-[#475467]">{r.content}</p>
                    </div>
                    {r.source !== "CONSTITUTION" && (
                      <button
                        type="button"
                        onClick={() => runAction("delete_rule", { id: r.id }, "Kural silindi.")}
                        className="text-rose-500 hover:text-rose-700 p-1"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* pgvector Öğrenilmiş Stratejik Hafıza Kasası (azul_seo_memories) */}
            <div className="rounded-2xl border border-[#EAECF0] bg-white p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="flex items-center gap-1.5 text-sm font-bold text-[#101828]">
                  <Brain className="h-4 w-4 text-blue-600" />
                  <span>
                    pgvector Öğrenilmiş Stratejik Hafıza Kasası ({data.memories?.length || 0})
                  </span>
                </h2>
                <span className="font-mono text-[10px] text-[#667085]">azul_seo.azul_seo_memories</span>
              </div>
              <p className="text-xs text-[#667085]">
                AI Konsey münazaralarından, 21 günlük GSC etki ölçümlerinden ve haftalık SEO saha araştırmalarından öğrenilen kalıcı vektör hafızalar tüm içerik üretimlerine enjekte edilir.
              </p>
              <div className="max-h-60 overflow-y-auto divide-y divide-[#F2F4F7] text-xs">
                {(data.memories || []).map((m) => (
                  <div key={m.id} className="py-2.5 space-y-0.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded bg-blue-50 px-1.5 py-0.5 text-[10px] font-bold text-blue-700">
                        {m.category} • {m.siloSlug}
                      </span>
                      <span className="text-[10px] text-[#98A2B3]">
                        {new Date(m.createdAt).toLocaleDateString("tr-TR")}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#344054]">{m.summary}</p>
                  </div>
                ))}
                {(!data.memories || data.memories.length === 0) && (
                  <p className="py-4 text-center text-xs text-[#667085]">
                    İlk Konsey münazarası ve saha araştırması çalıştığında öğrenilmiş hafızalar burada listelenir.
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Sağ: Takip Kuyruğu, Site Profili & API Bağlantıları */}
          <div className="lg:col-span-5 rounded-2xl border border-[#EAECF0] bg-white p-5 space-y-4">
            {overview.queue && (
              <TrackingForm
                cfg={overview.queue.cfg}
                busy={busy !== null}
                save={(tracking) =>
                  void runAction(
                    "save_tracking",
                    { tracking },
                    "DataForSEO Standard takip ve bütçe ayarları kaydedildi."
                  )
                }
              />
            )}

            <form
              key={JSON.stringify(data.profile)}
              className="space-y-3 border-b border-[#EAECF0] pb-5 text-xs text-[#344054]"
              onSubmit={(event) => {
                event.preventDefault();
                const values = new FormData(event.currentTarget);
                const list = (key: string) =>
                  String(values.get(key) || "")
                    .split("\n")
                    .map((v) => v.trim())
                    .filter(Boolean);
                void runAction(
                  "save_profile",
                  {
                    profile: {
                      ...Object.fromEntries(values),
                      locationCode: Number(values.get("locationCode")),
                      seeds: list("seeds"),
                      advantages: list("advantages"),
                      excludedTerms: list("excludedTerms"),
                    },
                  },
                  "B2B SEO site profili kaydedildi."
                );
              }}
            >
              <h2 className="text-sm font-bold text-[#101828]">SEO Site Profili</h2>
              <p className="break-all text-[#667085]">{data.siteUrl}</p>
              {(
                [
                  ["brand", "Marka"],
                  ["sector", "Sektör"],
                  ["audience", "Hedef B2B İthalatçı Kitlesi"],
                  ["tone", "Marka & Mühendislik Dili"],
                ] as const
              ).map(([key, label]) => (
                <label key={key} className="block font-semibold">
                  {label}
                  <input
                    name={key}
                    required={key === "brand"}
                    maxLength={key === "brand" ? 80 : 320}
                    defaultValue={data.profile[key]}
                    placeholder={
                      key === "sector" || key === "audience" ? data.discovered[key] : ""
                    }
                    className="mt-1 w-full rounded-lg border border-[#D0D5DD] px-3 py-2 font-normal"
                  />
                </label>
              ))}
              {(
                [
                  ["advantages", "Doğrulanmış B2B İhracat Avantajları"],
                  ["seeds", "Başlangıç B2B Sorguları"],
                  ["excludedTerms", "Hariç Tutulacak İfadeler"],
                ] as const
              ).map(([key, label]) => (
                <label key={key} className="block font-semibold">
                  {label} <span className="font-normal">(her satıra bir ifade)</span>
                  <textarea
                    rows={3}
                    name={key}
                    defaultValue={data.profile[key].join("\n")}
                    className="mt-1 w-full rounded-lg border border-[#D0D5DD] px-3 py-2 font-normal"
                  />
                </label>
              ))}
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    ["country", "Ülke (US/GB/KE...)"],
                    ["language", "Dil (en)"],
                    ["locationCode", "DataForSEO Kodu"],
                  ] as const
                ).map(([key, label]) => (
                  <label key={key} className="font-semibold">
                    {label}
                    <input
                      name={key}
                      required
                      type={key === "locationCode" ? "number" : "text"}
                      min={1}
                      defaultValue={data.profile[key]}
                      className="mt-1 w-full rounded-lg border border-[#D0D5DD] px-2 py-2 font-normal"
                    />
                  </label>
                ))}
              </div>
              <button
                type="submit"
                disabled={busy !== null}
                className="w-full rounded-lg bg-blue-600 py-2.5 font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
              >
                Site profilini kaydet
              </button>
            </form>

            <h2 className="text-sm font-bold text-[#101828]">
              Otopilot Limitleri &amp; API Bağlantıları
            </h2>
            <div className="space-y-3 text-xs">
              <div>
                <label className="font-semibold text-[#344054]">Çalışma Modu</label>
                <select
                  value={cfgForm.mode}
                  onChange={(e) =>
                    setCfgForm({
                      ...cfgForm,
                      mode: e.target.value as DashboardPayload["config"]["mode"],
                    })
                  }
                  className="mt-1 w-full rounded-lg border border-[#D0D5DD] px-3 py-2 font-semibold"
                >
                  <option value="FULL_AUTO">FULL_AUTO (Tam Otonom Yayın &amp; Onarım)</option>
                  <option value="SEMI_AUTO">SEMI_AUTO (Yalnızca İzleme &amp; Taslak)</option>
                  <option value="PAUSED">PAUSED (Duraklatıldı)</option>
                </select>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="text-[11px] font-semibold text-[#475467]">Günlük Rehber</label>
                  <input
                    type="number"
                    min={0}
                    max={5}
                    value={cfgForm.maxBlogsPerDay}
                    onChange={(e) =>
                      setCfgForm({ ...cfgForm, maxBlogsPerDay: Number(e.target.value) })
                    }
                    className="mt-1 w-full rounded-lg border border-[#D0D5DD] px-2.5 py-1.5"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-[#475467]">
                    Günlük Meta Fix
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={20}
                    value={cfgForm.maxMetaFixesPerDay}
                    onChange={(e) =>
                      setCfgForm({ ...cfgForm, maxMetaFixesPerDay: Number(e.target.value) })
                    }
                    className="mt-1 w-full rounded-lg border border-[#D0D5DD] px-2.5 py-1.5"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-[#475467]">
                    Günlük SSR Onarım
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={50}
                    value={cfgForm.maxAuditRepairsPerDay}
                    onChange={(e) =>
                      setCfgForm({ ...cfgForm, maxAuditRepairsPerDay: Number(e.target.value) })
                    }
                    className="mt-1 w-full rounded-lg border border-[#D0D5DD] px-2.5 py-1.5"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 font-semibold text-[#344054]">
                <input
                  type="checkbox"
                  checked={cfgForm.autoLocalize5Languages}
                  onChange={(e) =>
                    setCfgForm({ ...cfgForm, autoLocalize5Languages: e.target.checked })
                  }
                />
                <span>Yeni B2B rehberleri 5 dile (EN, AR, FR, ES, RU) otomatik lokalize et</span>
              </label>

              <div className="space-y-2 rounded-lg border border-[#EAECF0] bg-slate-50 p-3">
                <button
                  type="button"
                  className="rounded-lg bg-slate-800 px-3 py-2 font-semibold text-white disabled:opacity-50"
                  disabled={!!busy}
                  onClick={() => {
                    setChecks(null);
                    runAction("test_connections", {}, "");
                  }}
                >
                  {busy === "test_connections" ? "Kontrol ediliyor…" : "Kayıtlı bağlantıları test et"}
                </button>
                <p>
                  Google Search Console erişimi ve DataForSEO hesap bakiyesi okunur. Ücretli görev başlatılmaz.
                </p>
                <div role="status" aria-live="polite">
                  {checks && (
                    <>
                      <p className={checks.google.ok ? "text-emerald-800" : "text-rose-800"}>
                        <strong>Search Console</strong> · {checks.google.message}
                      </p>
                      <p
                        className={
                          checks.dataForSeo.ok && (checks.dataForSeo.balanceUsd ?? 0) > 0
                            ? "text-emerald-800"
                            : "text-amber-800"
                        }
                      >
                        <strong>DataForSEO</strong> · {checks.dataForSeo.message}
                        {checks.dataForSeo.balanceUsd != null &&
                          ` ($${checks.dataForSeo.balanceUsd.toFixed(4)})`}
                      </p>
                    </>
                  )}
                </div>
              </div>

              <div>
                <label className="font-semibold text-[#344054]">
                  Google Search Console Site URL
                </label>
                <input
                  value={cfgForm.gscSiteUrl}
                  onChange={(e) => setCfgForm({ ...cfgForm, gscSiteUrl: e.target.value })}
                  placeholder="sc-domain:azulglobaltrade.com"
                  className="mt-1 w-full rounded-lg border border-[#D0D5DD] px-3 py-1.5"
                />
              </div>
              <div>
                <label className="font-semibold text-[#344054]">GSC Service Account JSON</label>
                <textarea
                  rows={2}
                  value={cfgForm.gscServiceAccountJson}
                  onChange={(e) =>
                    setCfgForm({ ...cfgForm, gscServiceAccountJson: e.target.value })
                  }
                  placeholder='{"client_email":"...","private_key":"..."}'
                  className="mt-1 w-full rounded-lg border border-[#D0D5DD] px-3 py-1.5 font-mono text-[11px]"
                />
              </div>
              <div>
                <label className="font-semibold text-[#344054]">
                  DataForSEO Login &amp; Password
                </label>
                <div className="mt-1 grid grid-cols-2 gap-2">
                  <input
                    value={cfgForm.dataForSeoLogin}
                    onChange={(e) => setCfgForm({ ...cfgForm, dataForSeoLogin: e.target.value })}
                    placeholder="login@mail.com"
                    className="rounded-lg border border-[#D0D5DD] px-2.5 py-1.5"
                  />
                  <input
                    type="password"
                    value={cfgForm.dataForSeoPassword}
                    onChange={(e) =>
                      setCfgForm({ ...cfgForm, dataForSeoPassword: e.target.value })
                    }
                    placeholder="Password"
                    className="rounded-lg border border-[#D0D5DD] px-2.5 py-1.5"
                  />
                </div>
              </div>
              <div>
                <label className="font-semibold text-[#344054]">
                  SerpBear URL &amp; API Key (Opsiyonel)
                </label>
                <div className="mt-1 grid grid-cols-2 gap-2">
                  <input
                    value={cfgForm.serpbearUrl}
                    onChange={(e) => setCfgForm({ ...cfgForm, serpbearUrl: e.target.value })}
                    placeholder="http://serpbear:3000"
                    className="rounded-lg border border-[#D0D5DD] px-2.5 py-1.5"
                  />
                  <input
                    type="password"
                    value={cfgForm.serpbearApiKey}
                    onChange={(e) => setCfgForm({ ...cfgForm, serpbearApiKey: e.target.value })}
                    placeholder="API Key"
                    className="rounded-lg border border-[#D0D5DD] px-2.5 py-1.5"
                  />
                </div>
              </div>
              <div>
                <label className="font-semibold text-[#344054]">
                  Aylık Otomatik Rapor E-Posta Adresi
                </label>
                <input
                  value={cfgForm.monthlyReportEmail}
                  onChange={(e) =>
                    setCfgForm({ ...cfgForm, monthlyReportEmail: e.target.value })
                  }
                  placeholder="export@azulglobaltrade.com"
                  className="mt-1 w-full rounded-lg border border-[#D0D5DD] px-3 py-1.5"
                />
              </div>

              <button
                type="button"
                disabled={busy !== null}
                onClick={() =>
                  runAction(
                    "save_config",
                    { config: cfgForm },
                    "SEO Otopilot ve API bağlantı ayarları kaydedildi."
                  )
                }
                className="w-full cursor-pointer inline-flex items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-blue-700"
              >
                <Save className="h-4 w-4" />
                <span>Tüm SEO &amp; Otopilot Ayarlarını Kaydet</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
