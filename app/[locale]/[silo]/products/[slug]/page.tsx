import type { Metadata } from "next"
import { notFound, permanentRedirect } from "next/navigation"
import { getProductBySlug, getProducts, incrementProductViews } from "@/lib/database"
import { sanitizeRichHtml, stripHtmlToText } from "@/lib/security"
import { ProductDetailView } from "@/components/product-detail-view"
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
  const { locale, slug } = await params
  const loc: SupportedLocale = isValidLocale(locale) ? locale : "en"
  const product = await getProductBySlug(slug, { locale: loc, includeInternalSecrets: false })
  if (!product) return {}

  const title = product.meta_title || `${product.name} - ${product.manufacturer}`
  const description =
    product.meta_description ||
    product.short_summary ||
    stripHtmlToText(product.rich_description).slice(0, 155)
  const canonicalPath = `/${product.silo_slug}/products/${product.slug}`
  const alternates = buildHreflangAlternates(canonicalPath)
  const ogImg = product.images?.[0]?.url || "/abouthero.png"

  return {
    title,
    description,
    alternates: {
      canonical: `${SITE_URL}/${loc}${canonicalPath}`,
      languages: alternates.languages,
    },
    openGraph: {
      title,
      description,
      url: `${SITE_URL}/${loc}${canonicalPath}`,
      siteName: SITE_NAME,
      locale: LOCALE_META[loc].ogLocale,
      images: [{ url: ogImg, alt: product.name }],
      type: "website",
    },
  }
}

export default async function SiloProductDetailPage({
  params,
}: {
  params: Promise<{ locale: string; silo: string; slug: string }>
}) {
  const { locale, silo, slug } = await params
  if (!isValidLocale(locale)) notFound()

  const product = await getProductBySlug(slug, { locale, includeInternalSecrets: false })
  if (!product) notFound()

  if (product.silo_slug && product.silo_slug !== silo) {
    permanentRedirect(`/${locale}/${product.silo_slug}/products/${product.slug}`)
  }

  void incrementProductViews(product.id)

  const siblings = await getProducts({ siloSlug: product.silo_slug, locale, limit: 5 })
  const relatedProducts = siblings.filter((p) => p.id !== product.id).slice(0, 4)

  const safeProduct = {
    ...product,
    rich_description: sanitizeRichHtml(product.rich_description || ""),
  }

  const schemas: Array<Record<string, unknown>> = [
    {
      "@context": "https://schema.org",
      "@type": "Product",
      name: product.name,
      image: product.images?.[0]?.url || `${SITE_URL}/abouthero.png`,
      description: product.meta_description || product.short_summary || stripHtmlToText(product.rich_description),
      sku: product.sku_code || product.id,
      brand: {
        "@type": "Brand",
        name: product.manufacturer,
      },
      additionalProperty: [
        ...(product.hs_code ? [{ "@type": "PropertyValue", name: "HS Code", value: product.hs_code }] : []),
        ...(product.moq ? [{ "@type": "PropertyValue", name: "MOQ", value: product.moq }] : []),
        ...(product.container_capacity
          ? [{ "@type": "PropertyValue", name: "Container Capacity", value: product.container_capacity }]
          : []),
      ],
    },
    ...(product.faq_json && product.faq_json.length > 0
      ? [
          {
            "@context": "https://schema.org",
            "@type": "FAQPage",
            mainEntity: product.faq_json.map((f) => ({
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
      <ProductDetailView product={safeProduct} relatedProducts={relatedProducts} locale={locale} />
    </>
  )
}
