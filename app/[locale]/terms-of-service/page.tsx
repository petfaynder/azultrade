import type { Metadata } from "next";
import { SITE_NAME, SITE_URL } from "@/lib/site-config";

export const metadata: Metadata = {
  title: `Terms of International Export | ${SITE_NAME}`,
  description: `International commercial terms (Incoterms 2020), Proforma Invoice validity, and warranty conditions for ${SITE_NAME}.`,
};

export default function LocalizedTermsPage() {
  return (
    <div className="bg-white py-14">
      <div className="container mx-auto px-4 max-w-3xl prose prose-slate">
        <h1>Terms of International Export & Quotation</h1>
        <p>
          These Terms govern B2B quotations, container consolidation services, and website information provided on <strong>{SITE_URL}</strong> by <strong>{SITE_NAME}</strong>.
        </p>
        <h2>1. Incoterms 2020 & Proforma Validity</h2>
        <p>
          All website price ranges are indicative FOB Turkish Port benchmarks. Binding commercial terms, exact container freight (CIF/CFR/CIP), lead times, and payment terms (T/T or Irrevocable L/C) are established exclusively through a stamped Proforma Invoice issued by Azul Global Trade.
        </p>
        <h2>2. Pre-Shipment Inspection & Warranty</h2>
        <p>
          Buyers are entitled to Factory Acceptance Testing (FAT) and third-party pre-shipment inspection (SGS, Bureau Veritas, Intertek, KEBS PVoC) prior to container sealing. Export equipment carries the mechanical parts warranty stated on the respective Proforma Invoice.
        </p>
        <h2>3. Governing Law</h2>
        <p>
          Commercial export contracts are governed by ICC Incoterms 2020 and the laws of the Republic of Türkiye (Istanbul Courts / Arbitration), unless otherwise stipulated in the executed Sales Contract.
        </p>
      </div>
    </div>
  );
}
