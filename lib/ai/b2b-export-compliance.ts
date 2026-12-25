import { getConfidentialManufacturerNames } from "@/lib/database";

/**
 * LAYER A — DETERMINISTIC B2B EXPORT CONSTITUTION ("b2b-export-compliance")
 * Neither the Maker model nor the Critic Council can bypass these hard deterministic rules:
 * 1. Zero Confidential Supplier / Factory Name Leaks (prevents buyers from bypassing Azul Global Trade).
 * 2. Zero Unverified / Hallucinated Certifications (blocks UL, ASME, EPA Tier-4, FDA Medical claims unless explicitly certified).
 * 3. Zero Binding Freight / Tariff Guarantees (customs duties & transit days must never be promised as fixed legal guarantees).
 * 4. Zero Amura / Adult / TR-B2C Cross-Domain Contamination.
 * 5. Zero Internal Infrastructure Leaks in Public Copy & Client PDF Reports.
 */

export interface B2bComplianceViolation {
  code:
    | "CONFIDENTIAL_MANUFACTURER_LEAK"
    | "UNVERIFIED_CERTIFICATION_CLAIM"
    | "ILLEGAL_BINDING_TARIFF_GUARANTEE"
    | "CROSS_DOMAIN_CONTAMINATION"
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

const CROSS_DOMAIN_PATTERNS: Array<{ re: RegExp; advice: string }> = [
  {
    re: unicodeWordBoundary(
      String.raw`amura|amuraerotik|erotik\s*shop|gizli\s*kargo|gizli\s*paketleme|t[iİ]tck|vibrat[oö]r|cinsel\s*sa[gğ]l[iı]k`
    ),
    advice:
      "Cross-Domain Contamination Blocked: Never use consumer/adult e-commerce terminology inside Azul Global Trade B2B export content.",
  },
];

const INFRA_SECRET_PATTERNS: Array<{ re: RegExp; advice: string }> = [
  {
    re: unicodeWordBoundary(
      String.raw`botas-litellm|botas_ai|amura_seo|azul_seo|pgvector|dataforseo|serpbear|litellm`
    ),
    advice: "Internal AI/SEO infrastructure identifier cannot appear in public or client-facing text.",
  },
];

export function extractConfidentialTokens(confidentialNames: string[]): string[] {
  const out = new Set<string>();
  const genericWords =
    /\b(OEM|Partner|Line|Export|Turkish|Machinery|Machine|Machines|Co\.|Industries|Industrial|Union|Mill|Mills|Heavy|Tech|Tools|Factory|Plant|Plants|Group|Ltd|AS|A\.S\.|Sanayi|Ticaret|Konya|Ankara|Istanbul|Izmir|Bursa|Aydin|Aegean|Mersin|Adana|Kayseri|Gaziantep|Denizli|Afyon|Manisa|Sakarya|Kocaeli|Turkey|Anatolia|Anatolian|Division|Systems|Agriculture|Agricultural|Olive|Cooperative|Decanter|Precision|Stone|Marble|Granite|Ceramic|Ceramics|Hydraulic|Press|Bridge|Tractor|Harvester|Milling|Processing|Packaging|Textile|Metal|Steel|Food|Bulk|Standard|Universal|Global|International)\b/gi;

  for (const fullMfg of confidentialNames) {
    if (!fullMfg || !fullMfg.trim()) continue;
    // 1. Always block the exact full internal manufacturer string
    out.add(fullMfg.trim());

    // 2. Extract distinctive non-generic brand/company tokens (e.g. "Celikel", "Fimaks", "Matris")
    const cleanFull = fullMfg.replace(genericWords, " ").replace(/\s+/g, " ").trim();
    for (const part of cleanFull.split(/[\/,&|()\-]+/)) {
      const s = part.trim();
      if (s.length >= 4) {
        out.add(s);
        for (const word of s.split(/\s+/)) {
          if (word.length >= 5) out.add(word);
        }
      }
    }
  }
  return [...out];
}

export function scrubConfidentialManufacturerNames(
  text: string,
  confidentialNames: string[],
  replacement = "Azul Global Trade — Verified Turkish OEM"
): string {
  let clean = text || "";
  const tokens = extractConfidentialTokens(confidentialNames).sort((a, b) => b.length - a.length);
  for (const token of tokens) {
    const re = unicodeWordBoundary(escapeRegex(token));
    clean = clean.replace(re, replacement);
  }
  return clean;
}

export async function checkAzulB2bCompliance(
  text: string,
  options?: {
    allowedCertifications?: string[];
    checkInfraSecrets?: boolean;
    checkClientSecrets?: boolean;
    extraConfidentialNames?: string[];
  }
): Promise<B2bComplianceReport> {
  const violations: B2bComplianceViolation[] = [];
  const plain = (text || "").replace(/<[^>]+>/g, " ");

  // 1. Dynamic Confidential Manufacturer Shield
  const dbNames = await getConfidentialManufacturerNames().catch(() => []);
  const candidatePhrases = extractConfidentialTokens([
    ...dbNames,
    ...(options?.extraConfidentialNames || []),
  ]);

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

  // 4. Cross-Domain Contamination Guard
  for (const pat of CROSS_DOMAIN_PATTERNS) {
    const matches = plain.match(pat.re);
    if (matches) {
      for (const m of [...new Set(matches)]) {
        violations.push({
          code: "CROSS_DOMAIN_CONTAMINATION",
          severity: "CRITICAL",
          matched: m,
          advice: pat.advice,
        });
      }
    }
  }

  // 5. Internal Infrastructure Secret Guard
  if (options?.checkInfraSecrets !== false || options?.checkClientSecrets === true) {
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
