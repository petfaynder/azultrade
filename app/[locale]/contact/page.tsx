import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { ContactPageClient } from "@/components/contact-page-client"
import {
  buildHreflangAlternates,
  isValidLocale,
  LOCALE_META,
  SITE_NAME,
  SITE_URL,
  type SupportedLocale,
} from "@/lib/site-config"

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>
}): Promise<Metadata> {
  const { locale } = await params
  const loc: SupportedLocale = isValidLocale(locale) ? locale : "en"
  const alternates = buildHreflangAlternates("/contact")
  const title = "Contact Us — Get in Touch with Our Export Experts"
  const description =
    "Contact Azul Global Trade for Turkish agricultural machinery, industrial equipment, and food export quotations."

  return {
    title,
    description,
    alternates: {
      canonical: `${SITE_URL}/${loc}/contact`,
      languages: alternates.languages,
    },
    openGraph: {
      title,
      description,
      url: `${SITE_URL}/${loc}/contact`,
      siteName: SITE_NAME,
      locale: LOCALE_META[loc].ogLocale,
    },
  }
}

export default async function ContactPage({
  params,
}: {
  params: Promise<{ locale: string }>
}) {
  const { locale } = await params
  if (!isValidLocale(locale)) notFound()

  return <ContactPageClient />
}
