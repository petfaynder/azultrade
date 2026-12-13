import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { notFound, permanentRedirect } from "next/navigation";
import {
  Anchor,
  CheckCircle2,
  Clock,
  FileCode2,
  FileText,
  MessageCircle,
  PackageCheck,
  ShieldCheck,
  Ship,
  BookOpen,
} from "lucide-react";
import {
  getBlogPosts,
  getCompanySettings,
  getProductBySlug,
  getProducts,
  incrementProductViews,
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
import { sanitizeRichHtml, stripHtmlToText } from "@/lib/security";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { AddToRfqButton } from "@/components/b2b/add-to-rfq-button";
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
  const product = await getProductBySlug(slug, { locale: loc, includeInternalSecrets: false });
  if (!product) return {};

  const title = product.meta_title || `${product.name} — FOB/CIF Export Turkey`;
  const description =
    product.meta_description ||
    product.short_summary ||
    stripHtmlToText(product.rich_description).slice(0, 155);
  const canonicalPath = `/${product.silo_slug}/products/${product.slug}`;
  const alternates = buildHreflangAlternates(canonicalPath);
  const ogImg = product.images?.[0]?.url || "/abouthero.png";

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
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [ogImg],
    },
  };
}

export default async function SiloProductDetailPage({
  params,
}: {
  params: Promise<{ locale: string; silo: string; slug: string }>;
}) {
  const { locale, silo: requestedSilo, slug } = await params;
  if (!isValidLocale(locale)) notFound();

  const product = await getProductBySlug(slug, {
    locale,
    includeInternalSecrets: false, // STRICT MANUFACTURER CONFIDENTIALITY
  });

  if (!product) notFound();

  // Enforce strict canonical silo URL (if someone visits /food-commodities/products/tmr-mixer -> 308 redirect to /agricultural-machinery/products/tmr-mixer)
  if (product.silo_slug !== requestedSilo) {
    permanentRedirect(`/${locale}/${product.silo_slug}/products/${product.slug}`);
  }

  void incrementProductViews(product.id);

  const dict = getUiDictionary(locale);
  const [company, siblingProducts, siloGuides] = await Promise.all([
    getCompanySettings(),
    getProducts({ siloSlug: product.silo_slug, locale, limit: 4 }),
    getBlogPosts({ siloSlug: product.silo_slug, locale, limit: 2 }),
  ]);

  const relatedProducts = siblingProducts.filter((p) => p.id !== product.id).slice(0, 3);
  const mainImg = product.images?.[0]?.url || "/abouthero.png";
  const mainAlt = product.images?.[0]?.alt || product.name;

  const whatsappDirectHref = `https://wa.me/${company.whatsappE164}?text=${encodeURIComponent(
    `Hello Azul Global Trade Export Desk,\nWe request an official FOB/CIF Proforma Quotation for:\n• Product: ${product.name}\n• SKU: ${product.sku_code || product.slug}\n• HS Code: ${product.hs_code || "N/A"}\n• Destination Country & Port: `
  )}`;

  // Rich B2B Product + PropertyValue Technical Specs + FAQPage + BreadcrumbList JSON-LD
  const productUrl = `${SITE_URL}/${locale}/${product.silo_slug}/products/${product.slug}`;
  const productSchema: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "Product",
    "@id": `${productUrl}#product`,
    name: product.name,
    sku: product.sku_code || product.id,
    image: product.images.map((img) =>
      img.url.startsWith("http") ? img.url : `${SITE_URL}${img.url}`
    ),
    description:
      product.short_summary ||
      product.meta_description ||
      stripHtmlToText(product.rich_description).slice(0, 240),
    brand: {
      "@type": "Brand",
      name: product.manufacturer, // Safe public brand, never leaks confidential factory!
    },
    countryOfOrigin: product.country_of_origin,
    category: product.category_name,
    additionalProperty: [
      ...(product.hs_code
        ? [{ "@type": "PropertyValue", name: "HS Code", value: product.hs_code }]
        : []),
      { "@type": "PropertyValue", name: "Minimum Order Quantity (MOQ)", value: product.moq },
      { "@type": "PropertyValue", name: "Port of Loading", value: product.port_of_loading },
      ...(product.container_capacity
        ? [{ "@type": "PropertyValue", name: "40ft Container Capacity", value: product.container_capacity }]
        : []),
      ...product.technical_specs.map((sp) => ({
        "@type": "PropertyValue",
        name: sp.title,
        value: sp.value,
      })),
    ],
    ...(product.fob_price_min && product.fob_price_max
      ? {
          offers: {
            "@type": "AggregateOffer",
            priceCurrency: product.currency || "USD",
            lowPrice: product.fob_price_min,
            highPrice: product.fob_price_max,
            availability: "https://schema.org/InStock",
            url: productUrl,
            seller: { "@type": "Organization", name: SITE_NAME },
          },
        }
      : {
          offers: {
            "@type": "Demand",
            availability: "https://schema.org/InStock",
            url: productUrl,
            seller: { "@type": "Organization", name: SITE_NAME },
          },
        }),
  };

  const breadcrumbSchema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: SITE_NAME, item: `${SITE_URL}/${locale}` },
      {
        "@type": "ListItem",
        position: 2,
        name: product.silo_name,
        item: `${SITE_URL}/${locale}/${product.silo_slug}`,
      },
      ...(product.category_slug
        ? [
            {
              "@type": "ListItem",
              position: 3,
              name: product.category_name,
              item: `${SITE_URL}/${locale}/${product.silo_slug}/category/${product.category_slug}`,
            },
          ]
        : []),
      {
        "@type": "ListItem",
        position: product.category_slug ? 4 : 3,
        name: product.name,
        item: productUrl,
      },
    ],
  };

  const schemas: Array<Record<string, unknown>> = [breadcrumbSchema, productSchema];
  if (product.faq_json && product.faq_json.length > 0) {
    schemas.push({
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: product.faq_json.map((f) => ({
        "@type": "Question",
        name: f.question,
        acceptedAnswer: { "@type": "Answer", text: f.answer },
      })),
    });
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <JsonLd data={schemas} />

      {/* Top Breadcrumb Bar */}
      <div className="bg-slate-950 text-slate-300 border-b border-slate-800 py-3.5">
        <div className="container mx-auto px-4 flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
          <nav className="flex flex-wrap items-center gap-2">
            <Link href={`/${locale}`} className="hover:text-amber-400">
              {dict.navHome}
            </Link>
            <span>/</span>
            <Link href={`/${locale}/${product.silo_slug}`} className="hover:text-amber-400">
              {product.silo_name}
            </Link>
            {product.category_slug && (
              <>
                <span>/</span>
                <Link
                  href={`/${locale}/${product.silo_slug}/category/${product.category_slug}`}
                  className="hover:text-amber-400"
                >
                  {product.category_name}
                </Link>
              </>
            )}
            <span>/</span>
            <span className="text-amber-400 truncate max-w-xs">{product.name}</span>
          </nav>

          {product.sku_code && <span className="text-slate-400">SKU: {product.sku_code}</span>}
        </div>
      </div>

      {/* Main Above-the-Fold B2B Spec & RFQ Grid */}
      <div className="container mx-auto px-4 py-10 lg:py-14">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          {/* Left: Product Visuals & Key Features */}
          <div className="lg:col-span-6 space-y-6">
            <div className="relative aspect-[16/11] rounded-2xl overflow-hidden bg-slate-900 border border-slate-200 shadow-lg">
              <Image
                src={mainImg}
                alt={mainAlt}
                fill
                priority
                sizes="(max-width: 1024px) 100vw, 50vw"
                className="object-cover"
              />
              {product.badge && (
                <Badge className="absolute top-4 left-4 bg-amber-500 text-slate-950 font-extrabold border-0">
                  {product.badge}
                </Badge>
              )}
            </div>

            {product.images.length > 1 && (
              <div className="grid grid-cols-4 gap-3">
                {product.images.slice(0, 4).map((img, i) => (
                  <div
                    key={i}
                    className="relative aspect-square rounded-lg overflow-hidden border border-slate-200 bg-white"
                  >
                    <Image src={img.url} alt={img.alt || product.name} fill className="object-cover" />
                  </div>
                ))}
              </div>
            )}

            {/* Key Engineering Highlights */}
            {product.features.length > 0 && (
              <Card className="border-slate-200 bg-white">
                <CardContent className="p-6 space-y-3">
                  <h2 className="text-sm font-mono uppercase tracking-wider text-slate-500 font-bold">
                    Core Engineering & Export Highlights
                  </h2>
                  <ul className="space-y-2.5">
                    {product.features.map((feat, idx) => (
                      <li key={idx} className="flex items-start gap-2.5 text-sm text-slate-800">
                        <CheckCircle2 className="h-4 w-4 text-emerald-600 mt-0.5 flex-shrink-0" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            )}
          </div>

          {/* Right: Commercial B2B Export Dossier & RFQ Actions */}
          <div className="lg:col-span-6 space-y-6">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                {product.certifications.map((cert) => (
                  <Badge
                    key={cert}
                    variant="outline"
                    className="bg-emerald-50 text-emerald-800 border-emerald-200 font-mono text-xs"
                  >
                    ✓ {cert}
                  </Badge>
                ))}
                {product.oem_available && (
                  <Badge variant="outline" className="bg-amber-50 text-amber-800 border-amber-200 font-mono text-xs">
                    OEM White-Label Ready
                  </Badge>
                )}
              </div>

              <h1 className="text-2xl sm:text-4xl font-extrabold text-slate-900 leading-tight">
                {product.name}
              </h1>

              <div className="flex items-center gap-2 text-sm text-slate-600">
                <ShieldCheck className="h-4 w-4 text-amber-600" />
                <span className="font-semibold text-slate-800">{product.manufacturer}</span>
                <span>·</span>
                <span>
                  {dict.originLabel}: <strong>{product.country_of_origin}</strong>
                </span>
              </div>

              {product.short_summary && (
                <p className="text-slate-700 text-base leading-relaxed pt-1">
                  {product.short_summary}
                </p>
              )}
            </div>

            {/* Commercial FOB / Export Matrix Box */}
            <div className="rounded-2xl bg-slate-950 text-white p-6 border border-slate-800 space-y-5 shadow-xl">
              <div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-slate-800 pb-4">
                <div>
                  <div className="text-[11px] font-mono uppercase text-slate-400">
                    Indicative Export Term
                  </div>
                  <div className="text-2xl sm:text-3xl font-black text-amber-400 font-mono mt-0.5">
                    {product.price}
                  </div>
                </div>
                {product.hs_code && (
                  <div className="text-right">
                    <div className="text-[11px] font-mono uppercase text-slate-400">
                      {dict.hsCodeLabel}
                    </div>
                    <div className="text-sm font-mono font-bold text-cyan-300 flex items-center gap-1 justify-end mt-0.5">
                      <FileCode2 className="h-4 w-4" />
                      {product.hs_code}
                    </div>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
                <div className="p-3 rounded-lg bg-slate-900 border border-slate-800">
                  <div className="text-slate-400 font-mono uppercase text-[10px]">
                    {dict.moqLabel}
                  </div>
                  <div className="text-white font-semibold mt-1 flex items-center gap-1.5">
                    <PackageCheck className="h-4 w-4 text-amber-400 flex-shrink-0" />
                    <span>{product.moq}</span>
                  </div>
                </div>

                <div className="p-3 rounded-lg bg-slate-900 border border-slate-800">
                  <div className="text-slate-400 font-mono uppercase text-[10px]">
                    {dict.leadTimeLabel}
                  </div>
                  <div className="text-white font-semibold mt-1 flex items-center gap-1.5">
                    <Clock className="h-4 w-4 text-emerald-400 flex-shrink-0" />
                    <span>{product.lead_time_days}</span>
                  </div>
                </div>

                <div className="p-3 rounded-lg bg-slate-900 border border-slate-800">
                  <div className="text-slate-400 font-mono uppercase text-[10px]">
                    {dict.loadingPortLabel}
                  </div>
                  <div className="text-white font-semibold mt-1 flex items-center gap-1.5">
                    <Anchor className="h-4 w-4 text-cyan-400 flex-shrink-0" />
                    <span>{product.port_of_loading}</span>
                  </div>
                </div>

                <div className="p-3 rounded-lg bg-slate-900 border border-slate-800">
                  <div className="text-slate-400 font-mono uppercase text-[10px]">
                    {dict.containerCapLabel}
                  </div>
                  <div className="text-white font-semibold mt-1 flex items-center gap-1.5">
                    <Ship className="h-4 w-4 text-amber-400 flex-shrink-0" />
                    <span>{product.container_capacity || "20' / 40' HC FCL Consolidation"}</span>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5 text-[11px] font-mono">
                <span className="text-slate-400 mr-1">{dict.incotermsLabel}:</span>
                {product.incoterms.map((inc) => (
                  <span
                    key={inc}
                    className="px-2 py-0.5 rounded bg-slate-900 border border-slate-700 text-slate-200"
                  >
                    {inc}
                  </span>
                ))}
              </div>

              {/* Primary B2B Conversion Buttons */}
              <div className="flex flex-col sm:flex-row gap-3 pt-2">
                <AddToRfqButton
                  product={{
                    id: product.id,
                    slug: product.slug,
                    silo_slug: product.silo_slug,
                    name: product.name,
                    hs_code: product.hs_code,
                    moq: product.moq,
                    container_capacity: product.container_capacity,
                    price: product.price,
                    image: mainImg,
                  }}
                  addLabel={dict.requestProformaBtn}
                  addedLabel={dict.addedToRfqBtn}
                  size="lg"
                  className="flex-1 h-12 text-sm"
                />

                <a
                  href={whatsappDirectHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center rounded-md bg-emerald-600 hover:bg-emerald-500 text-white font-bold h-12 px-5 text-sm transition-colors"
                >
                  <MessageCircle className="h-4 w-4 mr-2" />
                  {dict.sendWhatsappRfqBtn}
                </a>
              </div>

              {product.pdf_document && (
                <a
                  href={product.pdf_document}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 text-xs font-mono text-amber-300 hover:underline"
                >
                  <FileText className="h-4 w-4" />
                  Download Technical Datasheet PDF
                </a>
              )}
            </div>
          </div>
        </div>

        {/* Technical Specifications Table + Deep Engineering Overview */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 mt-14">
          <div className="lg:col-span-7 space-y-8">
            {product.rich_description && (
              <Card className="border-slate-200 bg-white">
                <CardContent className="p-6 sm:p-8">
                  <div
                    className="prose prose-slate max-w-none prose-headings:font-extrabold"
                    dangerouslySetInnerHTML={{
                      __html: sanitizeRichHtml(product.rich_description),
                    }}
                  />
                </CardContent>
              </Card>
            )}

            {product.faq_json && product.faq_json.length > 0 && (
              <Card className="border-slate-200 bg-white">
                <CardContent className="p-6 sm:p-8 space-y-4">
                  <h2 className="text-xl font-extrabold text-slate-900">
                    Technical & Container Shipping FAQs — {product.name}
                  </h2>
                  <div className="space-y-3">
                    {product.faq_json.map((f, i) => (
                      <div key={i} className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                        <h3 className="font-bold text-slate-900 text-sm">{f.question}</h3>
                        <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">{f.answer}</p>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}
          </div>

          <div className="lg:col-span-5 space-y-6">
            {product.technical_specs.length > 0 && (
              <Card className="border-slate-200 bg-white overflow-hidden">
                <div className="bg-slate-900 text-white px-6 py-4 font-bold text-sm font-mono uppercase tracking-wider">
                  {dict.technicalSpecsHeading}
                </div>
                <CardContent className="p-0">
                  <table className="w-full text-sm">
                    <tbody>
                      {product.technical_specs.map((spec, idx) => (
                        <tr
                          key={idx}
                          className={idx % 2 === 0 ? "bg-white" : "bg-slate-50 border-y border-slate-100"}
                        >
                          <td className="py-3 px-5 font-semibold text-slate-600 w-5/12">
                            {spec.title}
                          </td>
                          <td className="py-3 px-5 font-mono text-slate-900">{spec.value}</td>
                        </tr>
                      ))}
                      <tr className="bg-amber-50/60 border-t border-amber-200/70">
                        <td className="py-3 px-5 font-semibold text-slate-700">Warranty</td>
                        <td className="py-3 px-5 font-mono text-slate-900">
                          {product.warranty_months} Months Export Parts Warranty
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </CardContent>
              </Card>
            )}

            {/* Silo-Isolated Supporting Guides */}
            {siloGuides.length > 0 && (
              <Card className="border-slate-200 bg-white">
                <CardContent className="p-6 space-y-3">
                  <h3 className="text-sm font-mono uppercase tracking-wider text-amber-600 font-bold flex items-center gap-1.5">
                    <BookOpen className="h-4 w-4" />
                    <span>Division Engineering Guides</span>
                  </h3>
                  {siloGuides.map((g) => (
                    <Link
                      key={g.id}
                      href={`/${locale}/${product.silo_slug}/guides/${g.slug}`}
                      className="block p-3 rounded-lg bg-slate-50 hover:bg-amber-50 border border-slate-200 transition-colors"
                    >
                      <div className="font-bold text-sm text-slate-900">{g.title}</div>
                      <div className="text-xs text-slate-500 mt-1">{g.read_time}</div>
                    </Link>
                  ))}
                </CardContent>
              </Card>
            )}
          </div>
        </div>

        {/* Strictly Same-Silo Related Equipment */}
        {relatedProducts.length > 0 && (
          <div className="mt-16 pt-12 border-t border-slate-200">
            <h2 className="text-2xl font-extrabold text-slate-900 mb-6">
              {dict.relatedInSiloHeading} ({product.silo_name})
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {relatedProducts.map((rel) => (
                <B2bProductCard key={rel.id} product={rel} locale={locale} />
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
