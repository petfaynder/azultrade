import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Anchor, ArrowRight, CheckCircle2, ShieldCheck, Ship } from "lucide-react";
import { getCompanySettings, getSilos } from "@/lib/database";
import {
  buildHreflangAlternates,
  isValidLocale,
  LOCALE_META,
  SITE_NAME,
  SITE_URL,
  type SupportedLocale,
} from "@/lib/site-config";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const loc: SupportedLocale = isValidLocale(locale) ? locale : "en";
  const alternates = buildHreflangAlternates("/about");
  const title = "About Azul Global Trade — Turkish Industrial & Agricultural Export Consolidation";
  const description =
    "Learn how Azul Global Trade audits 150+ Turkish OEM factories, manages SKD 40ft container loading, and executes CE, EUR.1, and PVoC export clearance across 50+ countries.";

  return {
    title,
    description,
    alternates: {
      canonical: `${SITE_URL}/${loc}/about`,
      languages: alternates.languages,
    },
    openGraph: {
      title,
      description,
      url: `${SITE_URL}/${loc}/about`,
      siteName: SITE_NAME,
      locale: LOCALE_META[loc].ogLocale,
    },
  };
}

export default async function LocalizedAboutPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isValidLocale(locale)) notFound();

  const [company, silos] = await Promise.all([getCompanySettings(), getSilos(locale)]);

  return (
    <div className="min-h-screen bg-slate-50">
      <section className="bg-slate-950 text-white py-16 lg:py-24 border-b border-slate-800">
        <div className="container mx-auto px-4 max-w-4xl space-y-6">
          <Badge className="bg-amber-500 text-slate-950 font-mono font-bold">
            CORPORATE EXPORT ENGINEERING PROFILE
          </Badge>
          <h1 className="text-3xl sm:text-5xl font-extrabold leading-tight">
            Single-Contract Turkish Manufacturing Consolidation for Global Importers
          </h1>
          <p className="text-lg text-slate-300 leading-relaxed">
            Azul Global Trade bridges specialized Turkish industrial and agricultural OEM factories with international machinery dealerships, agro-industrial estates, and bulk commodity distributors across {company.countriesServedCount} countries.
          </p>
        </div>
      </section>

      <section className="py-16">
        <div className="container mx-auto px-4 grid grid-cols-1 lg:grid-cols-3 gap-6">
          <Card className="border-slate-200 bg-white">
            <CardContent className="p-6 space-y-3">
              <ShieldCheck className="h-8 w-8 text-amber-500" />
              <h2 className="text-xl font-extrabold text-slate-900">Factory Audit & Metallurgy QC</h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                Every partner plant undergoes physical capacity auditing, ST-52 / Boron steel thickness verification, wet/dry Factory Acceptance Testing (FAT), and third-party SGS/Intertek PVoC inspection prior to container sealing.
              </p>
            </CardContent>
          </Card>

          <Card className="border-slate-200 bg-white">
            <CardContent className="p-6 space-y-3">
              <Ship className="h-8 w-8 text-cyan-600" />
              <h2 className="text-xl font-extrabold text-slate-900">Multi-Factory 40&apos; HC Consolidation</h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                Because no single factory manufactures every implement at peak quality, we combine best-in-class machines from multiple Turkish plants into one SKD-engineered 40ft High Cube container under a single export invoice and Bill of Lading.
              </p>
            </CardContent>
          </Card>

          <Card className="border-slate-200 bg-white">
            <CardContent className="p-6 space-y-3">
              <Anchor className="h-8 w-8 text-emerald-600" />
              <h2 className="text-xl font-extrabold text-slate-900">Customs, L/C & Origin Dossiers</h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                Full documentary execution from {company.exportPorts}—including EUR.1, ATR, Certificate of Origin, Phytosanitary, KEBS CoC, and Documentary Letter of Credit (L/C) banking compliance.
              </p>
            </CardContent>
          </Card>
        </div>
      </section>

      <section className="py-14 bg-white border-t border-slate-200">
        <div className="container mx-auto px-4 space-y-6">
          <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
            Our Four Specialist Export Divisions
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {silos.map((s) => (
              <Link
                key={s.slug}
                href={`/${locale}/${s.slug}`}
                className="p-6 rounded-xl border border-slate-200 hover:border-slate-900 transition-all space-y-2"
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-bold text-slate-900">{s.name}</h3>
                  <ArrowRight className="h-4 w-4 text-amber-600" />
                </div>
                <p className="text-sm text-slate-600">{s.description}</p>
                <div className="flex flex-wrap gap-2 pt-2">
                  {s.certificationsList.map((c) => (
                    <span
                      key={c}
                      className="text-[11px] font-mono px-2 py-0.5 rounded bg-slate-100 text-slate-700"
                    >
                      <CheckCircle2 className="h-3 w-3 inline mr-1 text-emerald-600" />
                      {c}
                    </span>
                  ))}
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
