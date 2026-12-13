import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { ArrowRight, BookOpen, Calendar, Clock, ShieldCheck } from "lucide-react";
import {
  getBlogPostBySlug,
  getBlogPosts,
  getProducts,
  incrementBlogViews,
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
  params: Promise<{ locale: string; silo: string; slug: string }>;
}): Promise<Metadata> {
  const { locale, silo, slug } = await params;
  const loc: SupportedLocale = isValidLocale(locale) ? locale : "en";
  const post = await getBlogPostBySlug(slug, loc);
  if (!post) return {};

  const siloSlug = post.silo_slug || silo;
  const title = post.meta_title || post.title;
  const description = post.meta_description || post.tldr_summary || post.excerpt;
  const alternates = buildHreflangAlternates(`/${siloSlug}/guides/${post.slug}`);

  return {
    title,
    description,
    alternates: {
      canonical: `${SITE_URL}/${loc}/${siloSlug}/guides/${post.slug}`,
      languages: alternates.languages,
    },
    openGraph: {
      title,
      description,
      url: `${SITE_URL}/${loc}/${siloSlug}/guides/${post.slug}`,
      siteName: SITE_NAME,
      locale: LOCALE_META[loc].ogLocale,
      type: "article",
      publishedTime: post.publish_date,
    },
  };
}

export default async function SiloEngineeringGuidePage({
  params,
}: {
  params: Promise<{ locale: string; silo: string; slug: string }>;
}) {
  const { locale, silo: requestedSilo, slug } = await params;
  if (!isValidLocale(locale)) notFound();

  const post = await getBlogPostBySlug(slug, locale);
  if (!post) notFound();

  const actualSilo = post.silo_slug || "agricultural-machinery";
  if (actualSilo !== requestedSilo) {
    permanentRedirect(`/${locale}/${actualSilo}/guides/${post.slug}`);
  }

  void incrementBlogViews(post.id);

  const dict = getUiDictionary(locale);
  const [siloProducts, siblingGuides] = await Promise.all([
    getProducts({ siloSlug: actualSilo, locale, limit: 3 }),
    getBlogPosts({ siloSlug: actualSilo, excludeId: post.id, locale, limit: 3 }),
  ]);

  const articleUrl = `${SITE_URL}/${locale}/${actualSilo}/guides/${post.slug}`;
  const schemas: Array<Record<string, unknown>> = [
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: SITE_NAME, item: `${SITE_URL}/${locale}` },
        {
          "@type": "ListItem",
          position: 2,
          name: post.silo_name || actualSilo,
          item: `${SITE_URL}/${locale}/${actualSilo}`,
        },
        { "@type": "ListItem", position: 3, name: post.title, item: articleUrl },
      ],
    },
    {
      "@context": "https://schema.org",
      "@type": "TechArticle",
      headline: post.title,
      description: post.meta_description || post.tldr_summary || post.excerpt,
      datePublished: post.publish_date,
      dateModified: post.updated_at,
      author: {
        "@type": "Organization",
        name: post.author,
      },
      publisher: {
        "@type": "Organization",
        name: SITE_NAME,
        url: SITE_URL,
      },
      mainEntityOfPage: articleUrl,
    },
  ];

  if (post.faq_json && post.faq_json.length > 0) {
    schemas.push({
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: post.faq_json.map((f) => ({
        "@type": "Question",
        name: f.question,
        acceptedAnswer: { "@type": "Answer", text: f.answer },
      })),
    });
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <JsonLd data={schemas} />

      <article>
        {/* Header */}
        <header className="bg-slate-950 text-white py-14 border-b border-slate-800">
          <div className="container mx-auto px-4 max-w-4xl space-y-5">
            <nav className="flex flex-wrap items-center gap-2 text-xs font-mono text-slate-400">
              <Link href={`/${locale}`} className="hover:text-amber-400">
                {dict.navHome}
              </Link>
              <span>/</span>
              <Link href={`/${locale}/${actualSilo}`} className="hover:text-amber-400">
                {post.silo_name || actualSilo}
              </Link>
              <span>/</span>
              <span className="text-amber-400 truncate max-w-xs">{post.title}</span>
            </nav>

            <div className="flex flex-wrap items-center gap-2">
              <Badge className="bg-amber-500 text-slate-950 font-mono font-bold">
                {post.content_role || "ENGINEERING GUIDE"}
              </Badge>
              <Badge variant="outline" className="border-slate-700 text-slate-300 font-mono">
                {post.category}
              </Badge>
            </div>

            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold leading-tight">
              {post.title}
            </h1>

            <div className="flex flex-wrap items-center gap-5 text-xs font-mono text-slate-400 pt-1">
              <span className="flex items-center gap-1.5 text-slate-200">
                <ShieldCheck className="h-4 w-4 text-amber-400" />
                {post.author} ({post.author_role})
              </span>
              <span className="flex items-center gap-1">
                <Calendar className="h-3.5 w-3.5" />
                {new Date(post.publish_date).toISOString().split("T")[0]}
              </span>
              <span className="flex items-center gap-1">
                <Clock className="h-3.5 w-3.5" />
                {post.read_time}
              </span>
            </div>

            {/* GEO 60-Word Direct Technical Summary */}
            {post.tldr_summary && (
              <div className="p-5 rounded-xl bg-slate-900 border-l-4 border-amber-500 text-slate-200 text-sm sm:text-base leading-relaxed mt-4">
                <div className="text-xs font-mono uppercase text-amber-400 font-bold mb-1">
                  {dict.tldrGeoLabel}
                </div>
                {post.tldr_summary}
              </div>
            )}
          </div>
        </header>

        {/* Body */}
        <div className="container mx-auto px-4 py-12 max-w-4xl space-y-10">
          <Card className="border-slate-200 bg-white">
            <CardContent className="p-6 sm:p-10">
              <div
                className="prose prose-slate prose-lg max-w-none prose-headings:font-extrabold prose-table:text-sm prose-th:bg-slate-900 prose-th:text-white prose-th:p-3 prose-td:p-3 prose-td:border"
                dangerouslySetInnerHTML={{ __html: sanitizeRichHtml(post.content) }}
              />
            </CardContent>
          </Card>

          {/* FAQs */}
          {post.faq_json && post.faq_json.length > 0 && (
            <Card className="border-slate-200 bg-white">
              <CardContent className="p-6 sm:p-8 space-y-4">
                <h2 className="text-2xl font-extrabold text-slate-900">
                  Procurement & Technical FAQs
                </h2>
                <div className="space-y-3">
                  {post.faq_json.map((f, idx) => (
                    <div key={idx} className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                      <h3 className="font-bold text-slate-900 text-sm sm:text-base">
                        {f.question}
                      </h3>
                      <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">{f.answer}</p>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Sibling Guides in Same Silo */}
          {siblingGuides.length > 0 && (
            <div className="space-y-4">
              <h3 className="text-xl font-extrabold text-slate-900 flex items-center gap-2">
                <BookOpen className="h-5 w-5 text-amber-600" />
                <span>Related Engineering Guides in {post.silo_name}</span>
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {siblingGuides.map((g) => (
                  <Link
                    key={g.id}
                    href={`/${locale}/${actualSilo}/guides/${g.slug}`}
                    className="p-4 rounded-xl bg-white border border-slate-200 hover:border-slate-900 transition-all"
                  >
                    <div className="text-xs font-mono text-amber-600">{g.read_time}</div>
                    <div className="font-bold text-slate-900 mt-1">{g.title}</div>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>
      </article>

      {/* Container-Ready Shoppable Equipment from THIS Silo */}
      {siloProducts.length > 0 && (
        <section className="py-14 bg-white border-t border-slate-200">
          <div className="container mx-auto px-4 space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="text-2xl font-extrabold text-slate-900">
                Request FOB / CIF Quotation for {post.silo_name}
              </h2>
              <Link
                href={`/${locale}/${actualSilo}`}
                className="text-sm font-bold text-amber-600 hover:underline inline-flex items-center gap-1"
              >
                <span>Enter Division</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {siloProducts.map((product) => (
                <B2bProductCard key={product.id} product={product} locale={locale} />
              ))}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
