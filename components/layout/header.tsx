"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Button } from "@/components/ui/button";
import {
  Menu,
  X,
  Ship,
  Phone,
  Mail,
  GitCompareArrows,
  MessageCircle,
  Anchor,
  ChevronDown,
  Tractor,
} from "lucide-react";
import { useCompare } from "@/contexts/CompareContext";
import { useRfqCart } from "@/contexts/RfqContext";
import {
  DEFAULT_LOCALE,
  isValidLocale,
  LOCALE_META,
  SUPPORTED_LOCALES,
  type SupportedLocale,
} from "@/lib/site-config";
import { getUiDictionary } from "@/lib/i18n";
import { DEFAULT_COMPANY_SETTINGS } from "@/lib/seed-data";

export function Header() {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const pathname = usePathname() || "/en";
  const { compareList } = useCompare();
  const { items: rfqItems, setDrawerOpen } = useRfqCart();

  const segments = pathname.split("/").filter(Boolean);
  const currentLocale: SupportedLocale = isValidLocale(segments[0]) ? segments[0] : DEFAULT_LOCALE;
  const restPath = isValidLocale(segments[0]) ? `/${segments.slice(1).join("/")}` : pathname;
  const dict = getUiDictionary(currentLocale);
  const whatsappHref = `https://wa.me/${DEFAULT_COMPANY_SETTINGS.whatsappE164}?text=${encodeURIComponent(
    "Hello Azul Global Trade Export Desk, we would like to request an FOB/CIF container quotation."
  )}`;

  const navigation = [
    { name: dict.navHome, href: `/${currentLocale}` },
    {
      name: dict.navAgriLocomotive,
      href: `/${currentLocale}/agricultural-machinery`,
      highlight: true,
    },
    { name: dict.navProducts, href: `/${currentLocale}/products` },
    { name: dict.navGuides, href: `/${currentLocale}/blog` },
    { name: dict.navServices, href: `/${currentLocale}/services` },
    { name: dict.navAbout, href: `/${currentLocale}/about` },
    { name: dict.navContact, href: `/${currentLocale}/contact` },
  ];

  const totalRfqUnits = rfqItems.reduce((acc, it) => acc + it.quantity, 0);

  return (
    <header className="bg-slate-950 text-slate-100 border-b border-slate-800 sticky top-0 z-50">
      {/* Industrial Export Top Bar */}
      <div className="bg-slate-900/90 border-b border-slate-800/80 text-xs text-slate-300 py-2">
        <div className="container mx-auto px-4 flex flex-wrap justify-between items-center gap-2">
          <div className="flex items-center flex-wrap gap-4 sm:gap-6 font-mono">
            <a
              href={`tel:+${DEFAULT_COMPANY_SETTINGS.whatsappE164}`}
              className="flex items-center gap-1.5 hover:text-amber-400 transition-colors"
            >
              <Phone className="h-3.5 w-3.5 text-amber-400" />
              <span>{DEFAULT_COMPANY_SETTINGS.phoneDisplay}</span>
            </a>
            <a
              href={`mailto:${DEFAULT_COMPANY_SETTINGS.exportEmail}`}
              className="hidden sm:flex items-center gap-1.5 hover:text-amber-400 transition-colors"
            >
              <Mail className="h-3.5 w-3.5 text-amber-400" />
              <span>{DEFAULT_COMPANY_SETTINGS.exportEmail}</span>
            </a>
            <span className="hidden lg:flex items-center gap-1.5 text-slate-400">
              <Anchor className="h-3.5 w-3.5 text-cyan-400" />
              <span>{dict.portsLabel}</span>
            </span>
          </div>

          {/* 5-Locale Switcher */}
          <div className="flex items-center gap-3">
            <span className="hidden xl:inline text-slate-400">{dict.topBarServing}</span>
            <div className="flex items-center gap-1 bg-slate-950 border border-slate-800 rounded-md px-1.5 py-0.5">
              {SUPPORTED_LOCALES.map((loc) => {
                const active = loc === currentLocale;
                const targetHref = `/${loc}${restPath === "/" ? "" : restPath}`;
                return (
                  <Link
                    key={loc}
                    href={targetHref}
                    title={`${LOCALE_META[loc].nativeLabel} (${LOCALE_META[loc].regions})`}
                    className={`px-2 py-0.5 rounded text-[11px] font-mono uppercase transition-colors ${
                      active
                        ? "bg-amber-500 text-slate-950 font-bold"
                        : "text-slate-400 hover:text-white"
                    }`}
                  >
                    {loc}
                  </Link>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Main Navigation Bar */}
      <div className="container mx-auto px-4">
        <div className="flex justify-between items-center py-3.5 gap-4">
          {/* Industrial Brand Identity */}
          <Link href={`/${currentLocale}`} className="flex items-center gap-3 group">
            <div className="w-10 h-10 bg-amber-500 text-slate-950 rounded-lg flex items-center justify-center font-black shadow-lg shadow-amber-500/20 group-hover:bg-amber-400 transition-colors">
              <Ship className="h-5 w-5" />
            </div>
            <div>
              <div className="text-lg sm:text-xl font-extrabold tracking-tight text-white leading-none">
                AZUL <span className="text-amber-400">GLOBAL TRADE</span>
              </div>
              <p className="text-[11px] font-mono uppercase tracking-wider text-slate-400 mt-1">
                Turkish Machinery & Commodity Consolidation
              </p>
            </div>
          </Link>

          {/* Desktop Links */}
          <nav className="hidden xl:flex items-center gap-5">
            {navigation.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={
                  item.highlight
                    ? "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-amber-500/15 border border-amber-500/40 text-amber-300 hover:bg-amber-500/25 text-sm font-semibold transition-colors"
                    : "text-sm text-slate-300 hover:text-white font-medium transition-colors"
                }
              >
                {item.highlight && <Tractor className="h-4 w-4 text-amber-400" />}
                {item.name}
              </Link>
            ))}
          </nav>

          {/* Action Buttons: Compare + RFQ Basket + Real WhatsApp */}
          <div className="hidden md:flex items-center gap-2.5">
            <Link
              href={`/${currentLocale}/compare`}
              className="relative p-2 rounded-md border border-slate-800 text-slate-300 hover:text-white hover:bg-slate-900"
              title="Compare Technical Specifications"
            >
              <GitCompareArrows className="h-4 w-4" />
              {compareList.length > 0 && (
                <span className="absolute -top-1.5 -right-1.5 bg-cyan-500 text-slate-950 font-bold text-[10px] rounded-full h-4 w-4 flex items-center justify-center">
                  {compareList.length}
                </span>
              )}
            </Link>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setDrawerOpen(true)}
              className="border-amber-500/50 bg-slate-900 text-amber-300 hover:bg-amber-500 hover:text-slate-950 font-semibold"
            >
              <Ship className="h-4 w-4 mr-1.5" />
              <span>{dict.rfqBasketBtn}</span>
              {totalRfqUnits > 0 && (
                <span className="ml-2 px-1.5 py-0.5 text-[11px] font-mono rounded bg-amber-500 text-slate-950 font-bold">
                  {totalRfqUnits}
                </span>
              )}
            </Button>

            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center rounded-md bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold h-9 px-3.5 transition-colors"
            >
              <MessageCircle className="h-4 w-4 mr-1.5" />
              {dict.whatsappDeskBtn}
            </a>
          </div>

          {/* Mobile Buttons */}
          <div className="flex items-center gap-2 xl:hidden">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setDrawerOpen(true)}
              className="md:hidden border-amber-500/50 bg-slate-900 text-amber-300 h-9 px-2.5"
            >
              <Ship className="h-4 w-4" />
              {totalRfqUnits > 0 && <span className="ml-1 font-mono text-xs">{totalRfqUnits}</span>}
            </Button>
            <button
              type="button"
              className="p-2 text-slate-200"
              onClick={() => setIsMenuOpen(!isMenuOpen)}
              aria-label="Toggle Menu"
            >
              {isMenuOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer Menu */}
        {isMenuOpen && (
          <div className="xl:hidden py-4 border-t border-slate-800 space-y-3">
            <nav className="flex flex-col space-y-2">
              {navigation.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="text-slate-200 hover:text-amber-400 font-medium py-1.5"
                  onClick={() => setIsMenuOpen(false)}
                >
                  {item.name}
                </Link>
              ))}
            </nav>
            <div className="pt-2 flex flex-col gap-2">
              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center rounded-md bg-emerald-600 text-white font-semibold py-2.5 text-sm"
              >
                <MessageCircle className="h-4 w-4 mr-2" />
                {dict.whatsappDeskBtn} ({DEFAULT_COMPANY_SETTINGS.phoneDisplay})
              </a>
            </div>
          </div>
        )}
      </div>
    </header>
  );
}
