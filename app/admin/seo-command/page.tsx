"use client";

import React, { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/components/ui/use-toast";
import {
  Bot,
  ShieldCheck,
  Zap,
  Globe2,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  Sliders,
  Sparkles,
  Scale,
} from "lucide-react";

interface CommandDashboardData {
  config: {
    mode: "FULL_AUTO" | "SEMI_AUTO" | "PAUSED";
    maxGuidesPerDay: number;
    maxMetaFixesPerDay: number;
    maxCountryHubsPerWeek: number;
    autoLocalize5Languages: boolean;
    siloWeights: Record<string, number>;
    litellmBaseUrl: string;
    litellmApiKey: string;
    gscSiteUrl: string;
    gscServiceAccountJson: string;
    dataForSeoLogin: string;
    dataForSeoPassword: string;
    indexNowKey: string;
  };
  health: {
    databaseConnected: boolean;
    litellmConfigured: boolean;
    litellmBaseUrl: string;
    pgvectorMode: string;
    pgvectorOk: boolean;
  };
  silos: Array<{ slug: string; name: string; priorityWeight: number; isPrimaryLocomotive: boolean }>;
  audit: {
    overallScore: number;
    pagesScanned: number;
    supplierLeaksFound: number;
    siloIsolationViolations: number;
    missingB2bSpecsCount: number;
    issues: Array<{
      siloSlug: string;
      targetUrl: string;
      dimension: string;
      severity: "CRITICAL" | "WARNING";
      message: string;
    }>;
  };
  confidentialShieldCount: number;
  productsSummary: Array<{
    id: string;
    name: string;
    slug: string;
    silo_slug: string;
    hs_code?: string | null;
    container_capacity?: string | null;
    hide_manufacturer: boolean;
    internal_manufacturer_name?: string;
    public_brand_name: string;
    seo_score?: number;
  }>;
  countryHubs: Array<{
    id: string;
    silo_slug: string;
    country_name: string;
    country_slug: string;
    transit_time_days: string;
    title: string;
  }>;
  rules: Array<{
    id: string;
    ruleType: string;
    title: string;
    content: string;
    source: string;
  }>;
  recentCouncilSessions: Array<{
    id: string;
    sessionType: string;
    siloSlug?: string;
    topic: string;
    proposerModel: string;
    criticModel: string;
    finalVerdict: string;
    createdAt: string;
  }>;
  recentActions: Array<{
    id: string;
    actionType: string;
    siloSlug?: string;
    targetUrl: string;
    status: string;
    criticScore?: number;
    evaluateAfter: string;
  }>;
}

export default function AdminSeoCommandCenterPage() {
  const { toast } = useToast();
  const [data, setData] = useState<CommandDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyAction, setBusyAction] = useState<string | null>(null);

  const [customSilo, setCustomSilo] = useState("agricultural-machinery");
  const [customTopic, setCustomTopic] = useState("");
  const [councilOutput, setCouncilOutput] = useState<string | null>(null);

  const loadDashboard = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/seo-command");
      if (res.ok) {
        const json = await res.json();
        setData(json);
      }
    } catch {
      toast({ title: "Error", description: "Failed to load SEO Command state.", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  const runAction = async (action: string, payload: Record<string, unknown> = {}) => {
    setBusyAction(action);
    try {
      const res = await fetch("/api/admin/seo-command", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, ...payload }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Command failed");
      }

      if (action === "run_council_debate") {
        setCouncilOutput(
          `[${json.proposerModel} vs ${json.criticModel} -> Judge: ${json.judgeModel}]\n\n${json.verdictSummary}`
        );
      }

      toast({
        title: "Command Executed",
        description:
          json.title
            ? `Guide "${json.title}" (${json.status} · Critic: ${json.criticScore}/10)`
            : json.reason || "Operation completed successfully.",
      });
      await loadDashboard();
    } catch (err: unknown) {
      toast({
        title: "Action Notice",
        description: err instanceof Error ? err.message : "Operation could not complete.",
        variant: "destructive",
      });
    } finally {
      setBusyAction(null);
    }
  };

  if (loading || !data) {
    return (
      <div className="py-16 text-center text-sm font-mono text-slate-500">
        Initializing Multi-Silo Autonomous SEO & AI Council Command Center...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-mono uppercase text-amber-600 font-bold">
            <Bot className="h-4 w-4" />
            <span>Amura-Architecture B2B Global Port · Multi-Provider AI Council</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-1">
            Autonomous B2B SEO, GEO & Silo Authority Command Center
          </h1>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            onClick={() => runAction("run_audit")}
            disabled={busyAction !== null}
          >
            <RefreshCw className={`h-4 w-4 mr-2 ${busyAction === "run_audit" ? "animate-spin" : ""}`} />
            Deep Silo & Leak Audit
          </Button>
          <Button
            onClick={() => runAction("run_daily_shift")}
            disabled={busyAction !== null}
            className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold"
          >
            <Zap className="h-4 w-4 mr-2" />
            {busyAction === "run_daily_shift" ? "Running Shift..." : "Run Daily Autopilot Shift"}
          </Button>
        </div>
      </div>

      {/* System & Shield Status Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="border-slate-200 bg-white">
          <CardContent className="p-5">
            <div className="text-xs font-mono uppercase text-slate-500">Deep B2B Audit Score</div>
            <div className="text-3xl font-black text-slate-900 mt-1">
              {data.audit.overallScore}
              <span className="text-base font-normal text-slate-400">/100</span>
            </div>
            <div className="text-xs text-slate-500 mt-1">
              {data.audit.pagesScanned} SSR Pages Scanned
            </div>
          </CardContent>
        </Card>

        <Card className="border-slate-200 bg-white">
          <CardContent className="p-5">
            <div className="text-xs font-mono uppercase text-slate-500">
              Supplier Confidentiality Shield
            </div>
            <div className="text-2xl font-black text-emerald-600 mt-1 flex items-center gap-1.5">
              <ShieldCheck className="h-6 w-6" />
              <span>{data.audit.supplierLeaksFound === 0 ? "0 LEAKS" : `${data.audit.supplierLeaksFound} LEAKS!`}</span>
            </div>
            <div className="text-xs text-slate-500 mt-1">
              {data.confidentialShieldCount} Partner Factories Protected
            </div>
          </CardContent>
        </Card>

        <Card className="border-slate-200 bg-white">
          <CardContent className="p-5">
            <div className="text-xs font-mono uppercase text-slate-500">
              Silo Topical Isolation
            </div>
            <div className="text-2xl font-black text-slate-900 mt-1">
              {data.audit.siloIsolationViolations === 0 ? "100% ISOLATED" : `${data.audit.siloIsolationViolations} Cross-Links`}
            </div>
            <div className="text-xs text-amber-600 font-mono mt-1">
              Agri Locomotive: {data.config.siloWeights["agricultural-machinery"] ?? 70}% Budget
            </div>
          </CardContent>
        </Card>

        <Card className="border-slate-200 bg-white">
          <CardContent className="p-5">
            <div className="text-xs font-mono uppercase text-slate-500">
              LiteLLM Council & pgvector
            </div>
            <div className="flex flex-wrap gap-1.5 mt-2">
              <Badge
                variant="outline"
                className={
                  data.health.litellmConfigured
                    ? "border-emerald-300 bg-emerald-50 text-emerald-800"
                    : "border-amber-300 bg-amber-50 text-amber-800"
                }
              >
                LiteLLM: {data.health.litellmConfigured ? "READY" : "KEY NEEDED"}
              </Badge>
              <Badge
                variant="outline"
                className={
                  data.health.pgvectorOk
                    ? "border-emerald-300 bg-emerald-50 text-emerald-800"
                    : "border-slate-300 bg-slate-50 text-slate-700"
                }
              >
                Memory: {data.health.pgvectorMode}
              </Badge>
            </div>
            <div className="text-[11px] font-mono text-slate-400 mt-1.5 truncate">
              {data.health.litellmBaseUrl}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Main Command Tabs */}
      <Tabs defaultValue="silos" className="space-y-4">
        <TabsList className="flex flex-wrap h-auto gap-1 bg-slate-200/80 p-1">
          <TabsTrigger value="silos">1. Silo Budget & Generator</TabsTrigger>
          <TabsTrigger value="council">2. Maker-Critic AI Council & 21d Rollback</TabsTrigger>
          <TabsTrigger value="corridors">3. Country × Silo Matrix & B2B Audit</TabsTrigger>
          <TabsTrigger value="providers">4. LiteLLM / GSC / DataForSEO Settings</TabsTrigger>
        </TabsList>

        {/* TAB 1: SILO WEIGHTS & AUTONOMOUS GUIDE GENERATOR */}
        <TabsContent value="silos" className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card className="border-slate-200 bg-white">
              <CardHeader>
                <CardTitle className="text-base font-extrabold flex items-center gap-2">
                  <Sliders className="h-4 w-4 text-amber-600" />
                  <span>Multi-Silo SEO Output Priority Weights (%)</span>
                </CardTitle>
                <CardDescription>
                  Controls how the daily autonomous writer allocates engineering guides, internal link clusters, and Multi-Geo keyword mining across your 4 divisions.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {data.silos.map((s) => {
                  const val = data.config.siloWeights[s.slug] ?? s.priorityWeight;
                  return (
                    <div key={s.slug} className="space-y-1.5">
                      <div className="flex justify-between text-xs font-semibold">
                        <span>
                          {s.name} {s.isPrimaryLocomotive ? "★ (Primary Locomotive)" : ""}
                        </span>
                        <span className="font-mono text-amber-600">{val}%</span>
                      </div>
                      <input
                        type="range"
                        min={5}
                        max={85}
                        value={val}
                        onChange={(e) =>
                          setData({
                            ...data,
                            config: {
                              ...data.config,
                              siloWeights: {
                                ...data.config.siloWeights,
                                [s.slug]: Number(e.target.value),
                              },
                            },
                          })
                        }
                        className="w-full accent-amber-500"
                      />
                    </div>
                  );
                })}
                <Button
                  onClick={() => runAction("save_config", { config: data.config })}
                  disabled={busyAction !== null}
                  className="w-full bg-slate-950 text-white hover:bg-slate-800"
                >
                  Save Silo Priority Allocation
                </Button>
              </CardContent>
            </Card>

            <Card className="border-slate-200 bg-white">
              <CardHeader>
                <CardTitle className="text-base font-extrabold flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-amber-600" />
                  <span>On-Demand Silo-Isolated Engineering Guide (5 Languages)</span>
                </CardTitle>
                <CardDescription>
                  Runs Maker -&gt; Cross-Provider Critic Gate (&gt;=7.8/10) -&gt; Supplier Leak Check -&gt; AR/FR/ES/RU Localization -&gt; IndexNow Ping.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <Label className="text-xs">Target Industry Division (Silo)</Label>
                  <select
                    value={customSilo}
                    onChange={(e) => setCustomSilo(e.target.value)}
                    className="w-full h-10 rounded-md border border-slate-300 px-3 text-sm mt-1 bg-white"
                  >
                    {data.silos.map((s) => (
                      <option key={s.slug} value={s.slug}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <Label className="text-xs">
                    Engineering / Procurement Topic (Leave blank for automatic deficit selection)
                  </Label>
                  <Input
                    value={customTopic}
                    onChange={(e) => setCustomTopic(e.target.value)}
                    placeholder="e.g. 12m3 vs 16m3 Vertical TMR Mixer PTO & 40ft Container Freight Guide"
                    className="mt-1"
                  />
                </div>

                <Button
                  onClick={() =>
                    runAction("generate_guide", {
                      siloSlug: customSilo,
                      topic: customTopic || undefined,
                    })
                  }
                  disabled={busyAction !== null}
                  className="w-full bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold"
                >
                  {busyAction === "generate_guide"
                    ? "Maker & Cross-Provider Critic Auditing..."
                    : "Generate, Audit & Localize Guide Now"}
                </Button>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* TAB 2: AI COUNCIL & 21-DAY AUTO-ROLLBACK */}
        <TabsContent value="council" className="space-y-6">
          <Card className="border-slate-200 bg-white">
            <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <CardTitle className="text-base font-extrabold flex items-center gap-2">
                  <Scale className="h-4 w-4 text-amber-600" />
                  <span>3-Model Export Strategy Council (Proposer vs Critic vs Chief Judge)</span>
                </CardTitle>
                <CardDescription>
                  Convenes three distinct AI providers to debate underserved export corridors and container consolidation opportunities.
                </CardDescription>
              </div>
              <Button
                onClick={() => runAction("run_council_debate", { siloSlug: customSilo })}
                disabled={busyAction !== null}
                className="bg-slate-950 text-white"
              >
                {busyAction === "run_council_debate" ? "Council in Session..." : "Convene 3-Model Council"}
              </Button>
            </CardHeader>
            <CardContent className="space-y-4">
              {councilOutput && (
                <pre className="p-4 rounded-xl bg-slate-950 text-amber-300 text-xs font-mono whitespace-pre-wrap">
                  {councilOutput}
                </pre>
              )}

              <div className="space-y-2">
                <div className="text-xs font-mono uppercase text-slate-500 font-bold">
                  Active B2B Export Constitution Rules ({data.rules.length})
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {data.rules.map((r) => (
                    <div key={r.id} className="p-3.5 rounded-lg border border-slate-200 bg-slate-50">
                      <div className="flex items-center justify-between text-xs font-mono mb-1">
                        <Badge
                          variant={r.ruleType === "DONT" ? "destructive" : "default"}
                          className="text-[10px]"
                        >
                          {r.ruleType}
                        </Badge>
                        <span className="text-slate-400">{r.source}</span>
                      </div>
                      <div className="font-bold text-xs text-slate-900">{r.title}</div>
                      <p className="text-xs text-slate-600 mt-1">{r.content}</p>
                    </div>
                  ))}
                </div>
              </div>

              {data.recentActions.length > 0 && (
                <div className="pt-4 border-t">
                  <div className="text-xs font-mono uppercase text-slate-500 font-bold mb-2">
                    21-Day Observation & Auto-Rollback Ledger
                  </div>
                  <div className="space-y-2">
                    {data.recentActions.map((act) => (
                      <div
                        key={act.id}
                        className="p-3 rounded-lg border border-slate-200 flex items-center justify-between text-xs"
                      >
                        <div>
                          <span className="font-mono font-bold text-slate-900">
                            {act.actionType}
                          </span>{" "}
                          <span className="text-slate-500">→ {act.targetUrl}</span>
                        </div>
                        <Badge variant="outline" className="font-mono">
                          {act.status} (Critic: {act.criticScore ?? "—"}/10)
                        </Badge>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* TAB 3: COUNTRY × SILO MATRIX & AUDIT ISSUES */}
        <TabsContent value="corridors" className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card className="border-slate-200 bg-white">
              <CardHeader>
                <CardTitle className="text-base font-extrabold flex items-center gap-2">
                  <Globe2 className="h-4 w-4 text-cyan-600" />
                  <span>Live Programmatic Country × Silo Import Corridors</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {data.countryHubs.map((h) => (
                  <div
                    key={h.id}
                    className="p-3.5 rounded-xl border border-slate-200 flex items-center justify-between gap-3"
                  >
                    <div>
                      <div className="font-bold text-sm text-slate-900">{h.title}</div>
                      <div className="text-xs font-mono text-emerald-700 mt-0.5">
                        {h.transit_time_days}
                      </div>
                    </div>
                    <a
                      href={`/en/${h.silo_slug}/export-to/${h.country_slug}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs font-mono text-amber-600 hover:underline whitespace-nowrap"
                    >
                      View SSR Hub ↗
                    </a>
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card className="border-slate-200 bg-white">
              <CardHeader>
                <CardTitle className="text-base font-extrabold">
                  Deep Technical, Silo-Isolation & B2B Spec Audit Issues
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2.5">
                {data.audit.issues.length === 0 ? (
                  <div className="p-6 text-center text-emerald-700 bg-emerald-50 rounded-xl border border-emerald-200 text-sm font-semibold flex items-center justify-center gap-2">
                    <CheckCircle2 className="h-5 w-5" />
                    <span>Zero open issues! All HS Codes, Silo links, and Supplier Shields verified.</span>
                  </div>
                ) : (
                  data.audit.issues.map((iss, idx) => (
                    <div
                      key={idx}
                      className="p-3 rounded-lg border border-slate-200 bg-slate-50 flex items-start gap-2.5 text-xs"
                    >
                      <AlertTriangle
                        className={`h-4 w-4 mt-0.5 flex-shrink-0 ${
                          iss.severity === "CRITICAL" ? "text-red-600" : "text-amber-600"
                        }`}
                      />
                      <div>
                        <div className="font-mono font-bold text-slate-800">
                          [{iss.dimension}] {iss.targetUrl}
                        </div>
                        <div className="text-slate-600 mt-0.5">{iss.message}</div>
                      </div>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* TAB 4: PROVIDER CREDENTIALS */}
        <TabsContent value="providers">
          <Card className="border-slate-200 bg-white">
            <CardHeader>
              <CardTitle className="text-base font-extrabold">
                Shared Dokploy LiteLLM, Google Search Console & DataForSEO Credentials
              </CardTitle>
              <CardDescription>
                Connects Azul Global Trade to your existing `botas-litellm:4000` multi-model gateway, Multi-Geo GSC analytics, and DataForSEO keyword discovery.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 max-w-2xl">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <Label className="text-xs">Autopilot Mode</Label>
                  <select
                    value={data.config.mode}
                    onChange={(e) =>
                      setData({
                        ...data,
                        config: {
                          ...data.config,
                          mode: e.target.value as "FULL_AUTO" | "SEMI_AUTO" | "PAUSED",
                        },
                      })
                    }
                    className="w-full h-10 rounded-md border border-slate-300 px-3 text-sm mt-1 bg-white"
                  >
                    <option value="FULL_AUTO">FULL_AUTO (Publish if Critic &gt;= 7.8)</option>
                    <option value="SEMI_AUTO">SEMI_AUTO (Hold in IN_REVIEW)</option>
                    <option value="PAUSED">PAUSED</option>
                  </select>
                </div>

                <div>
                  <Label className="text-xs">LiteLLM Gateway Base URL</Label>
                  <Input
                    value={data.config.litellmBaseUrl}
                    onChange={(e) =>
                      setData({
                        ...data,
                        config: { ...data.config, litellmBaseUrl: e.target.value },
                      })
                    }
                    placeholder="http://botas-litellm:4000"
                    className="mt-1 font-mono text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <Label className="text-xs">LiteLLM Virtual API Key</Label>
                  <Input
                    type="password"
                    value={data.config.litellmApiKey}
                    onChange={(e) =>
                      setData({
                        ...data,
                        config: { ...data.config, litellmApiKey: e.target.value },
                      })
                    }
                    placeholder="sk-azul-..."
                    className="mt-1 font-mono text-xs"
                  />
                </div>

                <div>
                  <Label className="text-xs">GSC Property URL</Label>
                  <Input
                    value={data.config.gscSiteUrl}
                    onChange={(e) =>
                      setData({
                        ...data,
                        config: { ...data.config, gscSiteUrl: e.target.value },
                      })
                    }
                    placeholder="sc-domain:azulglobaltrade.com"
                    className="mt-1 font-mono text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <Label className="text-xs">DataForSEO Login</Label>
                  <Input
                    value={data.config.dataForSeoLogin}
                    onChange={(e) =>
                      setData({
                        ...data,
                        config: { ...data.config, dataForSeoLogin: e.target.value },
                      })
                    }
                    className="mt-1 font-mono text-xs"
                  />
                </div>

                <div>
                  <Label className="text-xs">DataForSEO Password</Label>
                  <Input
                    type="password"
                    value={data.config.dataForSeoPassword}
                    onChange={(e) =>
                      setData({
                        ...data,
                        config: { ...data.config, dataForSeoPassword: e.target.value },
                      })
                    }
                    className="mt-1 font-mono text-xs"
                  />
                </div>
              </div>

              <Button
                onClick={() => runAction("save_config", { config: data.config })}
                disabled={busyAction !== null}
                className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold"
              >
                Save Runtime Credentials & Autopilot Config
              </Button>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
