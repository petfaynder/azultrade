"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Ship, Phone, Mail, MapPin, Anchor, ShieldCheck } from "lucide-react";
import {
  DEFAULT_LOCALE,
  isValidLocale,
  LOCALE_META,
  SUPPORTED_LOCALES,
  type SupportedLocale,
} from "@/lib/site-config";
import { getUiDictionary } from "@/lib/i18n";
import { DEFAULT_COMPANY_SETTINGS, INITIAL_SILOS } from "@/lib/seed-data";

export function Footer() {
  const pathname = usePathname() || "/en";
  const segments = pathname.split("/").filter(Boolean);
  const locale: SupportedLocale = isValidLocale(segments[0]) ? segments[0] : DEFAULT_LOCALE;
  const dict = getUiDictionary(locale);

  return (
    <footer className="bg-slate-950 text-slate-300 border-t border-slate-800">
      <div className="container mx-auto px-4 py-16">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10">
          {/* Corporate & Export Identity */}
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-amber-500 text-slate-950 rounded-lg flex items-center justify-center font-black">
                <Ship className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-lg font-extrabold text-white tracking-tight">
                  AZUL <span className="text-amber-400">GLOBAL TRADE</span>
                </h3>
                <p className="text-xs font-mono text-slate-400">CE & ISO 9001 Export Desk</p>
              </div>
            </div>
            <p className="text-sm text-slate-400 leading-relaxed">
              Factory-consolidated Turkish agricultural machinery, livestock TMR feed mixers, turnkey food processing lines, and bulk commodities shipped FOB/CIF to 50+ countries.
            </p>
            <div className="flex flex-wrap gap-2 pt-1 text-[11px] font-mono text-amber-300">
              <span className="px-2 py-0.5 rounded bg-slate-900 border border-slate-800">CE 2006/42/EC</span>
              <span className="px-2 py-0.5 rounded bg-slate-900 border border-slate-800">ISO 9001:2015</span>
              <span className="px-2 py-0.5 rounded bg-slate-900 border border-slate-800">EUR.1 / ATR</span>
              <span className="px-2 py-0.5 rounded bg-slate-900 border border-slate-800">KEBS PVoC</span>
            </div>
          </div>

          {/* 4 Isolated Industry Silos */}
          <div className="space-y-4">
            <h4 className="text-sm font-mono uppercase tracking-wider text-amber-400">
              {dict.navAllVerticals}
            </h4>
            <ul className="space-y-2.5 text-sm">
              {INITIAL_SILOS.map((silo) => (
                <li key={silo.slug}>
                  <Link
                    href={`/${locale}/${silo.slug}`}
                    className="text-slate-300 hover:text-amber-400 transition-colors flex items-center justify-between gap-2"
                  >
                    <span>{silo.name}</span>
                    {silo.isPrimaryLocomotive && (
                      <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30">
                        CORE
                      </span>
                    )}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Regional Corridors & Export Services */}
          <div className="space-y-4">
            <h4 className="text-sm font-mono uppercase tracking-wider text-amber-400">
              Regional Import Corridors
            </h4>
            <ul className="space-y-2.5 text-sm">
              <li>
                <Link
                  href={`/${locale}/agricultural-machinery/export-to/kenya`}
                  className="hover:text-white transition-colors"
                >
                  East Africa (CIF Mombasa & KEBS PVoC)
                </Link>
              </li>
              <li>
                <Link
                  href={`/${locale}/agricultural-machinery/export-to/algeria`}
                  className="hover:text-white transition-colors"
                >
                  Algeria & Maghreb (CFR Algiers/Oran & L/C)
                </Link>
              </li>
              <li>
                <Link
                  href={`/${locale}/agricultural-machinery/export-to/uzbekistan`}
                  className="hover:text-white transition-colors"
                >
                  Uzbekistan & CIS (TIR / CIP Tashkent)
                </Link>
              </li>
              <li>
                <Link href={`/${locale}/blog`} className="hover:text-white transition-colors">
                  {dict.navGuides}
                </Link>
              </li>
              <li>
                <Link href={`/${locale}/services`} className="hover:text-white transition-colors">
                  {dict.navServices}
                </Link>
              </li>
            </ul>
          </div>

          {/* Verified Export Operations Contact */}
          <div className="space-y-4">
            <h4 className="text-sm font-mono uppercase tracking-wider text-amber-400">
              Export Operations Desk
            </h4>
            <div className="space-y-3 text-sm">
              <div className="flex items-start gap-2.5">
                <MapPin className="h-4 w-4 text-amber-400 mt-1 flex-shrink-0" />
                <span className="text-slate-400">{DEFAULT_COMPANY_SETTINGS.headquartersAddress}</span>
              </div>
              <div className="flex items-start gap-2.5">
                <Anchor className="h-4 w-4 text-cyan-400 mt-1 flex-shrink-0" />
                <span className="text-slate-400">{DEFAULT_COMPANY_SETTINGS.exportPorts}</span>
              </div>
              <div className="flex items-center gap-2.5">
                <Phone className="h-4 w-4 text-emerald-400 flex-shrink-0" />
                <a
                  href={`https://wa.me/${DEFAULT_COMPANY_SETTINGS.whatsappE164}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-white font-mono hover:text-amber-400"
                >
                  {DEFAULT_COMPANY_SETTINGS.phoneDisplay} (WhatsApp 24/7)
                </a>
              </div>
              <div className="flex items-center gap-2.5">
                <Mail className="h-4 w-4 text-amber-400 flex-shrink-0" />
                <a
                  href={`mailto:${DEFAULT_COMPANY_SETTINGS.exportEmail}`}
                  className="text-slate-300 hover:text-amber-400"
                >
                  {DEFAULT_COMPANY_SETTINGS.exportEmail}
                </a>
              </div>
            </div>
          </div>
        </div>

        {/* Multilingual Hreflang Index & Legal Footer */}
        <div className="border-t border-slate-800/90 mt-12 pt-8 flex flex-col lg:flex-row justify-between items-center gap-4 text-xs text-slate-500">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-amber-500" />
            <span>
              © {new Date().getFullYear()} {DEFAULT_COMPANY_SETTINGS.companyName}. {dict.footerRights}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            {SUPPORTED_LOCALES.map((loc) => (
              <Link
                key={loc}
                href={`/${loc}`}
                className="hover:text-amber-400 transition-colors font-mono"
              >
                {LOCALE_META[loc].flag} {LOCALE_META[loc].nativeLabel}
              </Link>
            ))}
            <span>|</span>
            <Link href={`/${locale}/privacy-policy`} className="hover:text-slate-300">
              Privacy Policy
            </Link>
            <Link href={`/${locale}/terms-of-service`} className="hover:text-slate-300">
              Terms of Export
            </Link>
            <a href="/sitemap.xml" className="hover:text-slate-300 font-mono">
              Sitemap.xml
            </a>
            <a href="/llms.txt" className="hover:text-slate-300 font-mono">
              llms.txt
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
