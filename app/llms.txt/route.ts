import { NextResponse } from "next/server";
import {
  getBlogPosts,
  getCompanySettings,
  getConfidentialManufacturerNames,
  getCountryTradeHubs,
  getProducts,
  getSilos,
} from "@/lib/database";
import { scrubConfidentialManufacturerNames } from "@/lib/ai/b2b-export-compliance";
import { SITE_URL, SUPPORTED_LOCALES } from "@/lib/site-config";

export const revalidate = 3600;

export async function GET() {
  const [company, silos, products, hubs, posts, confidentialNames] = await Promise.all([
    getCompanySettings(),
    getSilos("en"),
    getProducts({ includeInternalSecrets: false }),
    getCountryTradeHubs(),
    getBlogPosts(),
    getConfidentialManufacturerNames(),
  ]);

  const scrub = (s: string | null | undefined) =>
    scrubConfidentialManufacturerNames(
      s || "",
      confidentialNames,
      "Azul Global Trade — Verified Turkish OEM"
    );

  const lines: string[] = [
    `# ${company.companyName} (${SITE_URL})`,
    `> ${scrub(company.tagline)}. CE & ISO 9001 certified Turkish B2B export consolidation across 4 specialist industrial & agricultural verticals in ${SUPPORTED_LOCALES.join(", ").toUpperCase()}.`,
    ``,
    `## Machine-Readable AI Procurement Feeds`,
    `- Structured JSON Product & Corridor Feed: ${SITE_URL}/api/feeds/ai-catalog.json`,
    `- XML Sitemap: ${SITE_URL}/sitemap.xml`,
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
        `- [${scrub(s.name)}](${SITE_URL}/en/${s.slug})${s.isPrimaryLocomotive ? " [PRIMARY 70% LOCOMOTIVE DIVISION]" : ""}: ${scrub(s.description)}`
    ),
    ``,
    `## Container-Ready Export Equipment & Commodities (With 8-Digit HS Codes & 40' HC Capacities)`,
    ...products.map(
      (p) =>
        `- [${scrub(p.name)}](${SITE_URL}/en/products/${p.slug}): HS Code ${p.hs_code || "N/A"} | MOQ: ${p.moq} | 40' HC Loading: ${p.container_capacity || "FCL"} | Price: ${p.price}`
    ),
    ``,
    `## Regional Sea-Freight, TIR & Customs Conformity Corridors`,
    ...hubs.map(
      (h) =>
        `- [${scrub(h.title)}](${SITE_URL}/en/${h.silo_slug}/export-to/${h.country_slug}): ${h.transit_time_days} — ${scrub(h.tldr_summary)}`
    ),
    ``,
    `## Technical Procurement & Engineering Benchmarks`,
    ...posts.map(
      (b) =>
        `- [${scrub(b.title)}](${SITE_URL}/en/blog/${b.slug}): ${scrub(b.tldr_summary || b.excerpt)}`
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
