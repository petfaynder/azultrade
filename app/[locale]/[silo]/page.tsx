import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  Anchor,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ShieldCheck,
  Ship,
  Layers,
} from "lucide-react";
import {
  getBlogPosts,
  getCategories,
  getCountryTradeHubs,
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
import { B2bProductCard } from "@/components/b2b/b2b-product-card";
import JsonLd from "@/components/seo/JsonLd";

export const revalidate = 3600;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; silo: string }>;
}): Promise<Metadata> {
  const { locale, silo: siloSlug } = await params;
  const loc: SupportedLocale = isValidLocale(locale) ? locale : "en";
  const silo = await getSiloBySlug(siloSlug, loc);
  if (!silo) return {};

  const alternates = buildHreflangAlternates(`/${silo.slug}`);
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
  };
}

export default async function SiloHubPage({
  params,
}: {
  params: Promise<{ locale: string; silo: string }>;
}) {
  const { locale, silo: siloSlug } = await params;
  if (!isValidLocale(locale)) notFound();

  const silo = await getSiloBySlug(siloSlug, locale);
  if (!silo) notFound();

  const dict = getUiDictionary(locale);

  // STRICT SILO ISOLATION: Only fetch categories, products, hubs & guides belonging to THIS silo!
  const [categories, products, countryHubs, guides] = await Promise.all([
    getCategories({ siloSlug: silo.slug }),
    getProducts({ siloSlug: silo.slug, locale }),
    getCountryTradeHubs({ siloSlug: silo.slug }),
    getBlogPosts({ siloSlug: silo.slug, locale }),
  ]);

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
  ];

  if (silo.faqJson.length > 0) {
    schemas.push({
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: silo.faqJson.map((f) => ({
        "@type": "Question",
        name: f.question,
        acceptedAnswer: { "@type": "Answer", text: f.answer },
      })),
    });
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <JsonLd data={schemas} />

      {/* Silo Hero */}
      <section className="bg-slate-950 text-white border-b border-slate-800 py-14 lg:py-20">
        <div className="container mx-auto px-4 space-y-6">
          <nav className="flex items-center gap-2 text-xs font-mono text-slate-400">
            <Link href={`/${locale}`} className="hover:text-amber-400">
              {dict.navHome}
            </Link>
            <span>/</span>
            <span className="text-amber-400">{silo.name}</span>
          </nav>

          <div className="flex flex-wrap items-center gap-2">
            <Badge className="bg-amber-500 text-slate-950 font-mono font-bold">
              {dict.siloIsolationBadge}
            </Badge>
            {silo.certificationsList.map((cert) => (
              <Badge
                key={cert}
                variant="outline"
                className="border-slate-700 text-slate-200 font-mono text-xs"
              >
                {cert}
              </Badge>
            ))}
          </div>

          <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight max-w-4xl">
            {silo.name}
          </h1>
          <p className="text-lg sm:text-xl text-amber-300 font-medium max-w-3xl">{silo.tagline}</p>
          <p className="text-slate-300 max-w-3xl leading-relaxed">{silo.description}</p>

          <div className="flex flex-wrap gap-2 pt-2">
            {silo.defaultIncoterms.map((inc) => (
              <span
                key={inc}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md bg-slate-900 border border-slate-800 text-xs font-mono text-cyan-300"
              >
                <Ship className="h-3.5 w-3.5" />
                {inc}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* Silo Sub-Categories Strip */}
      {categories.length > 0 && (
        <section className="py-10 bg-white border-b border-slate-200">
          <div className="container mx-auto px-4">
            <div className="text-xs font-mono uppercase tracking-wider text-slate-500 mb-4 flex items-center gap-2">
              <Layers className="h-4 w-4 text-amber-500" />
              <span>Specialist Sub-Categories in {silo.name}</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {categories.map((cat) => (
                <Link
                  key={cat.id}
                  href={`/${locale}/${silo.slug}/category/${cat.slug}`}
                  className="group p-4 rounded-xl border border-slate-200 hover:border-slate-900 bg-slate-50 hover:bg-white transition-all flex items-start justify-between gap-3"
                >
                  <div>
                    <h2 className="font-bold text-slate-900 group-hover:text-amber-600 transition-colors">
                      {cat.name}
                    </h2>
                    {cat.description && (
                      <p className="text-xs text-slate-600 mt-1 line-clamp-2">{cat.description}</p>
                    )}
                  </div>
                  <ArrowRight className="h-4 w-4 text-slate-400 group-hover:text-slate-900 flex-shrink-0 mt-1" />
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Silo Products Grid */}
      <section className="py-14">
        <div className="container mx-auto px-4">
          <div className="mb-8">
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
              Export Equipment & Lots ({products.length})
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              Add multiple items to your Container RFQ Basket for consolidated FOB / CIF proforma pricing.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {products.map((product) => (
              <B2bProductCard key={product.id} product={product} locale={locale} />
            ))}
          </div>
        </div>
      </section>

      {/* Silo-Specific Country Import Corridors */}
      {countryHubs.length > 0 && (
        <section className="py-14 bg-slate-950 text-white border-y border-slate-800">
          <div className="container mx-auto px-4 space-y-8">
            <div>
              <div className="text-xs font-mono uppercase tracking-wider text-cyan-400">
                REGIONAL IMPORT & CUSTOMS CORRIDORS
              </div>
              <h2 className="text-2xl sm:text-3xl font-extrabold mt-1">
                Country-Specific Shipping & Conformity Guides for {silo.name}
              </h2>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {countryHubs.map((hub) => (
                <Link
                  key={hub.id}
                  href={`/${locale}/${silo.slug}/export-to/${hub.country_slug}`}
                  className="p-5 rounded-xl bg-slate-900 border border-slate-800 hover:border-amber-500 transition-all space-y-3"
                >
                  <div className="flex items-center justify-between text-xs font-mono">
                    <span className="text-cyan-300">{hub.country_name}</span>
                    <span className="text-amber-400">{hub.preferred_incoterms[0]}</span>
                  </div>
                  <h3 className="font-bold text-white">{hub.title}</h3>
                  <p className="text-xs text-emerald-400 font-mono flex items-center gap-1">
                    <Anchor className="h-3.5 w-3.5" />
                    {hub.transit_time_days}
                  </p>
                  <p className="text-xs text-slate-400 line-clamp-3">{hub.tldr_summary}</p>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Silo-Specific Engineering Guides + Pillar Authority Copy + FAQs */}
      <section className="py-16 bg-white">
        <div className="container mx-auto px-4 grid grid-cols-1 lg:grid-cols-12 gap-12">
          <div className="lg:col-span-7 space-y-8">
            {silo.pillarHtml && (
              <div
                className="prose prose-slate max-w-none prose-headings:font-extrabold"
                dangerouslySetInnerHTML={{ __html: sanitizeRichHtml(silo.pillarHtml) }}
              />
            )}

            {silo.faqJson.length > 0 && (
              <div className="space-y-4 pt-6 border-t border-slate-200">
                <h2 className="text-2xl font-extrabold text-slate-900">
                  Importer & Dealership FAQs — {silo.name}
                </h2>
                <div className="space-y-3">
                  {silo.faqJson.map((faq, idx) => (
                    <div key={idx} className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                      <h3 className="font-bold text-slate-900 text-sm sm:text-base">
                        {faq.question}
                      </h3>
                      <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">{faq.answer}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="lg:col-span-5 space-y-5">
            <h3 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
              <BookOpen className="h-5 w-5 text-amber-600" />
              <span>Division Engineering Benchmarks</span>
            </h3>
            {guides.length === 0 ? (
              <p className="text-sm text-slate-500">
                Technical procurement guides for this division are updated weekly by our Export Engineering Desk.
              </p>
            ) : (
              <div className="space-y-4">
                {guides.map((g) => (
                  <Link
                    key={g.id}
                    href={`/${locale}/${silo.slug}/guides/${g.slug}`}
                    className="block p-4 rounded-xl border border-slate-200 hover:border-slate-900 transition-all space-y-2"
                  >
                    <div className="text-[11px] font-mono uppercase text-amber-600 font-bold">
                      {g.content_role || "TECHNICAL GUIDE"} · {g.read_time}
                    </div>
                    <h4 className="font-bold text-slate-900">{g.title}</h4>
                    <p className="text-xs text-slate-600 line-clamp-2">{g.excerpt}</p>
                  </Link>
                ))}
              </div>
            )}

            <div className="p-5 rounded-xl bg-slate-950 text-white space-y-3">
              <div className="flex items-center gap-2 text-amber-400 text-xs font-mono uppercase">
                <ShieldCheck className="h-4 w-4" />
                <span>OEM White-Label & SKD Consolidation</span>
              </div>
              <p className="text-sm text-slate-300 leading-relaxed">
                Need custom RAL dealership colors, localized operator decals, or mixed-factory 40ft High Cube loading?
              </p>
              <Link
                href={`/${locale}/contact`}
                className="inline-flex items-center gap-1.5 text-sm font-bold text-amber-400 hover:text-amber-300"
              >
                <span>Speak with Division Export Engineer</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
