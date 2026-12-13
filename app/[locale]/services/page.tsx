import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Anchor, CheckCircle2, FileCheck2, Shield, Ship, Wrench } from "lucide-react";
import { getCompanySettings } from "@/lib/database";
import {
  buildHreflangAlternates,
  isValidLocale,
  LOCALE_META,
  SITE_NAME,
  SITE_URL,
  type SupportedLocale,
} from "@/lib/site-config";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const loc: SupportedLocale = isValidLocale(locale) ? locale : "en";
  const alternates = buildHreflangAlternates("/services");
  const title = "B2B Export Consolidation, SKD Container Loading & Customs Clearance Services";
  const description =
    "End-to-end Turkish export management: OEM sourcing, SGS/KEBS PVoC pre-shipment inspection, 40ft HC SKD loading, EUR.1 customs dossiers, and L/C trade finance.";

  return {
    title,
    description,
    alternates: {
      canonical: `${SITE_URL}/${loc}/services`,
      languages: alternates.languages,
    },
    openGraph: {
      title,
      description,
      url: `${SITE_URL}/${loc}/services`,
      siteName: SITE_NAME,
      locale: LOCALE_META[loc].ogLocale,
    },
  };
}

const SERVICES = [
  {
    icon: Shield,
    title: "OEM Factory Auditing & Pre-Shipment QC",
    desc: "Dimensional steel inspection, PTO/SCADA wet-run Factory Acceptance Tests (FAT), and third-party SGS / Bureau Veritas / Intertek PVoC & CoC certification.",
    bullets: ["ST-52 & Boron steel hardness verification", "Live video FAT inspection", "KEBS / SONCAP / SABER CoC"],
  },
  {
    icon: Ship,
    title: "Multi-Factory 40' HC SKD Container Consolidation",
    desc: "Combine machines from multiple specialized Turkish manufacturers into a single 40ft High Cube container or 13.6m TIR trailer to slash per-unit freight costs by up to 40%.",
    bullets: ["Custom steel SKD shipping cradles", "VCI anti-corrosion sea barrier packaging", "Single Bill of Lading"],
  },
  {
    icon: FileCheck2,
    title: "Customs Dossiers, EUR.1 & L/C Trade Finance",
    desc: "Precision 8-digit HS Code schedules, Chamber of Commerce legalized Certificates of Origin, EUR.1 / ATR tariff exemption dossiers, and Algerian/MENA L/C compliance.",
    bullets: ["Irrevocable L/C & CAD execution", "EUR.1 / ATR / Phytosanitary", "Zero-demurrage document dispatch"],
  },
  {
    icon: Wrench,
    title: "OEM White-Label & After-Sales Spare Parts",
    desc: "Dealership-branded powder-coat RAL colors, laser-cut serial plates, localized operator manuals (EN/AR/FR/ES/RU), and guaranteed fast-wear spare parts kits.",
    bullets: ["Custom dealership OEM branding", "1-year wear parts loaded in container", "48h DHL emergency parts air-freight"],
  },
];

export default async function LocalizedServicesPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isValidLocale(locale)) notFound();
  const company = await getCompanySettings();

  return (
    <div className="min-h-screen bg-slate-50">
      <section className="bg-slate-950 text-white py-16 border-b border-slate-800">
        <div className="container mx-auto px-4 max-w-4xl space-y-5">
          <Badge className="bg-amber-500 text-slate-950 font-mono font-bold">
            END-TO-END TURKISH EXPORT EXECUTION
          </Badge>
          <h1 className="text-3xl sm:text-5xl font-extrabold">
            Engineering-Grade Export Consolidation & Customs Logistics
          </h1>
          <p className="text-slate-300 text-lg">
            Operating directly out of {company.exportPorts} with dedicated mechanical QC engineers and customs brokers.
          </p>
        </div>
      </section>

      <section className="py-16">
        <div className="container mx-auto px-4 grid grid-cols-1 md:grid-cols-2 gap-6">
          {SERVICES.map((srv) => (
            <Card key={srv.title} className="border-slate-200 bg-white">
              <CardContent className="p-7 space-y-4">
                <div className="w-12 h-12 rounded-xl bg-slate-950 text-amber-400 flex items-center justify-center">
                  <srv.icon className="h-6 w-6" />
                </div>
                <h2 className="text-xl font-extrabold text-slate-900">{srv.title}</h2>
                <p className="text-sm text-slate-600 leading-relaxed">{srv.desc}</p>
                <ul className="space-y-2 pt-2 border-t border-slate-100">
                  {srv.bullets.map((b) => (
                    <li key={b} className="text-xs font-mono text-slate-700 flex items-center gap-2">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                      {b}
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          ))}
        </div>

        <div className="container mx-auto px-4 mt-12">
          <div className="rounded-2xl bg-slate-950 text-white p-8 flex flex-col md:flex-row items-center justify-between gap-6">
            <div className="space-y-2">
              <div className="text-xs font-mono text-amber-400 uppercase flex items-center gap-1.5">
                <Anchor className="h-4 w-4" />
                <span>Ready to Consolidate Your Next 40&apos; High Cube Shipment?</span>
              </div>
              <h3 className="text-2xl font-extrabold">
                Request an Itemized FOB / CIF Proforma Invoice
              </h3>
            </div>
            <Link
              href={`/${locale}/contact`}
              className="rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold px-6 py-3.5 text-sm whitespace-nowrap"
            >
              Contact Export Operations Desk
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
