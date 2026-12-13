import type { Metadata } from "next";
import { SITE_NAME, SITE_URL } from "@/lib/site-config";

export const metadata: Metadata = {
  title: `Privacy Policy | ${SITE_NAME}`,
  description: `B2B buyer and partner data protection policy for ${SITE_NAME} (${SITE_URL}).`,
};

export default function LocalizedPrivacyPolicyPage() {
  return (
    <div className="bg-white py-14">
      <div className="container mx-auto px-4 max-w-3xl prose prose-slate">
        <h1>Privacy Policy</h1>
        <p>
          <strong>{SITE_NAME}</strong> ({SITE_URL}) processes corporate buyer inquiries, Request for Quotation (RFQ) specifications, destination port details, and manufacturer compliance records strictly for executing international B2B trade transactions, customs documentation, and logistics coordination.
        </p>
        <h2>1. B2B Procurement & RFQ Data</h2>
        <p>
          When your company requests an FOB, CIF, CFR, or CIP proforma invoice, we collect your corporate contact details, company name, discharge port, and machinery requirements solely to prepare customs-accurate quotations and shipping schedules.
        </p>
        <h2>2. Confidentiality & Data Protection</h2>
        <p>
          Buyer fleet inquiries, OEM private-label specifications, and Documentary Letter of Credit (L/C) details are treated as strictly confidential commercial records and are never sold to third-party marketing lists.
        </p>
        <h2>3. Contact</h2>
        <p>
          For data access or removal inquiries, contact our Export Operations Desk at <code>info@azulglobaltrade.com</code>.
        </p>
      </div>
    </div>
  );
}
