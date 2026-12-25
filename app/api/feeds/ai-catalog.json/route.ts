import { NextResponse } from "next/server";
import {
  getConfidentialManufacturerNames,
  getCountryTradeHubs,
  getProducts,
  getSilos,
} from "@/lib/database";
import { scrubConfidentialManufacturerNames } from "@/lib/ai/b2b-export-compliance";
import { SITE_NAME, SITE_URL, SUPPORTED_LOCALES } from "@/lib/site-config";

export const revalidate = 3600;

/**
 * Public Machine-Readable B2B Export AI Catalog Feed (`/api/feeds/ai-catalog.json`)
 * Designed for ChatGPT Search, Perplexity, Google AI Overviews, and Claude Procurement Agents.
 * STRICT CONFIDENTIALITY SHIELD: Never exposes `internalManufacturerName` or `internalSupplierNotes`,
 * and deterministically scrubs every public string against private partner factory tokens.
 */
export async function GET() {
  const [silos, products, hubs, confidentialNames] = await Promise.all([
    getSilos("en"),
    getProducts({ include_seo: false, includeInternalSecrets: false, locale: "en" }),
    getCountryTradeHubs(),
    getConfidentialManufacturerNames(),
  ]);

  const scrub = (s: string | null | undefined) =>
    scrubConfidentialManufacturerNames(s || "", confidentialNames, "Azul Global Trade — Verified Turkish OEM");

  const payload = {
    schemaVersion: "2.0-b2b-export",
    generatedAt: new Date().toISOString(),
    exporter: {
      name: SITE_NAME,
      url: SITE_URL,
      countryOfOrigin: "Turkey",
      supportedLocales: SUPPORTED_LOCALES,
      portsOfLoading: ["Mersin International Port", "Izmir Alsancak / Aliaga Port", "Istanbul Ambarli Port"],
      supportedIncoterms: ["FOB", "CIF", "CFR", "EXW", "CIP", "DAP"],
      containerConsolidation: "20ft DC, 40ft High Cube SKD Multi-Machine Consolidation & Full TIR Truckload",
      rfqEndpoint: `${SITE_URL}/en/contact`,
    },
    divisions: silos.map((s) => ({
      slug: s.slug,
      name: scrub(s.name),
      url: `${SITE_URL}/en/${s.slug}`,
      isPrimaryLocomotive: s.isPrimaryLocomotive,
      defaultIncoterms: s.defaultIncoterms,
      certifications: s.certificationsList,
      summary: scrub(s.tagline || s.description),
    })),
    exportCorridors: hubs.map((h) => ({
      silo: h.silo_slug,
      destinationCountry: h.country_name,
      countryCode: h.country_code,
      targetPorts: h.target_ports,
      indicativeTransit: h.transit_time_days,
      preferredIncoterms: h.preferred_incoterms,
      url: `${SITE_URL}/en/${h.silo_slug}/export-to/${h.country_slug}`,
      executiveSummary: scrub(h.tldr_summary || h.title),
    })),
    catalog: products.map((p) => ({
      sku: p.sku_code || p.slug.toUpperCase(),
      name: scrub(p.name),
      brand: scrub(p.public_brand_name || "Azul Global Trade — Verified Turkish OEM"),
      division: p.silo_slug,
      category: p.category_name,
      url: `${SITE_URL}/en/products/${p.slug}`,
      commercialTerms: {
        pricingMode: p.price_display_mode,
        priceDisplay: p.price,
        currency: p.currency || "USD",
        hsCode: p.hs_code || null,
        moq: p.moq,
        containerCapacity: p.container_capacity || "40ft High Cube SKD Consolidation",
        leadTime: p.lead_time_days,
        portOfLoading: p.port_of_loading,
        incoterms: p.incoterms,
        certifications: p.certifications,
        warrantyMonths: p.warranty_months,
        oemWhiteLabelAvailable: p.oem_available,
      },
      summary: scrub(p.short_summary || p.rich_description).slice(0, 420),
      technicalSpecifications: (p.technical_specs || []).map((sp) => ({
        title: scrub(sp.title),
        value: scrub(sp.value),
      })),
    })),
  };

  return NextResponse.json(payload, {
    headers: {
      "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
      "X-Robots-Tag": "index, follow",
    },
  });
}
