import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { Anchor, ArrowRight, BookOpen, MessageCircle, Ship } from "lucide-react"
import {
  getBlogPosts,
  getCategories,
  getCountryTradeHubs,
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
import { FadeInSection } from "@/components/fade-in-section"
import JsonLd from "@/components/seo/JsonLd"

export const revalidate = 3600

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; silo: string }>
}): Promise<Metadata> {
  const { locale, silo: siloSlug } = await params
  const loc: SupportedLocale = isValidLocale(locale) ? locale : "en"
  const silo = await getSiloBySlug(siloSlug, loc)
  if (!silo) return {}

  const alternates = buildHreflangAlternates(`/${silo.slug}`)
  return {
    title: silo.seoTitle,
    description: silo.seoDescription,
    alternates: {
      canonical: `${SITE_URL}/${loc}/${silo.slug}`,
      languages: alternates.languages,
    },
    openGraph: {
      title: silo.seoTitle,
      description: silo.seoDescription,
      url: `${SITE_URL}/${loc}/${silo.slug}`,
      siteName: SITE_NAME,
      locale: LOCALE_META[loc].ogLocale,
      type: "website",
    },
  }
}

export default async function SiloHubPage({
  params,
}: {
  params: Promise<{ locale: string; silo: string }>
}) {
  const { locale, silo: siloSlug } = await params
  if (!isValidLocale(locale)) notFound()

  const silo = await getSiloBySlug(siloSlug, locale)
  if (!silo) notFound()

  const dict = getUiDictionary(locale)

  // STRICT SILO ISOLATION
  const [categories, products, countryHubs, guides] = await Promise.all([
    getCategories({ siloSlug: silo.slug }),
    getProducts({ siloSlug: silo.slug, locale }),
    getCountryTradeHubs({ siloSlug: silo.slug }),
    getBlogPosts({ siloSlug: silo.slug, locale }),
  ])

  const schemas: Array<Record<string, unknown>> = [
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: SITE_NAME, item: `${SITE_URL}/${locale}` },
        {
          "@type": "ListItem",
          position: 2,
          name: silo.name,
          item: `${SITE_URL}/${locale}/${silo.slug}`,
        },
      ],
    },
    {
      "@context": "https://schema.org",
      "@type": "CollectionPage",
      name: silo.name,
      description: silo.seoDescription,
      url: `${SITE_URL}/${locale}/${silo.slug}`,
      mainEntity: {
        "@type": "ItemList",
        itemListElement: products.map((p, i) => ({
          "@type": "ListItem",
          position: i + 1,
          name: p.name,
          url: `${SITE_URL}/${locale}/${silo.slug}/products/${p.slug}`,
        })),
      },
    },
  ]

  if (silo.faqJson.length > 0) {
    schemas.push({
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: silo.faqJson.map((f) => ({
        "@type": "Question",
        name: f.question,
        acceptedAnswer: { "@type": "Answer", text: f.answer },
      })),
    })
  }

  return (
    <div className="min-h-screen bg-white">
      <JsonLd data={schemas} />

      {/* Silo Hero — Azul Blue Theme */}
      <FadeInSection>
        <section className="bg-gradient-to-br from-blue-900 via-blue-800 to-blue-600 text-white py-20">
          <div className="container mx-auto px-4">
            <div className="max-w-4xl mx-auto text-center space-y-6">
              <div className="flex flex-wrap justify-center items-center gap-2">
                <Badge className="bg-blue-100 text-blue-800 hover:bg-blue-200 px-4 py-1.5">
                  {silo.name}
                </Badge>
                {silo.certificationsList.map((cert) => (
                  <Badge key={cert} variant="outline" className="border-blue-300 text-blue-100">
                    {cert}
                  </Badge>
                ))}
              </div>

              <h1 className="text-4xl lg:text-5xl font-bold leading-tight">{silo.name}</h1>
              {silo.tagline && <p className="text-xl text-blue-200 font-medium">{silo.tagline}</p>}
              <p className="text-lg text-blue-100 leading-relaxed">{silo.description}</p>

              <div className="flex flex-wrap justify-center gap-2 pt-2">
                {silo.defaultIncoterms.map((inc) => (
                  <span
                    key={inc}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 text-xs text-white"
                  >
                    <Ship className="h-3.5 w-3.5" />
                    {inc}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </section>
      </FadeInSection>

      {/* Silo Sub-Categories */}
      {categories.length > 0 && (
        <FadeInSection delay={0.2}>
          <section className="py-12 bg-gray-50">
            <div className="container mx-auto px-4">
              <h2 className="text-3xl font-bold text-gray-900 text-center mb-8">Explore Categories</h2>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {categories.map((cat) => (
                  <Link key={cat.id} href={`/${locale}/${silo.slug}/category/${cat.slug}`}>
                    <Card className="p-6 hover:shadow-lg transition-shadow bg-white h-full">
                      <CardContent className="p-0 flex items-start justify-between gap-3">
                        <div>
                          <h3 className="text-lg font-semibold text-gray-900 hover:text-blue-600 transition-colors">
                            {cat.name}
                          </h3>
                          {cat.description && (
                            <p className="text-sm text-gray-600 mt-2 line-clamp-2">{cat.description}</p>
                          )}
                        </div>
                        <ArrowRight className="h-5 w-5 text-blue-600 flex-shrink-0 mt-1" />
                      </CardContent>
                    </Card>
                  </Link>
                ))}
              </div>
            </div>
          </section>
        </FadeInSection>
      )}

      {/* Silo Products Grid */}
      <FadeInSection delay={0.3}>
        <section className="py-20 bg-white">
          <div className="container mx-auto px-4">
            <div className="text-center mb-12">
              <h2 className="text-3xl font-bold text-slate-900 mb-3">
                Featured {silo.name} ({products.length})
              </h2>
              <p className="text-lg text-slate-600 max-w-2xl mx-auto">
                Quality-verified Turkish export products ready for international shipment
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
              {products.map((product) => (
                <B2bProductCard key={product.id} product={product} locale={locale} />
              ))}
            </div>
          </div>
        </section>
      </FadeInSection>

      {/* Silo Country Import Corridors */}
      {countryHubs.length > 0 && (
        <FadeInSection delay={0.4}>
          <section className="py-20 bg-gradient-to-br from-blue-900 via-blue-800 to-slate-900 text-white">
            <div className="container mx-auto px-4 space-y-10">
              <div className="text-center max-w-3xl mx-auto">
                <h2 className="text-3xl lg:text-4xl font-bold mb-3">
                  Country Export & Shipping Guides
                </h2>
                <p className="text-blue-100 text-lg">
                  Dedicated transit times, port routing, and customs documentation for {silo.name}
                </p>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {countryHubs.map((hub) => (
                  <Link
                    key={hub.id}
                    href={`/${locale}/${silo.slug}/export-to/${hub.country_slug}`}
                    className="p-6 rounded-2xl bg-white/10 backdrop-blur-sm border border-white/20 hover:bg-white/15 transition-all space-y-3"
                  >
                    <div className="flex items-center justify-between text-xs text-blue-200 font-semibold">
                      <span>{hub.country_name}</span>
                      <span>{hub.preferred_incoterms[0]}</span>
                    </div>
                    <h3 className="text-lg font-bold text-white">{hub.title}</h3>
                    <p className="text-xs text-cyan-200 flex items-center gap-1.5">
                      <Anchor className="h-3.5 w-3.5" />
                      {hub.transit_time_days}
                    </p>
                    <p className="text-sm text-blue-100 line-clamp-3">{hub.tldr_summary}</p>
                  </Link>
                ))}
              </div>
            </div>
          </section>
        </FadeInSection>
      )}

      {/* Pillar Guide & FAQs */}
      <section className="py-20 bg-slate-50">
        <div className="container mx-auto px-4 grid grid-cols-1 lg:grid-cols-12 gap-12">
          <div className="lg:col-span-7 space-y-8">
            {silo.pillarHtml && (
              <div
                className="prose prose-slate max-w-none bg-white p-8 rounded-2xl shadow-sm"
                dangerouslySetInnerHTML={{ __html: sanitizeRichHtml(silo.pillarHtml) }}
              />
            )}

            {silo.faqJson.length > 0 && (
              <div className="space-y-4">
                <h2 className="text-2xl font-bold text-slate-900">
                  Frequently Asked Questions — {silo.name}
                </h2>
                <div className="space-y-3">
                  {silo.faqJson.map((faq, idx) => (
                    <Card key={idx} className="p-5 bg-white">
                      <h3 className="font-semibold text-slate-900">{faq.question}</h3>
                      <p className="text-sm text-slate-600 mt-2 leading-relaxed">{faq.answer}</p>
                    </Card>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="lg:col-span-5 space-y-6">
            <h3 className="text-xl font-bold text-slate-900 flex items-center gap-2">
              <BookOpen className="h-5 w-5 text-blue-600" />
              <span>Related Industry Guides</span>
            </h3>
            {guides.length > 0 && (
              <div className="space-y-4">
                {guides.map((g) => (
                  <Link key={g.id} href={`/${locale}/${silo.slug}/guides/${g.slug}`} className="block">
                    <Card className="p-5 hover:shadow-md transition-shadow bg-white space-y-2">
                      <Badge variant="secondary" className="bg-blue-100 text-blue-800">
                        {g.read_time}
                      </Badge>
                      <h4 className="font-semibold text-slate-900 hover:text-blue-600">{g.title}</h4>
                      <p className="text-sm text-slate-600 line-clamp-2">{g.excerpt}</p>
                    </Card>
                  </Link>
                ))}
              </div>
            )}

            <Card className="p-6 bg-blue-900 text-white rounded-2xl">
              <CardContent className="p-0 space-y-4">
                <h4 className="text-xl font-bold">Need a Custom Export Quotation?</h4>
                <p className="text-sm text-blue-100 leading-relaxed">
                  Contact our export specialists for FOB / CIF pricing, container consolidation, and technical datasheets.
                </p>
                <a
                  href="https://wa.me/905324196722"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-lg bg-white text-blue-900 hover:bg-blue-50 font-semibold px-5 py-2.5 text-sm"
                >
                  <MessageCircle className="h-4 w-4" />
                  <span>{dict.navContact} via WhatsApp</span>
                </a>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>
    </div>
  )
}
