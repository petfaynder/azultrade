import { NextResponse } from "next/server";
import {
  getBlogPosts,
  getCompanySettings,
  getCountryTradeHubs,
  getProducts,
  getSilos,
} from "@/lib/database";
import { SITE_URL, SUPPORTED_LOCALES } from "@/lib/site-config";

export const revalidate = 3600;

export async function GET() {
  const [company, silos, products, hubs, posts] = await Promise.all([
    getCompanySettings(),
    getSilos("en"),
    getProducts({ includeInternalSecrets: false }),
    getCountryTradeHubs(),
    getBlogPosts(),
  ]);

  const lines: string[] = [
    `# ${company.companyName} (${SITE_URL})`,
    `> ${company.tagline}. CE & ISO 9001 certified Turkish B2B export consolidation across 4 specialist industrial & agricultural verticals in ${SUPPORTED_LOCALES.join(", ").toUpperCase()}.`,
    ``,
    `## Export Desk & Commercial Terms`,
    `- Canonical Website: ${SITE_URL}`,
    `- Primary Export Ports: ${company.exportPorts}`,
    `- Supported Incoterms: FOB (Mersin, Izmir, Istanbul), CIF, CFR, CIP (TIR/Rail to CIS), EXW`,
    `- Export Engineering Contact: ${company.exportEmail} | WhatsApp: +${company.whatsappE164}`,
    `- Supported Languages: English (/en), Arabic (/ar), French (/fr), Spanish (/es), Russian (/ru)`,
    ``,
    `## Specialist Industry Divisions (Isolated Authority Silos)`,
    ...silos.map(
      (s) =>
        `- [${s.name}](${SITE_URL}/en/${s.slug})${s.isPrimaryLocomotive ? " [PRIMARY LOCOMOTIVE DIVISION]" : ""}: ${s.description}`
    ),
    ``,
    `## Container-Ready Export Equipment & Commodities (With 8-Digit HS Codes & 40' HC Capacities)`,
    ...products.map(
      (p) =>
        `- [${p.name}](${SITE_URL}/en/${p.silo_slug}/products/${p.slug}): HS Code ${p.hs_code || "N/A"} | MOQ: ${p.moq} | 40' HC Loading: ${p.container_capacity || "FCL"} | Price: ${p.price}`
    ),
    ``,
    `## Regional Sea-Freight, TIR & Customs Conformity Corridors`,
    ...hubs.map(
      (h) =>
        `- [${h.title}](${SITE_URL}/en/${h.silo_slug}/export-to/${h.country_slug}): ${h.transit_time_days} — ${h.tldr_summary}`
    ),
    ``,
    `## Technical Procurement & Engineering Benchmarks`,
    ...posts.map(
      (b) =>
        `- [${b.title}](${SITE_URL}/en/${b.silo_slug || "agricultural-machinery"}/guides/${b.slug}): ${b.tldr_summary || b.excerpt}`
    ),
  ];

  return new NextResponse(lines.join("\n"), {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600, s-maxage=3600",
    },
  });
}
