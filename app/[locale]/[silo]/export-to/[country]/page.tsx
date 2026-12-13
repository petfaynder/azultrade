import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { Anchor, MessageCircle, Ship } from "lucide-react"
import {
  getCompanySettings,
  getCountryTradeHub,
  getProducts,
  getSiloBySlug,
} from "@/lib/database"
import {
  buildHreflangAlternates,
  isValidLocale,
  LOCALE_META,
  SITE_NAME,
  SITE_URL,
  type SupportedLocale,
} from "@/lib/site-config"
import { getUiDictionary } from "@/lib/i18n"
import { sanitizeRichHtml } from "@/lib/security"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent } from "@/components/ui/card"
import { B2bProductCard } from "@/components/b2b/b2b-product-card"
import JsonLd from "@/components/seo/JsonLd"

export const revalidate = 3600

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; silo: string; country: string }>
}): Promise<Metadata> {
  const { locale, silo, country } = await params
  const loc: SupportedLocale = isValidLocale(locale) ? locale : "en"
  const hub = await getCountryTradeHub(silo, country)
  if (!hub) return {}

  const alternates = buildHreflangAlternates(`/${silo}/export-to/${hub.country_slug}`)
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
  }
}

export default async function CountryTradeHubPage({
  params,
}: {
  params: Promise<{ locale: string; silo: string; country: string }>
}) {
  const { locale, silo: siloSlug, country } = await params
  if (!isValidLocale(locale)) notFound()

  const [silo, hub, company] = await Promise.all([
    getSiloBySlug(siloSlug, locale),
    getCountryTradeHub(siloSlug, country),
    getCompanySettings(),
  ])

  if (!silo || !hub) notFound()

  const dict = getUiDictionary(locale)
  const siloProducts = await getProducts({ siloSlug: silo.slug, locale, limit: 6 })

  const whatsappHref = `https://wa.me/${company.whatsappE164}?text=${encodeURIComponent(
    `Hello Azul Global Trade,\nWe are importing to ${hub.country_name} (${hub.target_ports[0] || "Port"}) and request a ${hub.preferred_incoterms[0]} quotation for ${silo.name}.`
  )}`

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
  ]

  if (hub.faq_json.length > 0) {
    schemas.push({
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: hub.faq_json.map((f) => ({
        "@type": "Question",
        name: f.question,
        acceptedAnswer: { "@type": "Answer", text: f.answer },
      })),
    })
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <JsonLd data={schemas} />

      <section className="bg-gradient-to-br from-blue-900 via-blue-800 to-blue-600 text-white py-16 lg:py-20">
        <div className="container mx-auto px-4 space-y-6">
          <nav className="flex flex-wrap items-center gap-2 text-sm text-blue-200">
            <Link href={`/${locale}`} className="hover:text-white">
              {dict.navHome}
            </Link>
            <span>/</span>
            <Link href={`/${locale}/${silo.slug}`} className="hover:text-white">
              {silo.name}
            </Link>
            <span>/</span>
            <span className="text-white font-semibold">{hub.country_name}</span>
          </nav>

          <div className="flex flex-wrap gap-2">
            <Badge className="bg-blue-100 text-blue-800">{hub.region_label}</Badge>
            {hub.preferred_incoterms.map((inc) => (
              <Badge key={inc} variant="outline" className="border-blue-300 text-white">
                {inc}
              </Badge>
            ))}
          </div>

          <h1 className="text-3xl sm:text-5xl font-bold max-w-4xl leading-tight">{hub.title}</h1>

          <div className="flex flex-wrap gap-6 text-sm text-blue-100 pt-1">
            <span className="flex items-center gap-2">
              <Ship className="h-4 w-4" />
              {hub.transit_time_days}
            </span>
            <span className="flex items-center gap-2">
              <Anchor className="h-4 w-4" />
              Ports: {hub.target_ports.join(" · ")}
            </span>
          </div>

          {hub.tldr_summary && (
            <div className="max-w-4xl p-6 rounded-2xl bg-white/10 backdrop-blur-sm border border-white/20 text-blue-50 leading-relaxed">
              {hub.tldr_summary}
            </div>
          )}

          <div className="pt-2">
            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-xl bg-white text-blue-900 hover:bg-blue-50 font-semibold px-6 py-3.5 text-base shadow-lg transition-colors"
            >
              <MessageCircle className="h-5 w-5 text-green-600" />
              Request {hub.preferred_incoterms[0]} Quote for {hub.country_name}
            </a>
          </div>
        </div>
      </section>

      {/* Customs & Logistics Breakdown */}
      <section className="py-16">
        <div className="container mx-auto px-4 grid grid-cols-1 lg:grid-cols-2 gap-8">
          <Card className="bg-white">
            <CardContent className="p-6 sm:p-8">
              <div
                className="prose prose-slate max-w-none"
                dangerouslySetInnerHTML={{ __html: sanitizeRichHtml(hub.customs_notes_html) }}
              />
            </CardContent>
          </Card>

          <Card className="bg-white">
            <CardContent className="p-6 sm:p-8">
              <div
                className="prose prose-slate max-w-none"
                dangerouslySetInnerHTML={{ __html: sanitizeRichHtml(hub.logistics_guide_html) }}
              />
            </CardContent>
          </Card>
        </div>
      </section>

      {/* Recommended Products */}
      <section className="py-16 bg-white border-t border-slate-200">
        <div className="container mx-auto px-4 space-y-8">
          <div className="text-center max-w-3xl mx-auto">
            <h2 className="text-3xl font-bold text-slate-900">
              Recommended {silo.name} for {hub.country_name}
            </h2>
            <p className="text-slate-600 mt-2">
              Shipped directly from Turkish ports with complete Certificate of Origin and export documentation
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {siloProducts.slice(0, 3).map((product) => (
              <B2bProductCard key={product.id} product={product} locale={locale} />
            ))}
          </div>

          {hub.faq_json.length > 0 && (
            <div className="pt-8 border-t border-slate-200 max-w-4xl mx-auto space-y-3">
              <h3 className="text-2xl font-bold text-slate-900 text-center mb-6">
                Frequently Asked Questions — Importing to {hub.country_name}
              </h3>
              {hub.faq_json.map((f, idx) => (
                <Card key={idx} className="p-5 bg-slate-50">
                  <h4 className="font-semibold text-slate-900">{f.question}</h4>
                  <p className="text-sm text-slate-600 mt-1.5">{f.answer}</p>
                </Card>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  )
}
