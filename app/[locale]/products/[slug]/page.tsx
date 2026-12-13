import { notFound, permanentRedirect } from "next/navigation";
import { getProductBySlug } from "@/lib/database";
import { DEFAULT_LOCALE, isValidLocale } from "@/lib/site-config";

export default async function LegacyLocalizedProductRedirect({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  const loc = isValidLocale(locale) ? locale : DEFAULT_LOCALE;
  const product = await getProductBySlug(slug);
  if (!product) notFound();

  permanentRedirect(`/${loc}/${product.silo_slug}/products/${product.slug}`);
}
