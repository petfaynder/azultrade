import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowRight,
  Ship,
  ShieldCheck,
  Tractor,
  Wheat,
  Factory,
  HardHat,
  Anchor,
  FileCode2,
  CheckCircle2,
  MessageCircle,
  BookOpen,
} from "lucide-react";
import {
  getBlogPosts,
  getCompanySettings,
  getCountryTradeHubs,
  getProducts,
  getSilos,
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
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { B2bProductCard } from "@/components/b2b/b2b-product-card";
import JsonLd from "@/components/seo/JsonLd";

export const revalidate = 3600;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const loc: SupportedLocale = isValidLocale(locale) ? locale : "en";
  const dict = getUiDictionary(loc);
  const alternates = buildHreflangAlternates("/");

  const title = `${SITE_NAME} — ${dict.heroTitleHighlight} (${LOCALE_META[loc].label})`;
  const description = dict.heroSubtitle;

  return {
    title,
    description,
    alternates: {
      canonical: `${SITE_URL}/${loc}`,
      languages: alternates.languages,
    },
    openGraph: {
      title,
      description,
      url: `${SITE_URL}/${loc}`,
      siteName: SITE_NAME,
      locale: LOCALE_META[loc].ogLocale,
      type: "website",
    },
  };
}

function SiloIcon({ name }: { name: string }) {
  if (name === "Wheat") return <Wheat className="h-6 w-6" />;
  if (name === "Factory") return <Factory className="h-6 w-6" />;
  if (name === "HardHat") return <HardHat className="h-6 w-6" />;
  return <Tractor className="h-6 w-6" />;
}

export default async function LocalizedHomePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isValidLocale(locale)) notFound();

  const dict = getUiDictionary(locale);
  const [company, silos, agriFeatured, allProducts, countryHubs, latestGuides] = await Promise.all([
    getCompanySettings(),
    getSilos(locale),
    getProducts({ siloSlug: "agricultural-machinery", limit: 3, locale }),
    getProducts({ limit: 6, locale }),
    getCountryTradeHubs({ siloSlug: "agricultural-machinery" }),
    getBlogPosts({ limit: 3, locale }),
  ]);

  const showcaseProducts =
    agriFeatured.length >= 3
      ? [...agriFeatured, ...allProducts.filter((p) => p.silo_slug !== "agricultural-machinery").slice(0, 3)]
      : allProducts.slice(0, 6);

  const whatsappUrl = `https://wa.me/${company.whatsappE164}?text=${encodeURIComponent(
    "Hello Azul Global Trade Export Engineering Desk, we would like to request a 40ft container FOB/CIF proforma quotation."
  )}`;

  const itemListSchema = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: "Azul Global Trade Specialist Export Verticals",
    itemListElement: silos.map((s, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      name: s.name,
      url: `${SITE_URL}/${locale}/${s.slug}`,
      description: s.description,
    })),
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <JsonLd data={itemListSchema} />

      {/* 1. INDUSTRIAL B2B HERO */}
      <section className="relative bg-slate-950 text-white overflow-hidden border-b border-slate-800">
        <div
          className="absolute inset-0 opacity-20 pointer-events-none"
          style={{
            backgroundImage:
              "radial-gradient(circle at 20% 20%, rgba(245, 158, 11, 0.35), transparent 45%), radial-gradient(circle at 80% 70%, rgba(6, 182, 212, 0.25), transparent 45%)",
          }}
        />
        <div className="relative container mx-auto px-4 py-16 lg:py-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            <div className="lg:col-span-7 space-y-6">
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-amber-500/15 border border-amber-500/40 text-amber-300 text-xs font-mono uppercase tracking-wider">
                <Ship className="h-3.5 w-3.5" />
                <span>{dict.heroBadge}</span>
              </div>

              <h1 className="text-3xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight leading-[1.1]">
                {dict.heroTitlePart1}{" "}
                <span className="text-amber-400">{dict.heroTitleHighlight}</span>{" "}
                <span className="block text-slate-200 text-2xl sm:text-4xl mt-3 font-bold">
                  {dict.heroTitlePart2}
                </span>
              </h1>

              <p className="text-base sm:text-lg text-slate-300 leading-relaxed max-w-2xl">
                {dict.heroSubtitle}
              </p>

              <div className="flex flex-col sm:flex-row gap-3.5 pt-2">
                <Link
                  href={`/${locale}/agricultural-machinery`}
                  className="inline-flex items-center justify-center rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold px-6 py-4 text-base shadow-lg shadow-amber-500/20 transition-colors"
                >
                  <Tractor className="h-5 w-5 mr-2" />
                  {dict.ctaExploreAgri}
                  <ArrowRight className="h-5 w-5 ml-2" />
                </Link>
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center rounded-lg border border-slate-700 bg-slate-900/90 hover:bg-slate-800 text-white font-semibold px-6 py-4 text-base transition-colors"
                >
                  <MessageCircle className="h-5 w-5 mr-2 text-emerald-400" />
                  {dict.ctaBuildContainerRfq}
                </a>
              </div>

              {/* Verified Trade Metrics */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-6 border-t border-slate-800/80">
                <div>
                  <div className="text-2xl font-black font-mono text-amber-400">
                    {company.countriesServedCount}
                  </div>
                  <div className="text-xs text-slate-400 mt-0.5">{dict.statCountries}</div>
                </div>
                <div>
                  <div className="text-2xl font-black font-mono text-white">
                    {company.verifiedFactoriesCount}
                  </div>
                  <div className="text-xs text-slate-400 mt-0.5">{dict.statFactories}</div>
                </div>
                <div>
                  <div className="text-2xl font-black font-mono text-emerald-400">
                    {company.containerLoadingsAccuracy}
                  </div>
                  <div className="text-xs text-slate-400 mt-0.5">{dict.statCertifications}</div>
                </div>
                <div>
                  <div className="text-xl font-black font-mono text-cyan-400">FOB / CIF</div>
                  <div className="text-xs text-slate-400 mt-0.5">{dict.statTransit}</div>
                </div>
              </div>
            </div>

            {/* Right Column: Live Container Consolidation Blueprint Card */}
            <div className="lg:col-span-5">
              <div className="rounded-2xl bg-slate-900/95 border border-slate-800 p-6 shadow-2xl space-y-5">
                <div className="flex items-center justify-between border-b border-slate-800 pb-4">
                  <div>
                    <div className="text-[11px] font-mono uppercase text-amber-400">
                      40&apos; High Cube SKD Consolidation Blueprint
                    </div>
                    <h2 className="text-lg font-bold text-white mt-0.5">
                      Sample Mixed Dealership Container
                    </h2>
                  </div>
                  <Badge className="bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 font-mono">
                    1 × Bill of Lading
                  </Badge>
                </div>

                <div className="space-y-3 text-sm">
                  <div className="p-3 rounded-lg bg-slate-950 border border-slate-800 flex items-center justify-between">
                    <div>
                      <div className="font-semibold text-white">1 × 12m³ Twin-Auger TMR Mixer</div>
                      <div className="text-xs font-mono text-slate-400">HS 8436.10 · SKD Cradle</div>
                    </div>
                    <span className="font-mono text-xs text-amber-300">52% Vol</span>
                  </div>
                  <div className="p-3 rounded-lg bg-slate-950 border border-slate-800 flex items-center justify-between">
                    <div>
                      <div className="font-semibold text-white">3 × 28-Blade Boron Disc Harrows</div>
                      <div className="text-xs font-mono text-slate-400">HS 8432.21 · Stacked Frames</div>
                    </div>
                    <span className="font-mono text-xs text-amber-300">34% Vol</span>
                  </div>
                  <div className="p-3 rounded-lg bg-slate-950 border border-slate-800 flex items-center justify-between">
                    <div>
                      <div className="font-semibold text-white">1-Year OEM Fast-Wear Spare Parts Kit</div>
                      <div className="text-xs font-mono text-slate-400">Hardox Knives, Seals & PTO Bolts</div>
                    </div>
                    <span className="font-mono text-xs text-emerald-400">14% Vol</span>
                  </div>
                </div>

                <div className="rounded-lg bg-amber-500/10 border border-amber-500/30 p-3.5 text-xs text-amber-200 space-y-1.5">
                  <div className="font-bold flex items-center gap-1.5 text-amber-300">
                    <ShieldCheck className="h-4 w-4" />
                    Single Exporter Dossier Advantage
                  </div>
                  <p className="text-slate-300 leading-relaxed">
                    Instead of paying 3 separate Turkish factories, 3 customs broker fees, and LCL freight penalties, you receive one EUR.1 / Certificate of Origin, unified SGS/PVoC inspection, and 100% container cube utilization.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. MULTI-VERTICAL ISOLATED SILO HUBS (AGRICULTURAL MACHINERY = PRIMARY LOCOMOTIVE) */}
      <section className="py-16 lg:py-20 bg-white border-b border-slate-200">
        <div className="container mx-auto px-4">
          <div className="max-w-3xl mb-12">
            <div className="text-xs font-mono uppercase tracking-widest text-amber-600 font-bold mb-2">
              {dict.verticalsSectionBadge}
            </div>
            <h2 className="text-3xl lg:text-4xl font-extrabold text-slate-900 tracking-tight">
              {dict.verticalsSectionTitle}
            </h2>
            <p className="text-slate-600 mt-3 text-base leading-relaxed">
              {dict.verticalsSectionDesc}
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {silos.map((silo) => {
              const isPrimary = silo.isPrimaryLocomotive;
              return (
                <Link
                  key={silo.slug}
                  href={`/${locale}/${silo.slug}`}
                  className={
                    isPrimary
                      ? "lg:col-span-12 group rounded-2xl bg-slate-950 text-white p-8 border-2 border-amber-500/70 hover:border-amber-400 shadow-xl transition-all"
                      : "lg:col-span-4 group rounded-2xl bg-slate-50 hover:bg-white p-6 border border-slate-200 hover:border-slate-900 hover:shadow-lg transition-all flex flex-col justify-between"
                  }
                >
                  <div className="space-y-4">
                    <div className="flex items-center justify-between gap-3">
                      <div
                        className={
                          isPrimary
                            ? "w-12 h-12 rounded-xl bg-amber-500 text-slate-950 flex items-center justify-center"
                            : "w-11 h-11 rounded-xl bg-slate-900 text-amber-400 flex items-center justify-center"
                        }
                      >
                        <SiloIcon name={silo.iconName} />
                      </div>
                      {isPrimary ? (
                        <Badge className="bg-amber-500 text-slate-950 font-extrabold uppercase font-mono text-xs">
                          ★ {dict.locomotiveBadge}
                        </Badge>
                      ) : (
                        <Badge variant="outline" className="font-mono text-xs border-slate-300 text-slate-600">
                          {silo.certificationsList[0]}
                        </Badge>
                      )}
                    </div>

                    <div>
                      <h3
                        className={
                          isPrimary
                            ? "text-2xl sm:text-3xl font-extrabold text-white group-hover:text-amber-400 transition-colors"
                            : "text-xl font-bold text-slate-900 group-hover:text-amber-600 transition-colors"
                        }
                      >
                        {silo.name}
                      </h3>
                      <p
                        className={
                          isPrimary
                            ? "text-amber-300 font-medium text-sm sm:text-base mt-1"
                            : "text-slate-700 font-medium text-xs mt-1"
                        }
                      >
                        {silo.tagline}
                      </p>
                    </div>

                    <p
                      className={
                        isPrimary
                          ? "text-slate-300 text-sm sm:text-base max-w-4xl leading-relaxed"
                          : "text-slate-600 text-sm leading-relaxed"
                      }
                    >
                      {silo.description}
                    </p>

                    <div className="flex flex-wrap gap-2 pt-1">
                      {silo.defaultIncoterms.slice(0, 3).map((inc) => (
                        <span
                          key={inc}
                          className={
                            isPrimary
                              ? "text-xs font-mono px-2.5 py-1 rounded bg-slate-900 text-slate-300 border border-slate-800"
                              : "text-[11px] font-mono px-2 py-0.5 rounded bg-white text-slate-600 border border-slate-200"
                          }
                        >
                          {inc}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div
                    className={
                      isPrimary
                        ? "mt-6 pt-5 border-t border-slate-800 flex items-center justify-between text-amber-400 font-bold text-sm"
                        : "mt-6 pt-4 border-t border-slate-200/80 flex items-center justify-between text-slate-900 font-semibold text-sm"
                    }
                  >
                    <span>{dict.exploreVerticalBtn}</span>
                    <ArrowRight className="h-4 w-4 group-hover:translate-x-1 transition-transform" />
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* 3. CONTAINER-READY B2B MACHINERY & EXPORT LOTS */}
      <section className="py-16 lg:py-20 bg-slate-50">
        <div className="container mx-auto px-4">
          <div className="flex flex-col md:flex-row md:items-end justify-between mb-10 gap-4">
            <div>
              <div className="text-xs font-mono uppercase tracking-widest text-amber-600 font-bold mb-1.5">
                VERIFIED HS CODES & 40&apos; HC LOADING SPECS
              </div>
              <h2 className="text-3xl font-extrabold text-slate-900">{dict.featuredAgriTitle}</h2>
              <p className="text-slate-600 mt-2 max-w-2xl text-sm sm:text-base">
                {dict.featuredAgriDesc}
              </p>
            </div>
            <Link
              href={`/${locale}/products`}
              className="inline-flex items-center gap-2 text-sm font-bold text-slate-900 hover:text-amber-600"
            >
              <span>View Full Multi-Silo Catalog</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {showcaseProducts.map((product) => (
              <B2bProductCard key={product.id} product={product} locale={locale} />
            ))}
          </div>
        </div>
      </section>

      {/* 4. REGIONAL SEA-FREIGHT, TIR & CUSTOMS CORRIDORS (PROGRAMMATIC COUNTRY HUBS) */}
      {countryHubs.length > 0 && (
        <section className="py-16 bg-slate-950 text-white border-y border-slate-800">
          <div className="container mx-auto px-4">
            <div className="max-w-3xl mb-10">
              <div className="text-xs font-mono uppercase tracking-widest text-cyan-400 font-bold mb-2">
                COUNTRY-SPECIFIC CUSTOMS, PVoC & FREIGHT GUIDES
              </div>
              <h2 className="text-3xl font-extrabold">{dict.countryHubsTitle}</h2>
              <p className="text-slate-400 mt-2 text-sm sm:text-base">{dict.countryHubsDesc}</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {countryHubs.map((hub) => (
                <Link
                  key={hub.id}
                  href={`/${locale}/${hub.silo_slug}/export-to/${hub.country_slug}`}
                  className="group rounded-xl bg-slate-900 border border-slate-800 hover:border-amber-500/70 p-6 transition-all flex flex-col justify-between space-y-4"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <Badge className="bg-cyan-500/15 text-cyan-300 border border-cyan-500/30 font-mono text-xs">
                        {hub.region_label}
                      </Badge>
                      <span className="text-xs font-mono text-amber-400">
                        {hub.preferred_incoterms[0]}
                      </span>
                    </div>
                    <h3 className="text-lg font-bold text-white group-hover:text-amber-400 transition-colors">
                      {hub.title}
                    </h3>
                    <p className="text-xs font-mono text-emerald-400 flex items-center gap-1.5">
                      <Anchor className="h-3.5 w-3.5" />
                      {hub.transit_time_days}
                    </p>
                    <p className="text-sm text-slate-400 line-clamp-3 leading-relaxed">
                      {hub.tldr_summary}
                    </p>
                  </div>
                  <div className="pt-3 border-t border-slate-800 flex items-center justify-between text-xs font-semibold text-amber-300">
                    <span>Read Customs & Container Guide</span>
                    <ArrowRight className="h-4 w-4 group-hover:translate-x-1 transition-transform" />
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 5. SILO-ISOLATED ENGINEERING & PROCUREMENT BENCHMARKS */}
      {latestGuides.length > 0 && (
        <section className="py-16 lg:py-20 bg-white">
          <div className="container mx-auto px-4">
            <div className="flex flex-col md:flex-row md:items-end justify-between mb-10 gap-4">
              <div>
                <div className="text-xs font-mono uppercase tracking-widest text-amber-600 font-bold mb-1.5">
                  B2B ENGINEERING & TCO ANALYSIS
                </div>
                <h2 className="text-3xl font-extrabold text-slate-900">{dict.guidesSectionTitle}</h2>
                <p className="text-slate-600 mt-2 max-w-2xl text-sm sm:text-base">
                  {dict.guidesSectionDesc}
                </p>
              </div>
              <Link
                href={`/${locale}/blog`}
                className="inline-flex items-center gap-2 text-sm font-bold text-slate-900 hover:text-amber-600"
              >
                <span>All Engineering Guides</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {latestGuides.map((post) => (
                <Card key={post.id} className="border-slate-200 hover:border-slate-900 transition-all">
                  <CardContent className="p-6 space-y-4">
                    <div className="flex items-center justify-between gap-2">
                      <Badge variant="secondary" className="font-mono text-xs">
                        {post.silo_name || post.category}
                      </Badge>
                      <span className="text-xs font-mono text-slate-500">{post.read_time}</span>
                    </div>
                    <Link
                      href={`/${locale}/${post.silo_slug || "agricultural-machinery"}/guides/${post.slug}`}
                    >
                      <h3 className="text-xl font-bold text-slate-900 hover:text-amber-600 transition-colors">
                        {post.title}
                      </h3>
                    </Link>
                    {post.tldr_summary && (
                      <div className="p-3.5 rounded-lg bg-slate-50 border-l-4 border-amber-500 text-xs text-slate-700 leading-relaxed">
                        <span className="font-bold text-slate-900 block mb-1 font-mono uppercase">
                          TL;DR Engineering Verdict:
                        </span>
                        {post.tldr_summary}
                      </div>
                    )}
                    <div className="pt-2">
                      <Link
                        href={`/${locale}/${post.silo_slug || "agricultural-machinery"}/guides/${post.slug}`}
                        className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-900 hover:text-amber-600"
                      >
                        <BookOpen className="h-4 w-4" />
                        <span>Read Full Technical Benchmark</span>
                        <ArrowRight className="h-4 w-4" />
                      </Link>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
