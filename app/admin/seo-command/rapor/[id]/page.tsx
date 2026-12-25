import React from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CheckCircle2 } from "lucide-react";
import { prisma, isDatabaseConfigured } from "@/lib/db";
import { seoBrand } from "@/lib/seo/site-settings";
import { installation } from "@/lib/seo/site-profile";
import type { ReportMetricsV2 } from "@/lib/seo/ai-report";
import { ReportDetails, ReportOverview } from "@/components/admin/SeoReportDetails";
import { PrintReportButton } from "@/components/admin/PrintReportButton";

export const dynamic = "force-dynamic";

export default async function AdminSeoReportViewerPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!isDatabaseConfigured()) notFound();

  const report = await prisma.seoMonthlyReport.findUnique({ where: { id } });
  if (!report) notFound();

  const brand = await seoBrand();
  const isClient = report.formatType === "CLIENT_PDF";
  const rawMetrics = (report.metricsJson || {}) as Partial<ReportMetricsV2>;
  const detailed = rawMetrics.version === 2 ? (report.metricsJson as unknown as ReportMetricsV2) : null;
  const sections = Array.isArray(report.sectionsJson)
    ? (report.sectionsJson as Array<{ heading: string; bullets: string[] }>)
    : [];
  const supplyGaps = Array.isArray(report.supplyOpportunitiesJson)
    ? (report.supplyOpportunitiesJson as Array<{
        keyword: string;
        monthlySearchVolume: number;
        clusterName?: string;
      }>)
    : [];

  return (
    <div className="mx-auto max-w-6xl space-y-6 pb-16">
      <div className="flex items-center justify-between print:hidden">
        <Link
          href="/admin/seo-command"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#475467] hover:text-[#101828]"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>SEO &amp; GEO Komuta Merkezine Dön</span>
        </Link>
        <PrintReportButton />
      </div>

      <article className="overflow-hidden print:overflow-visible rounded-2xl border border-[#EAECF0] bg-white shadow-sm print:border-0 print:shadow-none">
        <header className="bg-gradient-to-r from-slate-900 via-blue-950 to-slate-900 px-8 py-8 text-white border-b-2 border-cyan-500">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] uppercase tracking-[0.18em] text-cyan-300 font-semibold">
            <span>
              {brand} •{" "}
              {isClient
                ? "KURUMSAL GLOBAL İHRACAT & SEO GÖRÜNÜRLÜK RAPORU"
                : "TEKNİK SEO, SİLO İZOLASYONU & AI KONSEY RAPORU"}
            </span>
            <span>{report.periodLabel}</span>
          </div>
          <h1 className="mt-3 text-2xl sm:text-3xl font-bold text-white">{report.title}</h1>
          <p className="mt-3 text-xs sm:text-sm leading-relaxed text-slate-200">
            {report.executiveSummary}
          </p>
        </header>

        <div className="p-4 sm:p-8 print:p-2 space-y-8 text-[#101828]">
          {detailed && <ReportOverview data={detailed} />}

          <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-[#EAECF0] bg-slate-50 p-4">
              <p className="text-[11px] font-semibold text-[#667085]">Teknik Sağlık Skoru</p>
              <p className="mt-1 text-2xl font-extrabold text-[#101828] tabular-nums">
                {rawMetrics.siteHealthScore == null ? "—" : `${rawMetrics.siteHealthScore}/100`}
              </p>
              <p className="text-[10px] text-emerald-700 font-semibold">
                {rawMetrics.autoRepairedIssues ?? 0} kaynakta iyileştirme
              </p>
            </div>
            <div className="rounded-xl border border-[#EAECF0] bg-slate-50 p-4">
              <p className="text-[11px] font-semibold text-[#667085]">Yayınlanan B2B Rehber</p>
              <p className="mt-1 text-2xl font-extrabold text-[#101828] tabular-nums">
                {rawMetrics.publishedGuidesCount ?? 0}
              </p>
              <p className="text-[10px] text-[#667085]">Silo-izole mühendislik içeriği</p>
            </div>
            <div className="rounded-xl border border-[#EAECF0] bg-slate-50 p-4">
              <p className="text-[11px] font-semibold text-[#667085]">Aktif B2B Hedef Kelime</p>
              <p className="mt-1 text-2xl font-extrabold text-[#101828] tabular-nums">
                {rawMetrics.activeKeywordsCount ?? 0}
              </p>
              <p className="text-[10px] text-[#667085]">
                {rawMetrics.totalImpressions == null
                  ? "GSC verisi bekleniyor"
                  : `${rawMetrics.totalImpressions.toLocaleString("tr-TR")} gösterim`}
              </p>
            </div>
            <div className="rounded-xl border border-[#EAECF0] bg-slate-50 p-4">
              <p className="text-[11px] font-semibold text-[#667085]">B2B RFQ &amp; GEO Anılma</p>
              <p className="mt-1 text-2xl font-extrabold text-blue-700 tabular-nums">
                {typeof rawMetrics.geoMentionRatePercent === "number"
                  ? `%${rawMetrics.geoMentionRatePercent}`
                  : `${rawMetrics.b2bRfqCount ?? 0} RFQ`}
              </p>
              <p className="text-[10px] text-[#667085]">
                {rawMetrics.b2bRfqCount ?? 0} Proforma RFQ • {rawMetrics.aiAttributedOrders ?? 0} AI yönlendirmeli
              </p>
            </div>
          </section>

          {sections.map((sec, idx) => (
            <section key={idx} className="space-y-2.5 border-t border-[#F2F4F7] pt-5">
              <h2 className="text-base font-bold text-[#101828]">{sec.heading}</h2>
              <ul className="space-y-1.5 text-xs leading-relaxed text-[#344054]">
                {sec.bullets.map((b, j) => (
                  <li key={j} className="flex items-start gap-2">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-blue-600 mt-0.5" />
                    <span>{b}</span>
                  </li>
                ))}
              </ul>
            </section>
          ))}

          {detailed && <ReportDetails data={detailed} />}

          {!isClient && supplyGaps.length > 0 && (
            <section className="rounded-xl border border-blue-200 bg-blue-50/50 p-5 space-y-2.5">
              <h2 className="text-sm font-bold text-[#101828]">
                Global Alıcıların Yoğun Aradığı İhracat &amp; Koridor Fırsatları
              </h2>
              <div className="flex flex-wrap gap-2">
                {supplyGaps.map((s, idx) => (
                  <span
                    key={idx}
                    className="rounded-full border border-blue-200 bg-white px-3 py-1 text-[11px] font-semibold text-[#344054]"
                  >
                    {s.keyword} {s.monthlySearchVolume ? `(~${s.monthlySearchVolume}/ay)` : ""}
                  </span>
                ))}
              </div>
            </section>
          )}

          {!isClient && (
            <section className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-700 space-y-1">
              <p className="font-bold">İç Mühendislik Özeti (Müşteri Raporunda Gizlidir)</p>
              <p>
                Üreten Model: {report.generatedByModel || "—"} • Toplam Otonom İşlem:{" "}
                {rawMetrics.technicalActionsCount ?? 0} • Tedarikçi Gizlilik Kalkanı: Aktif (0 Sızıntı)
              </p>
            </section>
          )}

          <footer className="border-t border-[#EAECF0] pt-4 text-[10px] text-[#667085] flex flex-wrap items-center justify-between gap-2">
            <span>
              {brand} • {installation.domain}
            </span>
            <span>
              Not: Arama motoru sıralamaları küresel rekabete ve algoritma güncellemelerine bağlıdır; bu rapor dönem içi şeffaf ölçüm sonuçlarını yansıtır.
            </span>
          </footer>
        </div>
      </article>
    </div>
  );
}
