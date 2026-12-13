import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Search } from "lucide-react";
import { getCategories, getProducts, getSilos } from "@/lib/database";
import {
  buildHreflangAlternates,
  isValidLocale,
  LOCALE_META,
  SITE_NAME,
  SITE_URL,
  type SupportedLocale,
} from "@/lib/site-config";
import { getUiDictionary } from "@/lib/i18n";
import { B2bProductCard } from "@/components/b2b/b2b-product-card";
import { Badge } from "@/components/ui/badge";

export const revalidate = 1800;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const loc: SupportedLocale = isValidLocale(locale) ? locale : "en";
  const alternates = buildHreflangAlternates("/products");
  const title = "Turkish B2B Export Equipment & Agro-Commodity Catalog";
  const description =
    "Browse all CE & ISO 9001 certified Turkish agricultural machinery, TMR feed mixers, processing plants, stone saws, and bulk food commodities with FOB/CIF container specs.";

  return {
    title,
    description,
    alternates: {
      canonical: `${SITE_URL}/${loc}/products`,
      languages: alternates.languages,
    },
    openGraph: {
      title,
      description,
      url: `${SITE_URL}/${loc}/products`,
      siteName: SITE_NAME,
      locale: LOCALE_META[loc].ogLocale,
    },
  };
}

export default async function LocalizedProductsCatalogPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ silo?: string; category?: string; search?: string }>;
}) {
  const { locale } = await params;
  if (!isValidLocale(locale)) notFound();

  const sp = await searchParams;
  const activeSilo = sp.silo || undefined;
  const activeCategory = sp.category && sp.category !== "all" ? sp.category : undefined;
  const searchQuery = sp.search || undefined;

  const dict = getUiDictionary(locale);
  const [silos, categories, products] = await Promise.all([
    getSilos(locale),
    getCategories({ siloSlug: activeSilo }),
    getProducts({
      siloSlug: activeSilo,
      category: activeCategory,
      search: searchQuery,
      locale,
    }),
  ]);

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Header */}
      <section className="bg-slate-950 text-white py-14 border-b border-slate-800">
        <div className="container mx-auto px-4 space-y-6">
          <div className="max-w-3xl space-y-3">
            <Badge className="bg-amber-500 text-slate-950 font-mono font-bold">
              SSR CRAWLABLE EXPORT CATALOG · {products.length} ITEMS
            </Badge>
            <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight">
              Turkish B2B Machinery & Commodity Export Catalog
            </h1>
            <p className="text-slate-300 text-base leading-relaxed">
              Filter by specialist industry division or search by 8-digit HS Code, capacity, or equipment type. Add multiple items to your Container RFQ Basket.
            </p>
          </div>

          {/* Crawlable SSR Search & Silo Tabs */}
          <form
            action={`/${locale}/products`}
            method="GET"
            className="flex flex-col sm:flex-row gap-3 max-w-2xl"
          >
            {activeSilo && <input type="hidden" name="silo" value={activeSilo} />}
            <div className="relative flex-1">
              <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                name="search"
                defaultValue={searchQuery || ""}
                placeholder="Search by machine, HS Code (e.g. 8436.10), or specification..."
                className="w-full h-11 pl-10 pr-4 rounded-lg bg-slate-900 border border-slate-700 text-white text-sm focus:outline-none focus:border-amber-400"
              />
            </div>
            <button
              type="submit"
              className="h-11 px-6 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm transition-colors"
            >
              Filter Catalog
            </button>
          </form>

          {/* Crawlable Silo Division Links */}
          <div className="flex flex-wrap gap-2 pt-1">
            <Link
              href={`/${locale}/products`}
              className={`px-3.5 py-1.5 rounded-md text-xs font-mono border transition-colors ${
                !activeSilo
                  ? "bg-amber-500 text-slate-950 border-amber-500 font-bold"
                  : "bg-slate-900 text-slate-300 border-slate-800 hover:border-slate-600"
              }`}
            >
              All Divisions
            </Link>
            {silos.map((s) => (
              <Link
                key={s.slug}
                href={`/${locale}/products?silo=${s.slug}`}
                className={`px-3.5 py-1.5 rounded-md text-xs font-mono border transition-colors ${
                  activeSilo === s.slug
                    ? "bg-amber-500 text-slate-950 border-amber-500 font-bold"
                    : "bg-slate-900 text-slate-300 border-slate-800 hover:border-slate-600"
                }`}
              >
                {s.isPrimaryLocomotive ? `★ ${s.name}` : s.name}
              </Link>
            ))}
          </div>

          {categories.length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {categories.map((cat) => (
                <Link
                  key={cat.id}
                  href={`/${locale}/${cat.silo_slug || "agricultural-machinery"}/category/${cat.slug}`}
                  className="px-2.5 py-1 rounded bg-slate-900/70 hover:bg-slate-800 text-slate-300 text-[11px] font-mono border border-slate-800"
                >
                  {cat.name}
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* SSR Products Grid — Always shows all active products by default! */}
      <section className="py-14">
        <div className="container mx-auto px-4">
          {products.length === 0 ? (
            <div className="text-center py-16 bg-white rounded-2xl border border-slate-200 space-y-3">
              <p className="text-lg font-bold text-slate-800">No matching export items found.</p>
              <Link
                href={`/${locale}/products`}
                className="inline-block text-sm font-semibold text-amber-600 hover:underline"
              >
                Reset filters and view all container-ready equipment
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {products.map((product) => (
                <B2bProductCard key={product.id} product={product} locale={locale} />
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
