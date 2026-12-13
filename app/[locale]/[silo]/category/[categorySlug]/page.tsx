import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getCategories, getCategory, getProducts, getSiloBySlug } from "@/lib/database";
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
import JsonLd from "@/components/seo/JsonLd";

export const revalidate = 3600;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; silo: string; categorySlug: string }>;
}): Promise<Metadata> {
  const { locale, silo: siloSlug, categorySlug } = await params;
  const loc: SupportedLocale = isValidLocale(locale) ? locale : "en";
  const category = await getCategory(categorySlug);
  if (!category) return {};

  const title = category.seo_title || `${category.name} — Turkish B2B Exporter`;
  const description =
    category.seo_description ||
    category.description ||
    `Import CE-certified ${category.name} from Turkey at FOB/CIF container prices.`;
  const alternates = buildHreflangAlternates(`/${siloSlug}/category/${category.slug}`);

  return {
    title,
    description,
    alternates: {
      canonical: `${SITE_URL}/${loc}/${siloSlug}/category/${category.slug}`,
      languages: alternates.languages,
    },
    openGraph: {
      title,
      description,
      url: `${SITE_URL}/${loc}/${siloSlug}/category/${category.slug}`,
      siteName: SITE_NAME,
      locale: LOCALE_META[loc].ogLocale,
    },
  };
}

export default async function SiloCategoryPage({
  params,
}: {
  params: Promise<{ locale: string; silo: string; categorySlug: string }>;
}) {
  const { locale, silo: siloSlug, categorySlug } = await params;
  if (!isValidLocale(locale)) notFound();

  const [silo, category] = await Promise.all([
    getSiloBySlug(siloSlug, locale),
    getCategory(categorySlug),
  ]);
  if (!silo || !category) notFound();

  const dict = getUiDictionary(locale);
  const [products, siblingCategories] = await Promise.all([
    getProducts({ siloSlug: silo.slug, categorySlug: category.slug, locale }),
    getCategories({ siloSlug: silo.slug }),
  ]);

  const breadcrumbSchema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: SITE_NAME, item: `${SITE_URL}/${locale}` },
      { "@type": "ListItem", position: 2, name: silo.name, item: `${SITE_URL}/${locale}/${silo.slug}` },
      {
        "@type": "ListItem",
        position: 3,
        name: category.name,
        item: `${SITE_URL}/${locale}/${silo.slug}/category/${category.slug}`,
      },
    ],
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <JsonLd data={breadcrumbSchema} />

      <section className="bg-slate-950 text-white py-14 border-b border-slate-800">
        <div className="container mx-auto px-4 space-y-4">
          <nav className="flex flex-wrap items-center gap-2 text-xs font-mono text-slate-400">
            <Link href={`/${locale}`} className="hover:text-amber-400">
              {dict.navHome}
            </Link>
            <span>/</span>
            <Link href={`/${locale}/${silo.slug}`} className="hover:text-amber-400">
              {silo.name}
            </Link>
            <span>/</span>
            <span className="text-amber-400">{category.name}</span>
          </nav>

          <h1 className="text-3xl sm:text-4xl font-extrabold">{category.name}</h1>
          {category.description && (
            <p className="text-slate-300 max-w-3xl leading-relaxed">{category.description}</p>
          )}

          <div className="flex flex-wrap gap-2 pt-2">
            {siblingCategories.map((sib) => (
              <Link
                key={sib.id}
                href={`/${locale}/${silo.slug}/category/${sib.slug}`}
                className={`px-3 py-1 rounded-md text-xs font-mono border transition-colors ${
                  sib.slug === category.slug
                    ? "bg-amber-500 text-slate-950 border-amber-500 font-bold"
                    : "bg-slate-900 text-slate-300 border-slate-800 hover:border-slate-600"
                }`}
              >
                {sib.name}
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="py-14">
        <div className="container mx-auto px-4">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {products.map((product) => (
              <B2bProductCard key={product.id} product={product} locale={locale} />
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
