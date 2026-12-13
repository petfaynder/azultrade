import React from "react";
import { SITE_NAME, SITE_URL } from "@/lib/site-config";
import { DEFAULT_COMPANY_SETTINGS } from "@/lib/seed-data";

interface JsonLdProps {
  data?: Record<string, unknown> | Array<Record<string, unknown>>;
}

const JsonLd: React.FC<JsonLdProps> = ({ data }) => {
  const defaultGraph = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": `${SITE_URL}/#organization`,
        name: SITE_NAME,
        legalName: DEFAULT_COMPANY_SETTINGS.legalName,
        url: SITE_URL,
        logo: `${SITE_URL}/placeholder-logo.png`,
        email: DEFAULT_COMPANY_SETTINGS.exportEmail,
        telephone: DEFAULT_COMPANY_SETTINGS.phoneDisplay,
        address: {
          "@type": "PostalAddress",
          addressLocality: "Istanbul",
          addressCountry: "TR",
        },
        contactPoint: [
          {
            "@type": "ContactPoint",
            telephone: DEFAULT_COMPANY_SETTINGS.phoneDisplay,
            email: DEFAULT_COMPANY_SETTINGS.exportEmail,
            contactType: "international sales",
            areaServed: "Worldwide",
            availableLanguage: ["en", "ar", "fr", "es", "ru", "tr"],
          },
        ],
      },
      {
        "@type": "WebSite",
        "@id": `${SITE_URL}/#website`,
        url: SITE_URL,
        name: SITE_NAME,
        publisher: { "@id": `${SITE_URL}/#organization` },
        inLanguage: ["en", "ar", "fr", "es", "ru"],
        potentialAction: {
          "@type": "SearchAction",
          target: `${SITE_URL}/en/products?search={search_term_string}`,
          "query-input": "required name=search_term_string",
        },
      },
    ],
  };

  const payload = data || defaultGraph;

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(payload) }}
    />
  );
};

export default JsonLd;
