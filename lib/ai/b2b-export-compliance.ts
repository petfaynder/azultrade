import "server-only";
import { getConfidentialManufacturerNames } from "@/lib/database";

/**
 * LAYER A — DETERMINISTIC B2B EXPORT CONSTITUTION ("b2b-export-compliance")
 * Neither the Maker model nor the Critic Council can bypass these hard deterministic rules:
 * 1. Zero Confidential Supplier / Factory Name Leaks (prevents buyers from bypassing Azul Global Trade).
 * 2. Zero Unverified / Hallucinated Certifications (blocks UL, ASME, EPA Tier-4, FDA Medical claims unless explicitly certified).
 * 3. Zero Binding Freight / Tariff Guarantees (customs duties & transit days must never be promised as fixed legal guarantees).
 * 4. Zero Internal Infrastructure Leaks in Client Reports (hides botas-litellm, pgvector, dataforseo, serpbear).
 */

export interface B2bComplianceViolation {
  code:
    | "CONFIDENTIAL_MANUFACTURER_LEAK"
    | "UNVERIFIED_CERTIFICATION_CLAIM"
    | "ILLEGAL_BINDING_TARIFF_GUARANTEE"
    | "INTERNAL_INFRA_SECRET_LEAK";
  severity: "CRITICAL" | "WARNING";
  matched: string;
  advice: string;
}

export interface B2bComplianceReport {
  passed: boolean;
  violations: B2bComplianceViolation[];
}

function unicodeWordBoundary(pattern: string): RegExp {
  return new RegExp(`(?<![\\p{L}\\p{N}])(?:${pattern})(?![\\p{L}\\p{N}])`, "giu");
}

function escapeRegex(raw: string): string {
  return raw.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

const UNVERIFIED_CERT_PATTERNS: Array<{ re: RegExp; certTag: string; advice: string }> = [
  {
    re: unicodeWordBoundary(String.raw`FDA\s+Approved|FDA\s+Medical\s+Grade`),
    certTag: "FDA Approved",
    advice:
      "B2B Compliance Violation: Food facilities may be 'FDA Registered', never 'FDA Approved'. Replace with ISO 22000 / HACCP or FDA Facility Registration if applicable.",
  },
  {
    re: unicodeWordBoundary(String.raw`UL\s+Listed|ASME\s+U-Stamp|EPA\s+Tier[\s-]*4\s+Certified`),
    certTag: "UL/ASME/EPA",
    advice:
      "B2B Compliance Violation: Do not claim UL Listed, ASME U-Stamp, or EPA Tier-4 certification unless explicitly present in the product's verified certifications list.",
  },
];

const BINDING_TARIFF_PATTERNS: Array<{ re: RegExp; advice: string }> = [
  {
    re: unicodeWordBoundary(
      String.raw`guaranteed\s+zero\s+customs|100%\s+tax[\s-]*free\s+guarantee|guaranteed\s+fixed\s+ocean\s+freight`
    ),
    advice:
      "Legal Trade Risk: Never promise guaranteed customs duty exemption or fixed ocean freight rates; state 'eligible under preferential tariff schedules subject to local customs verification'.",
  },
];

const INFRA_SECRET_PATTERNS: Array<{ re: RegExp; advice: string }> = [
  {
    re: unicodeWordBoundary(String.raw`botas-litellm|botas_ai|amura_seo|azul_seo|pgvector|dataforseo|serpbear`),
    advice: "Internal AI/SEO infrastructure identifier cannot appear in public or client-facing text.",
  },
];

export async function checkAzulB2bCompliance(
  text: string,
  options?: {
    allowedCertifications?: string[];
    checkInfraSecrets?: boolean;
    extraConfidentialNames?: string[];
  }
): Promise<B2bComplianceReport> {
  const violations: B2bComplianceViolation[] = [];
  const plain = (text || "").replace(/<[^>]+>/g, " ");

  // 1. Dynamic Confidential Manufacturer Shield
  const dbNames = await getConfidentialManufacturerNames().catch(() => []);
  const allConfidential = [...new Set([...dbNames, ...(options?.extraConfidentialNames || [])])];

  for (const fullMfg of allConfidential) {
    // Extract distinct company tokens (e.g. "Konya Celikel / Fimaks OEM Partner Line" -> checks full name and distinctive brand tokens >= 5 chars)
    const cleanFull = fullMfg
      .replace(/\b(OEM|Partner|Line|Export|Turkish|Machinery|Co\.|Industries|Union|Mill|Heavy|Tech|Tools)\b/gi, " ")
      .trim();

    const candidatePhrases = [
      fullMfg.trim(),
      ...cleanFull
        .split(/[\/,&|]+/)
        .map((s) => s.trim())
        .filter((s) => s.length >= 5 && !/^(Konya|Ankara|Istanbul|Izmir|Bursa|Aydin|Aegean)$/i.test(s)),
    ];

    for (const phrase of candidatePhrases) {
      if (phrase.length < 4) continue;
      const re = unicodeWordBoundary(escapeRegex(phrase));
      const matches = plain.match(re);
      if (matches) {
        for (const m of [...new Set(matches)]) {
          violations.push({
            code: "CONFIDENTIAL_MANUFACTURER_LEAK",
            severity: "CRITICAL",
            matched: m,
            advice: `Confidentiality Shield Triggered: Internal factory identifier "${m}" leaked! Replace with "Azul Global Trade / Verified Turkish OEM".`,
          });
        }
      }
    }
  }

  // 2. Unverified Certification Guard
  const allowedUpper = (options?.allowedCertifications || []).join(" ").toUpperCase();
  for (const pat of UNVERIFIED_CERT_PATTERNS) {
    if (allowedUpper.includes(pat.certTag.toUpperCase())) continue;
    const matches = plain.match(pat.re);
    if (matches) {
      for (const m of [...new Set(matches)]) {
        violations.push({
          code: "UNVERIFIED_CERTIFICATION_CLAIM",
          severity: "CRITICAL",
          matched: m,
          advice: pat.advice,
        });
      }
    }
  }

  // 3. Binding Tariff / Freight Legal Guard
  for (const pat of BINDING_TARIFF_PATTERNS) {
    const matches = plain.match(pat.re);
    if (matches) {
      for (const m of [...new Set(matches)]) {
        violations.push({
          code: "ILLEGAL_BINDING_TARIFF_GUARANTEE",
          severity: "CRITICAL",
          matched: m,
          advice: pat.advice,
        });
      }
    }
  }

  // 4. Internal Infrastructure Secret Guard
  if (options?.checkInfraSecrets !== false) {
    for (const pat of INFRA_SECRET_PATTERNS) {
      const matches = plain.match(pat.re);
      if (matches) {
        for (const m of [...new Set(matches)]) {
          violations.push({
            code: "INTERNAL_INFRA_SECRET_LEAK",
            severity: "CRITICAL",
            matched: m,
            advice: pat.advice,
          });
        }
      }
    }
  }

  return {
    passed: violations.filter((v) => v.severity === "CRITICAL").length === 0,
    violations,
  };
}
