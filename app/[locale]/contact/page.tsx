import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Anchor, Clock, Mail, MapPin, MessageCircle, Phone } from "lucide-react";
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
import { B2bContactForm } from "@/components/b2b/b2b-contact-form";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const loc: SupportedLocale = isValidLocale(locale) ? locale : "en";
  const alternates = buildHreflangAlternates("/contact");
  const title = "Contact Export Operations Desk — Request FOB/CIF Proforma Invoice";
  const description =
    "Connect directly with Azul Global Trade export engineers via 24/7 WhatsApp or submit a formal container RFQ for Turkish agricultural and industrial machinery.";

  return {
    title,
    description,
    alternates: {
      canonical: `${SITE_URL}/${loc}/contact`,
      languages: alternates.languages,
    },
    openGraph: {
      title,
      description,
      url: `${SITE_URL}/${loc}/contact`,
      siteName: SITE_NAME,
      locale: LOCALE_META[loc].ogLocale,
    },
  };
}

export default async function LocalizedContactPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isValidLocale(locale)) notFound();

  const company = await getCompanySettings();
  const whatsappUrl = `https://wa.me/${company.whatsappE164}?text=${encodeURIComponent(
    "Hello Azul Global Trade Export Operations Desk, we would like to request an FOB/CIF proforma quotation."
  )}`;

  return (
    <div className="min-h-screen bg-slate-50">
      <section className="bg-slate-950 text-white py-14 border-b border-slate-800">
        <div className="container mx-auto px-4 max-w-4xl space-y-4">
          <Badge className="bg-amber-500 text-slate-950 font-mono font-bold">
            DIRECT EXPORT ENGINEERING DESK
          </Badge>
          <h1 className="text-3xl sm:text-5xl font-extrabold">
            Request Container FOB / CIF Pricing or Dealership OEM Terms
          </h1>
          <p className="text-slate-300">
            Verified Turkish export desk responding with itemized 8-digit HS Code proformas within 4 business hours.
          </p>
        </div>
      </section>

      <section className="py-14">
        <div className="container mx-auto px-4 grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-7">
            <Card className="border-slate-200 bg-white">
              <CardContent className="p-6 sm:p-8 space-y-5">
                <h2 className="text-2xl font-extrabold text-slate-900">
                  Formal B2B RFQ & Export Inquiry
                </h2>
                <B2bContactForm />
              </CardContent>
            </Card>
          </div>

          <div className="lg:col-span-5 space-y-5">
            <Card className="border-emerald-500/40 bg-slate-950 text-white">
              <CardContent className="p-6 space-y-4">
                <div className="text-xs font-mono uppercase text-emerald-400">
                  FASTEST RESPONSE (24/7 EXPORT ENGINEER)
                </div>
                <h3 className="text-xl font-bold">WhatsApp Direct Export Desk</h3>
                <p className="text-lg font-mono font-bold text-amber-400">
                  {company.phoneDisplay}
                </p>
                <p className="text-xs text-slate-400">
                  Instant container freight calculations, live factory inspection videos, and technical PDF datasheets.
                </p>
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold py-3 text-sm transition-colors"
                >
                  <MessageCircle className="h-4 w-4" />
                  Start WhatsApp Export Chat
                </a>
              </CardContent>
            </Card>

            <Card className="border-slate-200 bg-white">
              <CardContent className="p-6 space-y-4 text-sm">
                <div className="flex items-start gap-3">
                  <Mail className="h-5 w-5 text-amber-600 mt-0.5" />
                  <div>
                    <div className="font-bold text-slate-900">Official Export Email</div>
                    <a
                      href={`mailto:${company.exportEmail}`}
                      className="text-slate-600 font-mono hover:text-amber-600"
                    >
                      {company.exportEmail}
                    </a>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <Phone className="h-5 w-5 text-amber-600 mt-0.5" />
                  <div>
                    <div className="font-bold text-slate-900">Telephone</div>
                    <div className="text-slate-600 font-mono">{company.phoneDisplay}</div>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <Anchor className="h-5 w-5 text-cyan-600 mt-0.5" />
                  <div>
                    <div className="font-bold text-slate-900">Container Loading Ports</div>
                    <div className="text-slate-600">{company.exportPorts}</div>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <MapPin className="h-5 w-5 text-amber-600 mt-0.5" />
                  <div>
                    <div className="font-bold text-slate-900">Operations Office</div>
                    <div className="text-slate-600">{company.headquartersAddress}</div>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <Clock className="h-5 w-5 text-slate-500 mt-0.5" />
                  <div>
                    <div className="font-bold text-slate-900">Operating Schedule</div>
                    <div className="text-slate-600">{company.operatingHours}</div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>
    </div>
  );
}
