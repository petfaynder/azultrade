import type { MetadataRoute } from "next";
import {
  getBlogPosts,
  getCategories,
  getCountryTradeHubs,
  getProducts,
  getSilos,
} from "@/lib/database";
import { SITE_URL, SUPPORTED_LOCALES } from "@/lib/site-config";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [silos, categories, products, hubs, blogPosts] = await Promise.all([
    getSilos("en"),
    getCategories(),
    getProducts(),
    getCountryTradeHubs(),
    getBlogPosts(),
  ]);

  const entries: MetadataRoute.Sitemap = [];
  const now = new Date();

  const buildAlternates = (suffix: string) => {
    const languages: Record<string, string> = {};
    for (const loc of SUPPORTED_LOCALES) {
      languages[loc] = `${SITE_URL}/${loc}${suffix}`;
    }
    return { languages };
  };

  // 1. Core Static Pages across all 5 Locales
  const staticSuffixes = [
    { path: "", priority: 1.0, freq: "daily" as const },
    { path: "/products", priority: 0.9, freq: "weekly" as const },
    { path: "/blog", priority: 0.85, freq: "daily" as const },
    { path: "/services", priority: 0.75, freq: "monthly" as const },
    { path: "/services/global-market-access", priority: 0.72, freq: "monthly" as const },
    { path: "/services/quality-assurance", priority: 0.72, freq: "monthly" as const },
    { path: "/services/logistics-excellence", priority: 0.72, freq: "monthly" as const },
    { path: "/services/export-documentation", priority: 0.72, freq: "monthly" as const },
    { path: "/services/technical-support", priority: 0.72, freq: "monthly" as const },
    { path: "/services/custom-solutions", priority: 0.72, freq: "monthly" as const },
    { path: "/about", priority: 0.7, freq: "monthly" as const },
    { path: "/contact", priority: 0.8, freq: "monthly" as const },
  ];

  for (const loc of SUPPORTED_LOCALES) {
    for (const st of staticSuffixes) {
      entries.push({
        url: `${SITE_URL}/${loc}${st.path}`,
        lastModified: now,
        changeFrequency: st.freq,
        priority: loc === "en" ? st.priority : Number((st.priority * 0.95).toFixed(2)),
        alternates: buildAlternates(st.path),
      });
    }

    // 2. Silo Authority Hubs (Agricultural Machinery = 0.98 priority!)
    for (const silo of silos) {
      const suffix = `/${silo.slug}`;
      entries.push({
        url: `${SITE_URL}/${loc}${suffix}`,
        lastModified: now,
        changeFrequency: "weekly",
        priority: silo.isPrimaryLocomotive ? 0.98 : 0.88,
        alternates: buildAlternates(suffix),
      });
    }

    // 3. Silo Sub-Categories
    for (const cat of categories) {
      const suffix = `/${cat.silo_slug || "agricultural-machinery"}/category/${cat.slug}`;
      entries.push({
        url: `${SITE_URL}/${loc}${suffix}`,
        lastModified: new Date(cat.updated_at),
        changeFrequency: "weekly",
        priority: 0.86,
        alternates: buildAlternates(suffix),
      });
    }

    // 4. B2B Export Products inside their Isolated Silos
    for (const prod of products) {
      const suffix = `/${prod.silo_slug}/products/${prod.slug}`;
      entries.push({
        url: `${SITE_URL}/${loc}${suffix}`,
        lastModified: new Date(prod.updated_at),
        changeFrequency: "weekly",
        priority: prod.silo_slug === "agricultural-machinery" ? 0.92 : 0.84,
        alternates: buildAlternates(suffix),
      });
    }

    // 5. Country × Silo Programmatic Import Corridors
    for (const hub of hubs) {
      const suffix = `/${hub.silo_slug}/export-to/${hub.country_slug}`;
      entries.push({
        url: `${SITE_URL}/${loc}${suffix}`,
        lastModified: now,
        changeFrequency: "weekly",
        priority: 0.9,
        alternates: buildAlternates(suffix),
      });
    }

    // 6. Silo-Isolated Engineering & Import Guides
    for (const post of blogPosts) {
      const suffix = `/${post.silo_slug || "agricultural-machinery"}/guides/${post.slug}`;
      entries.push({
        url: `${SITE_URL}/${loc}${suffix}`,
        lastModified: new Date(post.updated_at),
        changeFrequency: "monthly",
        priority: 0.82,
        alternates: buildAlternates(suffix),
      });
    }
  }

  return entries;
}
