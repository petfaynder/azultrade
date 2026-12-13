import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { getBlogPosts } from "@/lib/database"
import { BlogCatalogClient } from "@/components/blog-catalog-client"
import {
  buildHreflangAlternates,
  isValidLocale,
  LOCALE_META,
  SITE_NAME,
  SITE_URL,
  type SupportedLocale,
} from "@/lib/site-config"

export const revalidate = 1800

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>
}): Promise<Metadata> {
  const { locale } = await params
  const loc: SupportedLocale = isValidLocale(locale) ? locale : "en"
  const alternates = buildHreflangAlternates("/blog")
  const title = "Industry Insights & Expert Knowledge"
  const description =
    "Stay updated with the latest trends, insights, and expert knowledge from Turkey's leading export and manufacturing industries."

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
  }
}

export default async function BlogPage({
  params,
}: {
  params: Promise<{ locale: string }>
}) {
  const { locale } = await params
  if (!isValidLocale(locale)) notFound()

  const posts = await getBlogPosts({ locale })
  return <BlogCatalogClient initialPosts={posts} locale={locale} />
}
