import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, BookOpen } from "lucide-react";
import { getBlogPosts, getSilos } from "@/lib/database";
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

export const revalidate = 1800;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const loc: SupportedLocale = isValidLocale(locale) ? locale : "en";
  const alternates = buildHreflangAlternates("/blog");
  const title = "B2B Export Engineering Guides, PTO Sizing & Customs Benchmarks";
  const description =
    "Technical procurement guides for importers and agricultural machinery dealers: TMR feed mixer sizing, Boron steel benchmarks, FOB/CIF container loading, and customs duties.";

  return {
    title,
    description,
    alternates: {
      canonical: `${SITE_URL}/${loc}/blog`,
      languages: alternates.languages,
    },
    openGraph: {
      title,
      description,
      url: `${SITE_URL}/${loc}/blog`,
      siteName: SITE_NAME,
      locale: LOCALE_META[loc].ogLocale,
    },
  };
}

export default async function LocalizedGuidesIndexPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ silo?: string }>;
}) {
  const { locale } = await params;
  if (!isValidLocale(locale)) notFound();
  const sp = await searchParams;

  const [silos, posts] = await Promise.all([
    getSilos(locale),
    getBlogPosts({ siloSlug: sp.silo || undefined, locale }),
  ]);

  return (
    <div className="min-h-screen bg-slate-50">
      <section className="bg-slate-950 text-white py-14 border-b border-slate-800">
        <div className="container mx-auto px-4 space-y-5">
          <Badge className="bg-amber-500 text-slate-950 font-mono font-bold">
            EXPORT ENGINEERING & IMPORT INTELLIGENCE
          </Badge>
          <h1 className="text-3xl sm:text-5xl font-extrabold max-w-4xl">
            Technical Procurement Guides & Container Freight Benchmarks
          </h1>
          <p className="text-slate-300 max-w-3xl">
            Written for agricultural equipment dealerships, livestock operations directors, and B2B commodity importers.
          </p>

          <div className="flex flex-wrap gap-2 pt-2">
            <Link
              href={`/${locale}/blog`}
              className={`px-3 py-1.5 rounded-md text-xs font-mono border ${
                !sp.silo
                  ? "bg-amber-500 text-slate-950 border-amber-500 font-bold"
                  : "bg-slate-900 text-slate-300 border-slate-800"
              }`}
            >
              All Divisions
            </Link>
            {silos.map((s) => (
              <Link
                key={s.slug}
                href={`/${locale}/blog?silo=${s.slug}`}
                className={`px-3 py-1.5 rounded-md text-xs font-mono border ${
                  sp.silo === s.slug
                    ? "bg-amber-500 text-slate-950 border-amber-500 font-bold"
                    : "bg-slate-900 text-slate-300 border-slate-800"
                }`}
              >
                {s.name}
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="py-14">
        <div className="container mx-auto px-4 grid grid-cols-1 md:grid-cols-2 gap-6">
          {posts.map((post) => {
            const href = `/${locale}/${post.silo_slug || "agricultural-machinery"}/guides/${post.slug}`;
            return (
              <Card key={post.id} className="border-slate-200 bg-white hover:border-slate-900 transition-all">
                <CardContent className="p-6 space-y-4">
                  <div className="flex items-center justify-between text-xs font-mono">
                    <span className="text-amber-600 font-bold">
                      {post.silo_name} · {post.content_role || "GUIDE"}
                    </span>
                    <span className="text-slate-500">{post.read_time}</span>
                  </div>
                  <Link href={href}>
                    <h2 className="text-xl font-extrabold text-slate-900 hover:text-amber-600 transition-colors">
                      {post.title}
                    </h2>
                  </Link>
                  {post.tldr_summary ? (
                    <p className="text-xs text-slate-700 bg-slate-50 border-l-4 border-amber-500 p-3 rounded">
                      {post.tldr_summary}
                    </p>
                  ) : (
                    <p className="text-sm text-slate-600">{post.excerpt}</p>
                  )}
                  <Link
                    href={href}
                    className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-900 hover:text-amber-600"
                  >
                    <BookOpen className="h-4 w-4" />
                    <span>Read Engineering Guide</span>
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </section>
    </div>
  );
}
