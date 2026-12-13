import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { getBlogPostBySlug, getBlogPosts, incrementBlogViews } from "@/lib/database"
import { sanitizeRichHtml } from "@/lib/security"
import { BlogPostDetailView } from "@/components/blog-post-detail-view"
import JsonLd from "@/components/seo/JsonLd"
import {
  buildHreflangAlternates,
  isValidLocale,
  LOCALE_META,
  SITE_NAME,
  SITE_URL,
  type SupportedLocale,
} from "@/lib/site-config"

export const revalidate = 3600

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>
}): Promise<Metadata> {
  const { locale, slug } = await params
  const loc: SupportedLocale = isValidLocale(locale) ? locale : "en"
  const post = await getBlogPostBySlug(slug, loc)
  if (!post) return {}

  const siloSlug = post.silo_slug || "agricultural-machinery"
  const title = post.meta_title || post.title
  const description = post.meta_description || post.excerpt
  const alternates = buildHreflangAlternates(`/${siloSlug}/guides/${post.slug}`)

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
  }
}

export default async function LocalizedBlogPostPage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>
}) {
  const { locale, slug } = await params
  if (!isValidLocale(locale)) notFound()

  const post = await getBlogPostBySlug(slug, locale)
  if (!post) notFound()

  void incrementBlogViews(post.id)

  const relatedPosts = await getBlogPosts({
    siloSlug: post.silo_slug || undefined,
    excludeId: post.id,
    locale,
    limit: 3,
  })

  const safePost = {
    ...post,
    content: sanitizeRichHtml(post.content || ""),
  }

  const shareUrl = `${SITE_URL}/${locale}/blog/${post.slug}`
  const blogSchema = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: post.title,
    image: post.image || `${SITE_URL}/abouthero.png`,
    author: { "@type": "Person", name: post.author },
    publisher: {
      "@type": "Organization",
      name: SITE_NAME,
      logo: { "@type": "ImageObject", url: `${SITE_URL}/placeholder-logo.svg` },
    },
    datePublished: post.publish_date,
    description: post.excerpt,
  }

  return (
    <>
      <JsonLd data={blogSchema} />
      <BlogPostDetailView post={safePost} relatedPosts={relatedPosts} locale={locale} shareUrl={shareUrl} />
    </>
  )
}
