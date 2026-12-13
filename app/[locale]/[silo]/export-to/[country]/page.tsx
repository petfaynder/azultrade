import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Anchor, ArrowRight, CheckCircle2, MessageCircle, ShieldCheck, Ship } from "lucide-react";
import {
  getCompanySettings,
  getCountryTradeHub,
  getProducts,
  getSiloBySlug,
} from "@/lib/database";
import {
  buildHreflangAlternates,
  isValidLocale,
  LOCALE_META,
  SITE_NAME,
  SITE_URL,
  type SupportedLocale,
} from "@/lib/site-config";
import { getUiDictionary } from "@/lib/i18n";
import { sanitizeRichHtml } from "@/lib/security";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { B2bProductCard } from "@/components/b2b/b2b-product-card";
import JsonLd from "@/components/seo/JsonLd";

export const revalidate = 3600;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; silo: string; country: string }>;
}): Promise<Metadata> {
  const { locale, silo, country } = await params;
  const loc: SupportedLocale = isValidLocale(locale) ? locale : "en";
  const hub = await getCountryTradeHub(silo, country);
  if (!hub) return {};

  const alternates = buildHreflangAlternates(`/${silo}/export-to/${hub.country_slug}`);
  return {
    title: hub.meta_title,
    description: hub.meta_description,
    alternates: {
      canonical: `${SITE_URL}/${loc}/${silo}/export-to/${hub.country_slug}`,
      languages: alternates.languages,
    },
    openGraph: {
      title: hub.meta_title,
      description: hub.meta_description,
      url: `${SITE_URL}/${loc}/${silo}/export-to/${hub.country_slug}`,
      siteName: SITE_NAME,
      locale: LOCALE_META[loc].ogLocale,
    },
  };
}

export default async function CountryTradeHubPage({
  params,
}: {
  params: Promise<{ locale: string; silo: string; country: string }>;
}) {
  const { locale, silo: siloSlug, country } = await params;
  if (!isValidLocale(locale)) notFound();

  const [silo, hub, company] = await Promise.all([
    getSiloBySlug(siloSlug, locale),
    getCountryTradeHub(siloSlug, country),
    getCompanySettings(),
  ]);

  if (!silo || !hub) notFound();

  const dict = getUiDictionary(locale);
  const siloProducts = await getProducts({ siloSlug: silo.slug, locale, limit: 6 });

  const whatsappHref = `https://wa.me/${company.whatsappE164}?text=${encodeURIComponent(
    `Hello Azul Global Trade Export Desk,\nWe are importing to ${hub.country_name} (${hub.target_ports[0] || "Port"}) and request a ${hub.preferred_incoterms[0]} container quotation for ${silo.name}.`
  )}`;

  const schemas: Array<Record<string, unknown>> = [
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: SITE_NAME, item: `${SITE_URL}/${locale}` },
        { "@type": "ListItem", position: 2, name: silo.name, item: `${SITE_URL}/${locale}/${silo.slug}` },
        {
          "@type": "ListItem",
          position: 3,
          name: `Export to ${hub.country_name}`,
          item: `${SITE_URL}/${locale}/${silo.slug}/export-to/${hub.country_slug}`,
        },
      ],
    },
  ];

  if (hub.faq_json.length > 0) {
    schemas.push({
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: hub.faq_json.map((f) => ({
        "@type": "Question",
        name: f.question,
        acceptedAnswer: { "@type": "Answer", text: f.answer },
      })),
    });
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <JsonLd data={schemas} />

      <section className="bg-slate-950 text-white py-14 lg:py-20 border-b border-slate-800">
        <div className="container mx-auto px-4 space-y-6">
          <nav className="flex flex-wrap items-center gap-2 text-xs font-mono text-slate-400">
            <Link href={`/${locale}`} className="hover:text-amber-400">
              {dict.navHome}
            </Link>
            <span>/</span>
            <Link href={`/${locale}/${silo.slug}`} className="hover:text-amber-400">
              {silo.name}
            </Link>
            <span>/</span>
            <span className="text-amber-400">{hub.country_name}</span>
          </nav>

          <div className="flex flex-wrap gap-2">
            <Badge className="bg-cyan-500 text-slate-950 font-mono font-bold">
              {hub.region_label} Corridor
            </Badge>
            {hub.preferred_incoterms.map((inc) => (
              <Badge key={inc} variant="outline" className="border-slate-700 text-amber-300 font-mono">
                {inc}
              </Badge>
            ))}
          </div>

          <h1 className="text-3xl sm:text-5xl font-extrabold max-w-4xl leading-tight">
            {hub.title}
          </h1>

          <div className="flex flex-wrap gap-6 text-sm font-mono text-slate-300 pt-1">
            <span className="flex items-center gap-2 text-emerald-400">
              <Ship className="h-4 w-4" />
              {hub.transit_time_days}
            </span>
            <span className="flex items-center gap-2 text-cyan-300">
              <Anchor className="h-4 w-4" />
              Discharge: {hub.target_ports.join(" · ")}
            </span>
          </div>

          {/* Direct 60-Word GEO Executive Answer */}
          {hub.tldr_summary && (
            <div className="max-w-4xl p-5 rounded-xl bg-slate-900 border-l-4 border-amber-500 text-slate-200 text-sm sm:text-base leading-relaxed">
              <div className="text-xs font-mono uppercase text-amber-400 font-bold mb-1">
                {dict.tldrGeoLabel}
              </div>
              {hub.tldr_summary}
            </div>
          )}

          <div className="pt-2">
            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold px-6 py-3.5 text-sm transition-colors"
            >
              <MessageCircle className="h-4 w-4" />
              Request {hub.preferred_incoterms[0]} Proforma Invoice for {hub.country_name}
            </a>
          </div>
        </div>
      </section>

      {/* Customs, Conformity & Logistics Breakdown */}
      <section className="py-14">
        <div className="container mx-auto px-4 grid grid-cols-1 lg:grid-cols-2 gap-8">
          <Card className="border-slate-200 bg-white">
            <CardContent className="p-6 sm:p-8">
              <div className="text-xs font-mono uppercase text-amber-600 font-bold mb-2">
                CUSTOMS, PVoC / CoC & BANKING COMPLIANCE
              </div>
              <div
                className="prose prose-slate max-w-none"
                dangerouslySetInnerHTML={{ __html: sanitizeRichHtml(hub.customs_notes_html) }}
              />
            </CardContent>
          </Card>

          <Card className="border-slate-200 bg-white">
            <CardContent className="p-6 sm:p-8">
              <div className="text-xs font-mono uppercase text-cyan-600 font-bold mb-2">
                CONTAINER CONSOLIDATION & PORT ROUTING
              </div>
              <div
                className="prose prose-slate max-w-none"
                dangerouslySetInnerHTML={{ __html: sanitizeRichHtml(hub.logistics_guide_html) }}
              />
            </CardContent>
          </Card>
        </div>
      </section>

      {/* Recommended Division Equipment for This Country */}
      <section className="py-12 bg-white border-t border-slate-200">
        <div className="container mx-auto px-4 space-y-8">
          <div>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
              High-Demand {silo.name} Exported to {hub.country_name}
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              All units ship with 8-digit HS Code packing lists, Certificate of Origin, and pre-shipment inspection.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {siloProducts.slice(0, 3).map((product) => (
              <B2bProductCard key={product.id} product={product} locale={locale} />
            ))}
          </div>

          {hub.faq_json.length > 0 && (
            <div className="pt-8 border-t border-slate-200 max-w-4xl space-y-3">
              <h3 className="text-xl font-extrabold text-slate-900">
                Frequently Asked Questions — Importing to {hub.country_name}
              </h3>
              {hub.faq_json.map((f, idx) => (
                <div key={idx} className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                  <h4 className="font-bold text-slate-900 text-sm">{f.question}</h4>
                  <p className="text-sm text-slate-600 mt-1">{f.answer}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
