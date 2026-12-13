import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { FadeInSection } from "@/components/fade-in-section"
import { buildHreflangAlternates, isValidLocale, SITE_URL, type SupportedLocale } from "@/lib/site-config"

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>
}): Promise<Metadata> {
  const { locale } = await params
  const loc: SupportedLocale = isValidLocale(locale) ? locale : "en"
  const alternates = buildHreflangAlternates("/terms-of-service")
  return {
    title: "Terms of Service",
    alternates: {
      canonical: `${SITE_URL}/${loc}/terms-of-service`,
      languages: alternates.languages,
    },
  }
}

export default async function TermsOfServicePage({
  params,
}: {
  params: Promise<{ locale: string }>
}) {
  const { locale } = await params
  if (!isValidLocale(locale)) notFound()

  return (
    <div className="bg-white py-12 sm:py-16">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <FadeInSection>
          <div className="max-w-3xl mx-auto">
            <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl mb-8">
              Terms of Service
            </h1>
            <div className="prose prose-slate max-w-none">
              <p className="text-lg text-slate-600">Last updated: July 15, 2025</p>

              <p>
                These Terms of Service (&ldquo;Terms&rdquo;) govern your use of the export intermediary services and website (https://www.azulglobaltrade.com) provided by Azul Global Trade (&ldquo;we&rdquo;, &ldquo;us&rdquo;, &ldquo;our&rdquo;). By using our Service, you agree to these Terms.
              </p>

              <h2>1. Our Role as an Intermediary</h2>
              <p>
                Azul Global Trade acts as a facilitator and intermediary connecting international buyers (&ldquo;Buyers&rdquo;) with manufacturers and suppliers in Turkey (&ldquo;Manufacturers&rdquo;). Our service facilitates communication, negotiation, quality assurance, consolidation, and logistics between Buyers and Manufacturers.
              </p>

              <h2>2. The Process</h2>
              <ul>
                <li>
                  <strong>Inquiry and Quotation:</strong> Buyers may submit inquiries for products. All quotes are subject to technical confirmation and proforma validity terms.
                </li>
                <li>
                  <strong>Orders & Warranties:</strong> Products are backed by agreed OEM manufacturer warranties, with Azul Global Trade facilitating technical communication, spare parts dispatch, and quality verification.
                </li>
              </ul>

              <h2>3. Governing Law and Dispute Resolution</h2>
              <p>
                These Terms are governed by the laws of Turkey. Any disputes arising from our intermediary services will be resolved through negotiation, or in the courts of Istanbul, Turkey.
              </p>

              <h2>4. Contact Us</h2>
              <p>
                If you have any questions about these Terms, please contact us at info@azulglobaltrade.com.
              </p>
            </div>
          </div>
        </FadeInSection>
      </div>
    </div>
  )
}
