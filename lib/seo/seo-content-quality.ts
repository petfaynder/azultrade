import { prisma, isDatabaseConfigured } from "@/lib/db";
import { hasDegenerateRepetitionLoop } from "@/lib/ai/litellm-client";
import { checkAzulB2bCompliance } from "@/lib/ai/b2b-export-compliance";
import { fold, preset, site } from "./site-profile";
import {
  INITIAL_BLOG_POSTS,
  INITIAL_CATEGORIES,
  INITIAL_COUNTRY_HUBS,
  INITIAL_PRODUCTS,
  INITIAL_SILOS,
} from "@/lib/seed-data";

export function plainText(html: string | null | undefined): string {
  return (html || "")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/\s+/g, " ")
    .trim();
}

const INTERNAL_TERMS_RE =
  /\b(wildcard\s*experiment|market\s*magnet|muadil\s*m[ıi]knat[ıi]s|stok\s*d[ıi][sş][ıi]|piyasada\s*bulunmayan|pillar\s*cluster\s*prompt|internal\s*manufacturer|botas-litellm|pgvector|dataforseo)\b/i;

export function containsInternalTerms(text: string): boolean {
  return INTERNAL_TERMS_RE.test(text || "");
}

export function stripInternalTermsFromTitle(title: string): string {
  return (title || "")
    .replace(/\[[^\]]*\]/g, "")
    .replace(INTERNAL_TERMS_RE, "")
    .replace(/\s{2,}/g, " ")
    .replace(/^[\s\-–:|]+|[\s\-–:|]+$/g, "")
    .trim();
}

export function stripBrandSuffix(title: string): string {
  const brand = site().brand;
  return (title || "")
    .replace(new RegExp(`\\s*[|\\-–]\\s*${brand.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*$`, "i"), "")
    .replace(/\s*[|\-–]\s*Azul Global Trade\s*$/i, "")
    .trim();
}

const VULGAR_OR_CONTAMINATED_RE =
  /\b(amura|amuraerotik|erotik|vibrat[oö]r|gizli\s*kargo|gizli\s*paketleme|t[iİ]tck|porn|xxx|casino|betting)\b/i;

export function containsContaminatedMeta(text: string): boolean {
  return VULGAR_OR_CONTAMINATED_RE.test(text || "");
}

const STALE_CLICHE_RE =
  /\b(in today's fast-paced world|in the ever-evolving landscape|welcome to our comprehensive guide|look no further than)\b/i;

export function findStalePhrase(text: string): string | null {
  const m = (text || "").match(STALE_CLICHE_RE);
  return m ? m[0] : null;
}

const THIRD_PARTY_MARKETPLACE_RE =
  /\b(alibaba|aliexpress|amazon|ebay|walmart|craigslist|tractorhouse|machinerytrader|indiamart|made\s*in\s*china|trendyol|hepsiburada|sahibinden)\b/i;

export function isThirdPartyRetailerKeyword(keyword: string): boolean {
  return THIRD_PARTY_MARKETPLACE_RE.test(keyword || "");
}

export function normalizeFusedKeyword(text: string): string {
  return (text || "").replace(/\s{2,}/g, " ").trim();
}

export function validateMeta(
  rawTitle: string,
  rawDesc: string,
  options?: {
    entityType?: "SILO" | "CATEGORY" | "PRODUCT" | "COUNTRY_HUB" | "BLOG";
    entityName?: string;
  }
): { ok: boolean; title: string; description: string; reasons: string[] } {
  const title = stripBrandSuffix((rawTitle || "").replace(/\s+/g, " ").trim());
  const description = (rawDesc || "").replace(/\s+/g, " ").trim();
  const reasons: string[] = [];

  if (title.length < 28 || title.length > 60) {
    reasons.push(`metaTitle uzunluğu ${title.length} karakter (hedef 28-60)`);
  }
  if (description.length < 110 || description.length > 160) {
    reasons.push(`metaDescription uzunluğu ${description.length} karakter (hedef 110-160)`);
  }
  if (/^[a-z]/.test(title)) {
    reasons.push("metaTitle küçük harfle başlıyor");
  }
  if (containsInternalTerms(title) || containsInternalTerms(description)) {
    reasons.push("İç sistem terimi sızıntısı var");
  }
  if (containsContaminatedMeta(`${title} ${description}`)) {
    reasons.push("Alan dışı / yasaklı terim içeriyor");
  }
  if (findStalePhrase(`${title} ${description}`)) {
    reasons.push("Klişe yapay zeka dolgu ifadesi içeriyor");
  }
  if (options?.entityType === "CATEGORY" && /\b(what is|how to|\?)\b/i.test(title)) {
    reasons.push("Kategori sayfasında soru/blog başlığı kullanılamaz");
  }

  return {
    ok: reasons.length === 0,
    title,
    description,
    reasons,
  };
}

function shingles(text: string): Set<string> {
  const words = fold(plainText(text))
    .split(/\s+/)
    .filter((w) => w.length >= 3);
  const out = new Set<string>();
  for (let i = 0; i + 2 < words.length; i++) {
    out.add(`${words[i]} ${words[i + 1]} ${words[i + 2]}`);
  }
  return out;
}

export function tooSimilarToRecent(candidateHtml: string, recentHtmlList: string[], threshold = 0.36): boolean {
  const a = shingles(candidateHtml);
  if (a.size < 12) return false;
  for (const prev of recentHtmlList) {
    const b = shingles(prev);
    if (b.size < 12) continue;
    let inter = 0;
    for (const s of a) if (b.has(s)) inter++;
    const jaccard = inter / (a.size + b.size - inter);
    if (jaccard >= threshold) return true;
  }
  return false;
}

export async function gateLongContent(
  html: string,
  options: { minWords: number; allowedCertifications?: string[] }
): Promise<{ ok: boolean; wordCount: number; reasons: string[] }> {
  const plain = plainText(html);
  const wordCount = plain ? plain.split(/\s+/).filter(Boolean).length : 0;
  const reasons: string[] = [];

  if (wordCount < options.minWords) {
    reasons.push(`Kelime sayısı düşük (${wordCount} < ${options.minWords})`);
  }
  if (hasDegenerateRepetitionLoop(plain)) {
    reasons.push("Tekrar döngüsü (repetition loop) tespit edildi");
  }
  if (containsInternalTerms(plain)) {
    reasons.push("İç çalışma terimi sızıntısı var");
  }
  if (containsContaminatedMeta(plain)) {
    reasons.push("Alan dışı / tüketici terimi sızıntısı var");
  }
  const stale = findStalePhrase(plain);
  if (stale) {
    reasons.push(`Klişe dolgu ifadesi: "${stale}"`);
  }
  if (preset?.boilerplate?.test(plain)) {
    reasons.push("Yasaklı şablon kalıbı tespit edildi");
  }

  const compliance = await checkAzulB2bCompliance(html, {
    allowedCertifications: options.allowedCertifications,
  });
  if (!compliance.passed) {
    for (const v of compliance.violations.slice(0, 3)) {
      reasons.push(`${v.code}: "${v.matched}"`);
    }
  }

  return { ok: reasons.length === 0, wordCount, reasons };
}

/**
 * Verifies every internal `<a href="...">` against real Azultrade routes AND enforces 100% Silo isolation.
 * Broken 404 internal links or cross-silo internal links are unwrapped into plain text.
 */
export async function sanitizeInternalLinks(
  html: string,
  allowedSiloSlug?: string
): Promise<{ html: string; removed: number; crossSiloRemoved: number }> {
  if (!html) {
    return { html: "", removed: 0, crossSiloRemoved: 0 };
  }

  const seedSiloMap = new Map(INITIAL_SILOS.map((s) => [s.id, s.slug]));
  const fallbackInventory = () => ({
    silos: INITIAL_SILOS.map((s) => ({ slug: s.slug })),
    categories: INITIAL_CATEGORIES.map((c) => ({
      slug: c.slug,
      silo: { slug: seedSiloMap.get(c.siloId) || "agricultural-machinery" },
    })),
    products: INITIAL_PRODUCTS.map((p) => ({
      slug: p.slug,
      silo: { slug: seedSiloMap.get(p.siloId) || "agricultural-machinery" },
    })),
    blogs: INITIAL_BLOG_POSTS.map((b) => ({
      slug: b.slug,
      silo: { slug: seedSiloMap.get(b.siloId) || "agricultural-machinery" },
    })),
    hubs: INITIAL_COUNTRY_HUBS.map((h) => ({
      countrySlug: h.countrySlug,
      silo: { slug: seedSiloMap.get(h.siloId) || "agricultural-machinery" },
    })),
  });

  const { silos, categories, products, blogs, hubs } = isDatabaseConfigured()
    ? await Promise.all([
        prisma.silo.findMany({ where: { isActive: true }, select: { slug: true } }),
        prisma.category.findMany({
          where: { isActive: true },
          select: { slug: true, silo: { select: { slug: true } } },
        }),
        prisma.product.findMany({
          where: { status: "active" },
          select: { slug: true, silo: { select: { slug: true } } },
        }),
        prisma.blogPost.findMany({
          where: { status: "published" },
          select: { slug: true, silo: { select: { slug: true } } },
        }),
        prisma.countryTradeHub.findMany({
          where: { status: "published" },
          select: { countrySlug: true, silo: { select: { slug: true } } },
        }),
      ]).then(([s, c, p, b, h]) =>
        s.length > 0 ? { silos: s, categories: c, products: p, blogs: b, hubs: h } : fallbackInventory()
      )
    : fallbackInventory();

  const validPaths = new Map<string, string | null>(); // path -> siloSlug (null = neutral corporate route)
  const legacyCategoryRewrites = new Map<string, string>(); // /en/[silo]/[cat] -> /en/[silo]/category/[cat]
  const serviceSlugs = [
    "global-market-access",
    "quality-assurance",
    "logistics-excellence",
    "export-documentation",
    "technical-support",
    "custom-solutions",
  ];

  for (const loc of ["en", "ar", "fr", "es", "ru"]) {
    validPaths.set(`/${loc}`, null);
    validPaths.set(`/${loc}/products`, null);
    validPaths.set(`/${loc}/blog`, null);
    validPaths.set(`/${loc}/contact`, null);
    validPaths.set(`/${loc}/about`, null);
    validPaths.set(`/${loc}/compare`, null);
    validPaths.set(`/${loc}/privacy-policy`, null);
    validPaths.set(`/${loc}/terms-of-service`, null);
    validPaths.set(`/${loc}/services`, null);
    for (const srv of serviceSlugs) {
      validPaths.set(`/${loc}/services/${srv}`, null);
    }
    for (const s of silos) {
      validPaths.set(`/${loc}/${s.slug}`, s.slug);
    }
    for (const c of categories) {
      const sSlug = c.silo?.slug || "agricultural-machinery";
      const canonicalCatPath = `/${loc}/${sSlug}/category/${c.slug}`;
      validPaths.set(canonicalCatPath, sSlug);
      legacyCategoryRewrites.set(`/${loc}/${sSlug}/${c.slug}`, canonicalCatPath);
    }
    for (const p of products) {
      const sSlug = p.silo?.slug || "agricultural-machinery";
      validPaths.set(`/${loc}/products/${p.slug}`, sSlug);
      validPaths.set(`/${loc}/${sSlug}/products/${p.slug}`, sSlug);
    }
    for (const b of blogs) {
      const bSilo = b.silo?.slug || "agricultural-machinery";
      validPaths.set(`/${loc}/blog/${b.slug}`, b.silo?.slug || null);
      validPaths.set(`/${loc}/${bSilo}/guides/${b.slug}`, bSilo);
    }
    for (const h of hubs) {
      const sSlug = h.silo?.slug || "agricultural-machinery";
      validPaths.set(`/${loc}/${sSlug}/export-to/${h.countrySlug}`, sSlug);
    }
  }

  let removed = 0;
  let crossSiloRemoved = 0;

  const cleaned = html.replace(
    /<a\b([^>]*?)href=['"]([^'"]+)['"]([^>]*)>([\s\S]*?)<\/a>/gi,
    (full, pre, href: string, post, anchorInner: string) => {
      const trimmed = href.trim();
      if (/^(mailto:|tel:|#)/i.test(trimmed)) return full;

      let path = "";
      if (trimmed.startsWith("/")) {
        path = trimmed.split(/[?#]/)[0].replace(/\/+$/, "") || "/";
      } else if (/^https?:\/\/(?:www\.)?azulglobaltrade\.com/i.test(trimmed)) {
        try {
          path = new URL(trimmed).pathname.replace(/\/+$/, "") || "/";
        } catch {
          removed++;
          return anchorInner;
        }
      } else {
        // External link
        return full;
      }

      if (legacyCategoryRewrites.has(path)) {
        path = legacyCategoryRewrites.get(path)!;
      }

      if (!validPaths.has(path)) {
        removed++;
        return anchorInner;
      }

      const targetSilo = validPaths.get(path);
      if (allowedSiloSlug && targetSilo && targetSilo !== allowedSiloSlug) {
        crossSiloRemoved++;
        removed++;
        return anchorInner;
      }

      return `<a${pre}href='${path}'${post}>${anchorInner}</a>`;
    }
  );

  return { html: cleaned, removed, crossSiloRemoved };
}
