export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL || "https://www.azulglobaltrade.com"
).replace(/\/$/, "");

export const SITE_NAME = process.env.NEXT_PUBLIC_SITE_NAME || "Azul Global Trade";

export const SUPPORTED_LOCALES = ["en", "ar", "fr", "es", "ru"] as const;
export type SupportedLocale = (typeof SUPPORTED_LOCALES)[number];
export const DEFAULT_LOCALE: SupportedLocale = "en";

export const LOCALE_META: Record<
  SupportedLocale,
  { label: string; nativeLabel: string; dir: "ltr" | "rtl"; ogLocale: string; flag: string; regions: string }
> = {
  en: {
    label: "English",
    nativeLabel: "English",
    dir: "ltr",
    ogLocale: "en_US",
    flag: "🇬🇧",
    regions: "Global · North America · East Africa · UK/EU",
  },
  ar: {
    label: "Arabic",
    nativeLabel: "العربية",
    dir: "rtl",
    ogLocale: "ar_SA",
    flag: "🇸🇦",
    regions: "MENA · GCC · Egypt · Iraq · North Africa",
  },
  fr: {
    label: "French",
    nativeLabel: "Français",
    dir: "ltr",
    ogLocale: "fr_FR",
    flag: "🇫🇷",
    regions: "Algeria · Morocco · Tunisia · West Africa · EU",
  },
  es: {
    label: "Spanish",
    nativeLabel: "Español",
    dir: "ltr",
    ogLocale: "es_ES",
    flag: "🇪🇸",
    regions: "Latin America · Spain · Central America",
  },
  ru: {
    label: "Russian",
    nativeLabel: "Русский",
    dir: "ltr",
    ogLocale: "ru_RU",
    flag: "🇰🇿",
    regions: "CIS · Uzbekistan · Kazakhstan · Azerbaijan",
  },
};

export function isValidLocale(locale: string | undefined | null): locale is SupportedLocale {
  return Boolean(locale && (SUPPORTED_LOCALES as readonly string[]).includes(locale));
}

export function buildCanonicalUrl(path: string): string {
  const clean = path.startsWith("/") ? path : `/${path}`;
  return `${SITE_URL}${clean === "/" ? "" : clean}`;
}

export function buildHreflangAlternates(pathWithoutLocale: string): {
  canonical: string;
  languages: Record<string, string>;
} {
  const clean = pathWithoutLocale.startsWith("/") ? pathWithoutLocale : `/${pathWithoutLocale}`;
  const suffix = clean === "/" ? "" : clean;
  const languages: Record<string, string> = {
    "x-default": `${SITE_URL}/en${suffix}`,
  };
  for (const loc of SUPPORTED_LOCALES) {
    languages[loc] = `${SITE_URL}/${loc}${suffix}`;
  }
  return {
    canonical: `${SITE_URL}/en${suffix}`,
    languages,
  };
}
