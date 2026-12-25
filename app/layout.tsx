import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import { headers } from "next/headers";
import "./globals.css";
import { Toaster } from "@/components/ui/toaster";
import { CookieConsent } from "@/components/ui/cookie-consent";
import { CompareProvider } from "@/contexts/CompareContext";
import { RfqProvider } from "@/contexts/RfqContext";
import JsonLd from "@/components/seo/JsonLd";
import { TelemetryBeacon } from "@/components/seo/TelemetryBeacon";
import { MainLayoutWrapper } from "@/components/layout/main-layout-wrapper";
import {
  DEFAULT_LOCALE,
  isValidLocale,
  LOCALE_META,
  SITE_NAME,
  SITE_URL,
  type SupportedLocale,
} from "@/lib/site-config";

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: {
    default: "Azul Global Trade - Connecting Global Markets",
    template: "%s | Azul Global Trade",
  },
  description:
    "Discover premium industrial equipment, machinery, and products from trusted manufacturers worldwide. Your gateway to international trade and business growth.",
  metadataBase: new URL(SITE_URL),
  openGraph: {
    title: "Azul Global Trade - Connecting Global Markets",
    description: "Your gateway to international trade and business growth.",
    url: SITE_URL,
    siteName: SITE_NAME,
    locale: "en_US",
    type: "website",
  },
  icons: {
    icon: "/favicon.ico",
    shortcut: "/favicon.ico",
    apple: "/apple-touch-icon.png",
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
    <html lang={locale} dir={dir}>
      <head>
        <JsonLd />
      </head>
      <body className={inter.className}>
        <RfqProvider>
          <CompareProvider>
            <MainLayoutWrapper>{children}</MainLayoutWrapper>
            <Toaster />
            <CookieConsent />
            <TelemetryBeacon />
          </CompareProvider>
        </RfqProvider>
      </body>
    </html>
  );
}
