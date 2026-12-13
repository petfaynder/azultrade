import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { getCategories, getProducts } from "@/lib/database"
import { ProductsCatalogClient } from "@/components/products-catalog-client"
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
  const alternates = buildHreflangAlternates("/products")
  const title = "Premium Turkish Export Products"
  const description =
    "Discover our extensive catalog of high-quality products from Turkey's leading manufacturers across agricultural machinery, food products, and industrial equipment."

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
  }
}

export default async function ProductsPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>
  searchParams: Promise<{ category?: string }>
}) {
  const { locale } = await params
  if (!isValidLocale(locale)) notFound()

  const sp = await searchParams
  const [categories, products] = await Promise.all([
    getCategories(),
    getProducts({ locale }),
  ])

  return (
    <ProductsCatalogClient
      initialProducts={products}
      categories={categories}
      locale={locale}
      initialCategoryId={sp.category || "all"}
    />
  )
}
