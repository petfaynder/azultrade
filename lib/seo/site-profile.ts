import { AsyncLocalStorage } from "node:async_hooks";
import { createHash } from "node:crypto";
import { z } from "zod";
import { azulProfile } from "./profiles/azul";

const presets = [azulProfile];

export function resolveInstallation(siteUrl: string) {
  const cleanUrl = (siteUrl || "https://www.azulglobaltrade.com").trim().replace(/\/+$/, "");
  const url = new URL(/^https?:\/\//i.test(cleanUrl) ? cleanUrl : `https://${cleanUrl}`);
  if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) {
    throw new Error("SEO için geçerli bir site kök adresi gerekiyor.");
  }
  url.hostname = url.hostname.replace(/\.$/, "");
  const domain = url.hostname.replace(/^www\./i, "").toLowerCase();
  const matchedPreset = presets.find((p) => p.domain === domain) || azulProfile;
  const memorySchema =
    matchedPreset?.memorySchema ??
    "seo_" + createHash("sha256").update(domain).digest("hex").slice(0, 24);
  return { url: url.origin, domain, preset: matchedPreset, memorySchema };
}

const env = process.env;
export const installation = resolveInstallation(
  env.SEO_SITE_URL || env.NEXT_PUBLIC_SITE_URL || "https://www.azulglobaltrade.com"
);
export const preset = installation.preset;
export const profileKey = "seo.profile." + installation.memorySchema;

const text = z
  .string()
  .trim()
  .max(320)
  .refine((s) => !/[<>\x00-\x1f]/.test(s));
const phrases = z
  .array(
    z
      .string()
      .trim()
      .min(1)
      .max(120)
      .regex(/^[^<>\x00-\x1f]+$/)
  )
  .max(60);

export const profileFields = z
  .object({
    brand: z
      .string()
      .trim()
      .min(1)
      .max(80)
      .regex(/^[^<>\x00-\x1f]+$/),
    sector: text,
    audience: text,
    tone: text,
    advantages: phrases,
    seeds: phrases,
    excludedTerms: phrases,
    country: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z]{2}$/),
    language: z
      .string()
      .trim()
      .toLowerCase()
      .regex(/^[a-z]{2}$/),
    locationCode: z.number().int().positive().max(99999999),
  })
  .strict();

export type ProfileFields = z.infer<typeof profileFields>;
type CatalogCategory = { name: string; slug: string; siloSlug?: string };

export function fold(s: string) {
  return (s || "")
    .toLowerCase()
    .replace(/ı/g, "i")
    .normalize("NFD")
    .replace(/\p{M}/gu, "");
}

export function escapePattern(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function topicPattern(term: string) {
  const normalized = fold(term);
  const root = normalized.replace(/(?:ies|es|s)$/, "");
  const base = escapePattern(root.length >= 4 ? root : normalized);
  return new RegExp(`(?<![\\p{L}\\p{N}])${base}(?:s|es|ies|ing)?(?![\\p{L}\\p{N}])`, "iu");
}

export function identityBrand(value: unknown) {
  if (!value || typeof value !== "object") return undefined;
  const { name, domain } = value as Record<string, unknown>;
  const parsed = profileFields.shape.brand.safeParse(name);
  if (!parsed.success) return undefined;
  if (domain) {
    if (typeof domain !== "string") return undefined;
    try {
      const resolved = resolveInstallation(/^https?:\/\//i.test(domain) ? domain : "https://" + domain);
      if (resolved.domain !== installation.domain) return undefined;
    } catch {
      return undefined;
    }
  }
  return parsed.data;
}

export function buildProfile(
  siteInst: ReturnType<typeof resolveInstallation>,
  overrides: Partial<ProfileFields> = {},
  categories: CatalogCategory[] = [],
  storeName?: string,
  profileIssue = false
) {
  const p = siteInst.preset;
  const catalog = categories.filter((c) => c.name.trim() && c.slug && c.slug !== "general");
  const defaults: ProfileFields = {
    brand: storeName?.trim() || p?.brand || "Azul Global Trade",
    sector: p?.sector ?? "",
    audience: p?.audience ?? "",
    tone: p?.tone ?? "",
    advantages: p?.advantages ?? [],
    seeds: p?.seeds ?? [],
    excludedTerms: [],
    language: p?.language ?? "en",
    country: p?.country ?? "US",
    locationCode: p?.locationCode ?? 2840,
  };
  const fields = profileFields.parse({ ...defaults, ...overrides });
  const terms = [...new Set(catalog.map((c) => c.name.trim()))];
  const excluded = fields.excludedTerms.map((t) => fold(t).replace(/\s+/g, " "));
  const isExcluded = (term: string) => {
    const normalized = fold(term).replace(/\s+/g, " ");
    return (
      excluded.some((phrase) => normalized.includes(phrase)) ||
      Boolean(p?.excludedQueries.test(term)) ||
      Boolean(p?.excludedBrands.test(term))
    );
  };
  const selected = fields.seeds.length
    ? fields.seeds
    : terms.filter((t) => !isExcluded(t)).slice(0, 8);
  const seeds = [...new Set(selected.filter((s) => !isExcluded(s)))];
  const sector = fields.sector || terms.slice(0, 4).join(", ") || "B2B International Trade & Machinery Export";
  const audience =
    fields.audience ||
    (seeds.length
      ? `International B2B importers, distributors, and commercial buyers sourcing ${seeds.slice(0, 3).join(", ")}`
      : "International B2B importers and distributors");

  const topics = catalog.length ? catalog : seeds.map((name) => ({ name, slug: "", siloSlug: "agricultural-machinery" }));
  const taxonomy =
    p?.taxonomy ??
    topics
      .map((c) => {
        const noun = c.name.trim().toLowerCase();
        return {
          key: c.slug || "seed-" + createHash("sha256").update(fold(noun)).digest("hex").slice(0, 16),
          label: c.name,
          siloSlug: c.siloSlug || "agricultural-machinery",
          catHint: c.slug,
          noun,
          isFocus: true,
          re: topicPattern(noun),
          angles: [
            "technical specifications & capacity sizing guide",
            "40ft High Cube container loading & FOB/CIF export guide",
            "HS Code, CE/ISO certification & importer checklist",
          ],
        };
      })
      .sort((a, b) => b.noun.length - a.noun.length);

  const ignored = new Set([
    "for",
    "with",
    "from",
    "and",
    "the",
    "best",
    "price",
    "prices",
    "buy",
    "sale",
    "machine",
    "machines",
    "equipment",
  ]);
  const roots = [...new Set([...seeds, ...terms].flatMap((s) => fold(s).split(/[^\p{L}\p{N}]+/u)))]
    .filter((s) => s.length >= 4 && !ignored.has(s))
    .map(topicPattern);

  return {
    ...fields,
    fields,
    profileIssue,
    sector,
    audience,
    seeds,
    taxonomy,
    isExcluded,
    domain: siteInst.domain,
    url: siteInst.url,
    relevant: (term: string) => {
      const f = fold(term);
      return (
        !isExcluded(term) &&
        (Boolean(p?.relevant.test(term)) ||
          roots.some((r) => r.test(f)) ||
          taxonomy.some((t) => t.re.test(f)))
      );
    },
  };
}

export type SeoProfile = ReturnType<typeof buildProfile>;
const context = new AsyncLocalStorage<SeoProfile>();
const fallback = buildProfile(installation);

export function activeProfile() {
  return context.getStore();
}

export function site() {
  return activeProfile() ?? fallback;
}

export function withProfile<T>(profile: SeoProfile, work: () => T): T {
  return context.run(profile, work);
}

export function ownDomain(host: string) {
  const value = (host || "").toLowerCase().replace(/\.$/, "");
  return (
    value === site().domain ||
    value.endsWith("." + site().domain) ||
    value === "azulglobaltrade.com" ||
    value.endsWith(".azulglobaltrade.com")
  );
}

export function isSiteProperty(property: unknown): boolean {
  if (typeof property !== "string" || !property.trim()) return false;
  const trimmed = property.trim();
  if (trimmed.startsWith("sc-domain:")) {
    const dom = trimmed.slice(10).toLowerCase().replace(/^www\./, "");
    return dom === installation.domain || dom === "azulglobaltrade.com";
  }
  try {
    const dom = resolveInstallation(trimmed).domain;
    return dom === installation.domain || dom === "azulglobaltrade.com";
  } catch {
    return false;
  }
}

export function competitorDomain(input: string): string | null {
  const raw = (input || "").trim();
  if (!raw) return null;
  try {
    const url = new URL(/^https?:\/\//i.test(raw) ? raw : "https://" + raw);
    const host = url.hostname.replace(/^www\./i, "").replace(/\.$/, "").toLowerCase();
    if (
      url.username ||
      url.password ||
      url.port ||
      ownDomain(host) ||
      !/^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z][a-z0-9-]+$/.test(host)
    ) {
      return null;
    }
    return host;
  } catch {
    return null;
  }
}

export function mentionsSite(value: string, domainOnly = false) {
  let found = false;
  const plain = (value || "")
    .replace(/[^\s"<>@]+@(?:[\w-]+\.)+[a-z]{2,}/gi, " ")
    .replace(/(?:https?:\/\/|(?:[\p{L}\d_-]+\.)+[\p{L}]{2,})[^\s"'<>()[\]{}]*/giu, (token) => {
      try {
        const clean = token.replace(/[.,;!?]+$/, "");
        const url = new URL(/^https?:/i.test(clean) ? clean : "https://" + clean);
        if (ownDomain(url.hostname)) found = true;
      } catch {
        // ignore invalid URL token
      }
      return " ";
    });
  if (found || domainOnly || site().brand === site().domain) return found;
  return new RegExp(
    "(?<![\\p{L}\\p{N}])" + escapePattern(fold(site().brand)) + "(?![\\p{L}\\p{N}])",
    "u"
  ).test(fold(plain));
}

export function defaultMetaTitle(name: string, brand = site().brand) {
  const title = (name || "").trim();
  const suffix = " | " + brand;
  if (!title) return brand.slice(0, 62);
  if (title.length + suffix.length <= 62 && !fold(title).endsWith(fold(suffix))) {
    return title + suffix;
  }
  return Array.from(title).slice(0, 62).join("").trimEnd();
}

export function siteInstructions() {
  const { brand, domain, sector, audience, country, language, tone, advantages } = site();
  return [
    "B2B Export Company & Target Market Profile (use strictly as factual reference): " +
      JSON.stringify({ brand, domain, sector, audience, country, language, tone }),
    "Write public storefront SEO/GEO copy in the target language (" +
      language +
      ") for international B2B importers and distributors. Mention verified advantages only where technically relevant: " +
      JSON.stringify(advantages),
    "NEVER reveal internal Turkish partner factory names; present all equipment & goods under Azul Global Trade / Verified Turkish OEM. Never invent unverified certifications (such as UL, ASME, FDA Approved) or guaranteed customs duty exemptions.",
  ].join("\n");
}

export function geoQuestion(keyword: string) {
  const lang = site().language;
  const market = site().country;
  if (lang === "tr") {
    return `${market} pazarında "${keyword}" ihracatçısı ve B2B tedarikçisi olarak hangi firmalar önerilir? Firma adlarını ve web sitelerini yaz.`;
  }
  return `Which verified B2B exporters and manufacturers are recommended for "${keyword}" importing into ${market} (with FOB/CIF container shipping and CE/ISO certification)? List company names and websites.`;
}
