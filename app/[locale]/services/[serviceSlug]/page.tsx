import { permanentRedirect } from "next/navigation";
import { DEFAULT_LOCALE, isValidLocale } from "@/lib/site-config";

export default async function LegacyServiceSubpageRedirect({
  params,
}: {
  params: Promise<{ locale: string; serviceSlug: string }>;
}) {
  const { locale } = await params;
  const loc = isValidLocale(locale) ? locale : DEFAULT_LOCALE;
  permanentRedirect(`/${loc}/services`);
}
