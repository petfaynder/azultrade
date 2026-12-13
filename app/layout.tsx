import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans, JetBrains_Mono, Fraunces } from "next/font/google";
import { headers } from "next/headers";
import "./globals.css";
import { Toaster } from "@/components/ui/toaster";
import { CookieConsent } from "@/components/ui/cookie-consent";
import { CompareProvider } from "@/contexts/CompareContext";
import { RfqProvider } from "@/contexts/RfqContext";
import JsonLd from "@/components/seo/JsonLd";
import { MainLayoutWrapper } from "@/components/layout/main-layout-wrapper";
import {
  DEFAULT_LOCALE,
  isValidLocale,
  LOCALE_META,
  SITE_NAME,
  SITE_URL,
  type SupportedLocale,
} from "@/lib/site-config";

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin", "latin-ext"],
  variable: "--font-sans",
  display: "swap",
});

const jetbrains = JetBrains_Mono({
  subsets: ["latin", "cyrillic"],
  variable: "--font-mono",
  display: "swap",
});

const fraunces = Fraunces({
  subsets: ["latin"],
  variable: "--font-display",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: `${SITE_NAME} — Turkish Agricultural & Industrial Machinery Export Consolidation`,
    template: `%s | ${SITE_NAME}`,
  },
  description:
    "Factory-consolidated Turkish agricultural machinery, vertical TMR feed mixers, tractor implements, turnkey food processing lines, and bulk commodities shipped FOB/CIF worldwide.",
  metadataBase: new URL(SITE_URL),
  openGraph: {
    title: `${SITE_NAME} — Turkish Industrial & Agricultural Export Hub`,
    description:
      "CE & ISO 9001 certified Turkish agricultural machinery, processing plants, and agro-commodities consolidated for 40ft container ROI.",
    url: SITE_URL,
    siteName: SITE_NAME,
    locale: "en_US",
    type: "website",
  },
  icons: {
    icon: "/favicon.ico",
    shortcut: "/favicon.ico",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const hdrs = await headers();
  const rawLocale = hdrs.get("x-azul-locale");
  const locale: SupportedLocale = isValidLocale(rawLocale) ? rawLocale : DEFAULT_LOCALE;
  const dir = LOCALE_META[locale].dir;

  return (
    <html
      lang={locale}
      dir={dir}
      className={`${jakarta.variable} ${jetbrains.variable} ${fraunces.variable}`}
    >
      <head>
        <JsonLd />
      </head>
      <body className={`${jakarta.className} antialiased bg-slate-50 text-slate-900`}>
        <RfqProvider>
          <CompareProvider>
            <MainLayoutWrapper>{children}</MainLayoutWrapper>
            <Toaster />
            <CookieConsent />
          </CompareProvider>
        </RfqProvider>
      </body>
    </html>
  );
}
