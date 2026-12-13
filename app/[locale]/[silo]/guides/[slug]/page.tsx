import type { Metadata } from "next"
import { notFound, permanentRedirect } from "next/navigation"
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
  params: Promise<{ locale: string; silo: string; slug: string }>
}): Promise<Metadata> {
  const { locale, silo, slug } = await params
  const loc: SupportedLocale = isValidLocale(locale) ? locale : "en"
  const post = await getBlogPostBySlug(slug, loc)
  if (!post) return {}

  const siloSlug = post.silo_slug || silo
  const title = post.meta_title || post.title
  const description = post.meta_description || post.tldr_summary || post.excerpt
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

export default async function SiloEngineeringGuidePage({
  params,
}: {
  params: Promise<{ locale: string; silo: string; slug: string }>
}) {
  const { locale, silo: requestedSilo, slug } = await params
  if (!isValidLocale(locale)) notFound()

  const post = await getBlogPostBySlug(slug, locale)
  if (!post) notFound()

  const actualSilo = post.silo_slug || "agricultural-machinery"
  if (actualSilo !== requestedSilo) {
    permanentRedirect(`/${locale}/${actualSilo}/guides/${post.slug}`)
  }

  void incrementBlogViews(post.id)

  const relatedPosts = await getBlogPosts({
    siloSlug: actualSilo,
    excludeId: post.id,
    locale,
    limit: 3,
  })

  const safePost = {
    ...post,
    content: sanitizeRichHtml(post.content || ""),
  }

  const shareUrl = `${SITE_URL}/${locale}/${actualSilo}/guides/${post.slug}`
  const schemas: Array<Record<string, unknown>> = [
    {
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
      description: post.tldr_summary || post.excerpt,
    },
    ...(post.faq_json && post.faq_json.length > 0
      ? [
          {
            "@context": "https://schema.org",
            "@type": "FAQPage",
            mainEntity: post.faq_json.map((f) => ({
              "@type": "Question",
              name: f.question,
              acceptedAnswer: { "@type": "Answer", text: f.answer },
            })),
          },
        ]
      : []),
  ]

  return (
    <>
      <JsonLd data={schemas} />
      <BlogPostDetailView post={safePost} relatedPosts={relatedPosts} locale={locale} shareUrl={shareUrl} />
    </>
  )
}
