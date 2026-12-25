import "server-only";
import { prisma, isDatabaseConfigured } from "./db";
import {
  DEFAULT_COMPANY_SETTINGS,
  INITIAL_BLOG_POSTS,
  INITIAL_CATEGORIES,
  INITIAL_COUNTRY_HUBS,
  INITIAL_PRODUCTS,
  INITIAL_SILOS,
  type LocalizedTextBlock,
  type PublicCompanySettings,
  type TranslationsMap,
} from "./seed-data";
import type { SupportedLocale } from "./site-config";

export interface ImageInfo {
  url: string;
  alt: string;
}

export interface SeoInfo {
  primary_keyword: string;
  long_tail_keywords: string[];
  meta_description: string;
  related_topics?: string[];
}

export interface SiloRecord {
  id: string;
  slug: string;
  name: string;
  tagline: string;
  description: string;
  heroImage: string;
  accentColor: string;
  iconName: string;
  priorityWeight: number;
  isPrimaryLocomotive: boolean;
  sortOrder: number;
  defaultIncoterms: string[];
  certificationsList: string[];
  seoTitle: string;
  seoDescription: string;
  pillarHtml: string;
  faqJson: Array<{ question: string; answer: string }>;
  translationsJson?: TranslationsMap | null;
  productCount?: number;
  categoryCount?: number;
}

export interface Category {
  id: string;
  silo_id: string;
  silo_slug?: string;
  name: string;
  slug: string;
  description?: string | null;
  image?: string | null;
  order: number;
  seo_title?: string | null;
  seo_description?: string | null;
  buying_guide_html?: string | null;
  created_at: string;
  updated_at: string;
  product_count?: number;
}

export interface Product {
  id: string;
  silo_id: string;
  silo_slug: string;
  silo_name: string;
  name: string;
  slug: string;
  sku_code?: string | null;
  category_id: string;
  category_name?: string;
  category_slug?: string;

  // Public brand vs Strictly confidential manufacturer
  manufacturer: string; // Public-safe display brand (unless admin explicitly sets include_internal_manufacturer)
  public_brand_name: string;
  internal_manufacturer_name?: string; // ONLY populated when includeInternalSecrets = true (Admin / Compliance check)
  hide_manufacturer: boolean;

  // B2B Commercial & Export Metadata
  price: string;
  price_display_mode: string;
  fob_price_min?: number | null;
  fob_price_max?: number | null;
  currency: string;
  hs_code?: string | null;
  moq: string;
  supply_ability?: string | null;
  lead_time_days: string;
  incoterms: string[];
  port_of_loading: string;
  container_capacity?: string | null;
  country_of_origin: string;
  certifications: string[];
  warranty_months: number;
  oem_available: boolean;

  // Content & Media
  short_summary?: string | null;
  rich_description: string;
  technical_specs: { title: string; value: string }[];
  additional_info: { title: string; content: string }[];
  faq_json: { question: string; answer: string }[];
  features: string[];
  images: ImageInfo[];
  videos: string[];
  pdf_document?: string | null;
  badge?: string | null;
  status: string;
  views: number;
  created_at: string;
  updated_at: string;
  is_featured?: boolean;
  is_seo_locked?: boolean;
  ai_seo_status?: string;
  meta_title?: string | null;
  meta_description?: string | null;
  seo_info?: SeoInfo | null;
  structured_data?: Record<string, unknown> | null;
  translations_json?: TranslationsMap | null;
  has_meta_description?: boolean;
  has_blog_content?: boolean;
  seo_score?: number;
  keyword_density?: number;
}

export interface BlogPost {
  id: string;
  silo_id?: string | null;
  silo_slug?: string;
  silo_name?: string;
  title: string;
  slug: string;
  meta_title?: string | null;
  meta_description?: string | null;
  focus_keyword?: string | null;
  cluster_key?: string;
  content_role?: string;
  tldr_summary?: string | null;
  excerpt: string;
  content: string;
  faq_json?: { question: string; answer: string }[];
  author: string;
  author_role: string;
  category: string;
  tags: string[];
  image: string;
  featured: boolean;
  views: number;
  likes: number;
  comments: number;
  status: string;
  publish_date: string;
  read_time: string;
  created_at: string;
  updated_at: string;
  related_products?: { id: string; name: string; slug: string; siloSlug?: string }[];
  translations_json?: TranslationsMap | null;
}

export interface CountryTradeHubRecord {
  id: string;
  silo_id: string;
  silo_slug: string;
  silo_name: string;
  country_code: string;
  country_name: string;
  country_slug: string;
  region_label: string;
  target_ports: string[];
  transit_time_days: string;
  preferred_incoterms: string[];
  title: string;
  meta_title: string;
  meta_description: string;
  tldr_summary: string;
  customs_notes_html: string;
  logistics_guide_html: string;
  faq_json: { question: string; answer: string }[];
  featured_product_ids: string[];
  views: number;
}

export interface Stats {
  total_products: number;
  total_blog_posts: number;
  total_views: number;
  featured_posts: number;
  total_silos?: number;
  total_quotes?: number;
}

export interface Message {
  id: string;
  full_name: string;
  email: string;
  company_name?: string;
  country?: string;
  phone_number?: string;
  subject: string;
  message_content: string;
  status: "Yeni" | "Okundu" | "Cevaplandı" | "Arşivlendi";
  created_at: string;
  updated_at: string;
  ip_address?: string;
}

function localizeOverlay(
  translations: TranslationsMap | null | undefined,
  locale?: SupportedLocale
): LocalizedTextBlock | null {
  if (!locale || locale === "en" || !translations) return null;
  return translations[locale] || null;
}

// ============================================================================
// COMPANY SETTINGS
// ============================================================================

export async function getCompanySettings(): Promise<PublicCompanySettings> {
  if (isDatabaseConfigured()) {
    try {
      const row = await prisma.siteSetting.findUnique({ where: { key: "company.profile" } });
      if (row?.valueJson && typeof row.valueJson === "object") {
        return {
          ...DEFAULT_COMPANY_SETTINGS,
          ...(row.valueJson as Partial<PublicCompanySettings>),
        };
      }
    } catch {
      // fallback to default
    }
  }
  return DEFAULT_COMPANY_SETTINGS;
}

// ============================================================================
// SILOS (MULTI-VERTICAL HUBS)
// ============================================================================

export async function getSilos(locale: SupportedLocale = "en"): Promise<SiloRecord[]> {
  if (isDatabaseConfigured()) {
    try {
      const rows = await prisma.silo.findMany({
        where: { isActive: true },
        orderBy: [{ sortOrder: "asc" }, { priorityWeight: "desc" }],
        include: {
          _count: { select: { products: true, categories: true } },
        },
      });

      if (rows.length > 0) {
        return rows.map((s) => {
          const tMap = (s.translationsJson as TranslationsMap | null) || null;
          const loc = localizeOverlay(tMap, locale);
          return {
            id: s.id,
            slug: s.slug,
            name: loc?.name || s.name,
            tagline: loc?.tagline || s.tagline || "",
            description: loc?.description || s.description || "",
            heroImage: s.heroImage || "/abouthero.png",
            accentColor: s.accentColor,
            iconName: s.iconName,
            priorityWeight: s.priorityWeight,
            isPrimaryLocomotive: s.isPrimaryLocomotive,
            sortOrder: s.sortOrder,
            defaultIncoterms: s.defaultIncoterms,
            certificationsList: s.certificationsList,
            seoTitle: loc?.seoTitle || s.seoTitle || s.name,
            seoDescription: loc?.seoDescription || s.seoDescription || s.description || "",
            pillarHtml: loc?.pillarHtml || s.pillarHtml || "",
            faqJson: loc?.faqJson || (Array.isArray(s.faqJson) ? (s.faqJson as Array<{ question: string; answer: string }>) : []),
            translationsJson: tMap,
            productCount: s._count.products,
            categoryCount: s._count.categories,
          };
        });
      }
    } catch {
      // fallback to seed catalog
    }
  }

  return INITIAL_SILOS.map((s) => {
    const loc = localizeOverlay(s.translationsJson, locale);
    return {
      ...s,
      name: loc?.name || s.name,
      tagline: loc?.tagline || s.tagline,
      description: loc?.description || s.description,
      seoTitle: loc?.seoTitle || s.seoTitle,
      seoDescription: loc?.seoDescription || s.seoDescription,
      pillarHtml: loc?.pillarHtml || s.pillarHtml,
      faqJson: loc?.faqJson || s.faqJson,
      productCount: INITIAL_PRODUCTS.filter((p) => p.siloId === s.id).length,
      categoryCount: INITIAL_CATEGORIES.filter((c) => c.siloId === s.id).length,
    };
  });
}

export async function getSiloBySlug(slug: string, locale: SupportedLocale = "en"): Promise<SiloRecord | null> {
  const silos = await getSilos(locale);
  return silos.find((s) => s.slug === slug) || null;
}

// ============================================================================
// CATEGORIES
// ============================================================================

export async function getCategories(filters?: {
  siloSlug?: string;
  siloId?: string;
  sortBy?: string;
  sortOrder?: "asc" | "desc";
}): Promise<Category[]> {
  if (isDatabaseConfigured()) {
    try {
      const rows = await prisma.category.findMany({
        where: {
          isActive: true,
          ...(filters?.siloId ? { siloId: filters.siloId } : {}),
          ...(filters?.siloSlug ? { silo: { slug: filters.siloSlug } } : {}),
        },
        orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
        include: {
          silo: { select: { slug: true } },
          _count: { select: { products: true } },
        },
      });

      if (rows.length > 0) {
        return rows.map((c) => ({
          id: c.id,
          silo_id: c.siloId,
          silo_slug: c.silo.slug,
          name: c.name,
          slug: c.slug,
          description: c.description,
          image: c.image,
          order: c.sortOrder,
          seo_title: c.seoTitle,
          seo_description: c.seoDescription,
          buying_guide_html: c.buyingGuideHtml,
          created_at: c.createdAt.toISOString(),
          updated_at: c.updatedAt.toISOString(),
          product_count: c._count.products,
        }));
      }
    } catch {
      // fallback
    }
  }

  const siloMap = new Map(INITIAL_SILOS.map((s) => [s.id, s]));
  return INITIAL_CATEGORIES.filter((c) => {
    if (filters?.siloId && c.siloId !== filters.siloId) return false;
    if (filters?.siloSlug && siloMap.get(c.siloId)?.slug !== filters.siloSlug) return false;
    return true;
  }).map((c) => ({
    id: c.id,
    silo_id: c.siloId,
    silo_slug: siloMap.get(c.siloId)?.slug || "agricultural-machinery",
    name: c.name,
    slug: c.slug,
    description: c.description,
    image: "/abouthero.png",
    order: c.sortOrder,
    seo_title: c.seoTitle,
    seo_description: c.seoDescription,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    product_count: INITIAL_PRODUCTS.filter((p) => p.categoryId === c.id).length,
  }));
}

export async function getCategory(idOrSlug: string): Promise<Category | null> {
  const all = await getCategories();
  return all.find((c) => c.id === idOrSlug || c.slug === idOrSlug) || null;
}

export async function createCategory(data: {
  name: string;
  slug: string;
  silo_id?: string;
  description?: string | null;
  image?: string | null;
  order?: number;
}): Promise<Category> {
  const siloId = data.silo_id || "silo-agri-machinery";
  const created = await prisma.category.create({
    data: {
      siloId,
      name: data.name,
      slug: data.slug,
      description: data.description || null,
      image: data.image || null,
      sortOrder: data.order || 0,
    },
    include: { silo: { select: { slug: true } } },
  });

  return {
    id: created.id,
    silo_id: created.siloId,
    silo_slug: created.silo.slug,
    name: created.name,
    slug: created.slug,
    description: created.description,
    image: created.image,
    order: created.sortOrder,
    created_at: created.createdAt.toISOString(),
    updated_at: created.updatedAt.toISOString(),
    product_count: 0,
  };
}

export async function updateCategory(id: string, data: Partial<Category>): Promise<Category> {
  const updated = await prisma.category.update({
    where: { id },
    data: {
      ...(data.name !== undefined ? { name: data.name } : {}),
      ...(data.slug !== undefined ? { slug: data.slug } : {}),
      ...(data.silo_id !== undefined ? { siloId: data.silo_id } : {}),
      ...(data.description !== undefined ? { description: data.description } : {}),
      ...(data.image !== undefined ? { image: data.image } : {}),
      ...(data.order !== undefined ? { sortOrder: data.order } : {}),
    },
    include: { silo: { select: { slug: true } } },
  });

  return {
    id: updated.id,
    silo_id: updated.siloId,
    silo_slug: updated.silo.slug,
    name: updated.name,
    slug: updated.slug,
    description: updated.description,
    image: updated.image,
    order: updated.sortOrder,
    created_at: updated.createdAt.toISOString(),
    updated_at: updated.updatedAt.toISOString(),
  };
}

export async function deleteCategory(id: string): Promise<void> {
  await prisma.category.delete({ where: { id } });
}

// ============================================================================
// PRODUCTS (WITH MANUFACTURER CONFIDENTIALITY SHIELD)
// ============================================================================

function computeB2bSeoMetrics(p: Product, blogCount: number): Product {
  let score = 0;
  const hasMeta = Boolean(p.meta_description && p.meta_description.trim().length >= 80);
  if (hasMeta) score += 25;
  if (p.hs_code && p.moq && p.container_capacity) score += 25;
  if (p.technical_specs.length >= 4) score += 20;
  if (p.images.length > 0 && p.images.every((img) => img.alt && img.alt.trim().length > 5)) score += 15;
  if (blogCount >= 1) score += 15;

  return {
    ...p,
    has_meta_description: hasMeta,
    has_blog_content: blogCount > 0,
    seo_score: Math.min(100, score),
    keyword_density: 1.8,
  };
}

export async function getProducts(filters?: {
  siloSlug?: string;
  siloId?: string;
  category?: string;
  categorySlug?: string;
  search?: string;
  is_featured?: boolean;
  limit?: number;
  sortBy?: string;
  sortOrder?: string;
  include_seo?: boolean;
  includeInternalSecrets?: boolean; // ONLY true in Admin APIs / Compliance scanner
  includeInactive?: boolean;
  locale?: SupportedLocale;
}): Promise<Product[]> {
  const exposeSecrets = Boolean(filters?.includeInternalSecrets);

  if (isDatabaseConfigured()) {
    try {
      const rows = await prisma.product.findMany({
        where: {
          ...(filters?.includeInactive ? {} : { status: "active" }),
          ...(filters?.siloId ? { siloId: filters.siloId } : {}),
          ...(filters?.siloSlug ? { silo: { slug: filters.siloSlug } } : {}),
          ...(filters?.category && filters.category !== "all"
            ? { OR: [{ categoryId: filters.category }, { category: { slug: filters.category } }] }
            : {}),
          ...(filters?.categorySlug ? { category: { slug: filters.categorySlug } } : {}),
          ...(filters?.is_featured ? { isFeatured: true } : {}),
          ...(filters?.search
            ? {
                OR: [
                  { name: { contains: filters.search, mode: "insensitive" } },
                  { shortSummary: { contains: filters.search, mode: "insensitive" } },
                  { hsCode: { contains: filters.search, mode: "insensitive" } },
                  { richDescription: { contains: filters.search, mode: "insensitive" } },
                ],
              }
            : {}),
        },
        orderBy:
          filters?.sortBy === "views"
            ? { views: filters.sortOrder === "asc" ? "asc" : "desc" }
            : filters?.sortBy === "name"
              ? { name: filters.sortOrder === "desc" ? "desc" : "asc" }
              : [{ isFeatured: "desc" }, { createdAt: "desc" }],
        ...(filters?.limit ? { take: filters.limit } : {}),
        include: {
          silo: { select: { id: true, slug: true, name: true } },
          category: { select: { id: true, slug: true, name: true } },
        },
      });

      if (rows.length > 0) {
        let mapped: Product[] = rows.map((r) => {
          const tMap = (r.translationsJson as TranslationsMap | null) || null;
          const loc = localizeOverlay(tMap, filters?.locale);
          const safePublicManufacturer = r.hideManufacturer
            ? r.publicBrandName || "Azul Global Trade — Verified Turkish OEM"
            : r.internalManufacturerName || r.publicBrandName;

          return {
            id: r.id,
            silo_id: r.siloId,
            silo_slug: r.silo.slug,
            silo_name: r.silo.name,
            name: loc?.name || r.name,
            slug: r.slug,
            sku_code: r.skuCode,
            category_id: r.categoryId || "",
            category_name: r.category?.name || r.silo.name,
            category_slug: r.category?.slug || "",
            manufacturer: safePublicManufacturer,
            public_brand_name: r.publicBrandName,
            ...(exposeSecrets ? { internal_manufacturer_name: r.internalManufacturerName } : {}),
            hide_manufacturer: r.hideManufacturer,
            price: r.priceDisplay,
            price_display_mode: r.priceDisplayMode,
            fob_price_min: r.fobPriceMin ? Number(r.fobPriceMin) : null,
            fob_price_max: r.fobPriceMax ? Number(r.fobPriceMax) : null,
            currency: r.currency,
            hs_code: r.hsCode,
            moq: r.moq,
            supply_ability: r.supplyAbility,
            lead_time_days: r.leadTimeDays,
            incoterms: r.incoterms,
            port_of_loading: r.portOfLoading,
            container_capacity: r.containerCapacity,
            country_of_origin: r.countryOfOrigin,
            certifications: r.certifications,
            warranty_months: r.warrantyMonths,
            oem_available: r.oemAvailable,
            short_summary: loc?.shortSummary || r.shortSummary,
            rich_description: loc?.richDescription || r.richDescription,
            technical_specs: Array.isArray(r.technicalSpecsJson)
              ? (r.technicalSpecsJson as { title: string; value: string }[])
              : [],
            additional_info: Array.isArray(r.additionalInfoJson)
              ? (r.additionalInfoJson as { title: string; content: string }[])
              : [],
            faq_json:
              loc?.faqJson ||
              (Array.isArray(r.faqJson) ? (r.faqJson as { question: string; answer: string }[]) : []),
            features: r.features,
            images: Array.isArray(r.imagesJson) ? (r.imagesJson as unknown as ImageInfo[]) : [],
            videos: r.videos,
            pdf_document: r.pdfDocument,
            badge: r.badge,
            status: r.status,
            views: r.views,
            created_at: r.createdAt.toISOString(),
            updated_at: r.updatedAt.toISOString(),
            is_featured: r.isFeatured,
            is_seo_locked: r.isSeoLocked,
            ai_seo_status: r.aiSeoStatus,
            meta_title: loc?.seoTitle || r.metaTitle,
            meta_description: loc?.seoDescription || r.metaDescription,
            seo_info: {
              primary_keyword: r.primaryKeyword || r.name.toLowerCase(),
              long_tail_keywords: r.longTailKeywords,
              meta_description: r.metaDescription || "",
              related_topics: r.relatedTopics,
            },
            structured_data: (r.structuredDataJson as Record<string, unknown> | null) || null,
            translations_json: tMap,
          };
        });

        if (filters?.include_seo) {
          mapped = mapped.map((p) => computeB2bSeoMetrics(p, 1));
        }

        return mapped;
      }
    } catch {
      // fallback to seed catalog
    }
  }

  // Fallback to deterministic seed catalog (allows full SSR build & local preview even before DB container starts)
  const siloMap = new Map(INITIAL_SILOS.map((s) => [s.id, s]));
  const catMap = new Map(INITIAL_CATEGORIES.map((c) => [c.id, c]));

  let list = INITIAL_PRODUCTS.filter((p) => {
    const silo = siloMap.get(p.siloId);
    const cat = catMap.get(p.categoryId);
    if (filters?.siloId && p.siloId !== filters.siloId) return false;
    if (filters?.siloSlug && silo?.slug !== filters.siloSlug) return false;
    if (
      filters?.category &&
      filters.category !== "all" &&
      p.categoryId !== filters.category &&
      cat?.slug !== filters.category
    ) {
      return false;
    }
    if (filters?.categorySlug && cat?.slug !== filters.categorySlug) return false;
    if (filters?.is_featured && !p.isFeatured) return false;
    if (filters?.search) {
      const q = filters.search.toLowerCase();
      const hay = `${p.name} ${p.shortSummary} ${p.hsCode} ${p.primaryKeyword}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  }).map((p): Product => {
    const silo = siloMap.get(p.siloId) || INITIAL_SILOS[0];
    const cat = catMap.get(p.categoryId);
    const safeBrand = p.hideManufacturer ? p.publicBrandName : p.internalManufacturerName;

    return {
      id: p.id,
      silo_id: p.siloId,
      silo_slug: silo.slug,
      silo_name: silo.name,
      name: p.name,
      slug: p.slug,
      sku_code: p.skuCode,
      category_id: p.categoryId,
      category_name: cat?.name || silo.name,
      category_slug: cat?.slug || "",
      manufacturer: safeBrand,
      public_brand_name: p.publicBrandName,
      ...(exposeSecrets ? { internal_manufacturer_name: p.internalManufacturerName } : {}),
      hide_manufacturer: p.hideManufacturer,
      price: p.priceDisplay,
      price_display_mode: p.priceDisplayMode,
      fob_price_min: p.fobPriceMin ?? null,
      fob_price_max: p.fobPriceMax ?? null,
      currency: "USD",
      hs_code: p.hsCode,
      moq: p.moq,
      supply_ability: p.supplyAbility,
      lead_time_days: p.leadTimeDays,
      incoterms: p.incoterms,
      port_of_loading: p.portOfLoading,
      container_capacity: p.containerCapacity,
      country_of_origin: "Turkey",
      certifications: p.certifications,
      warranty_months: p.warrantyMonths,
      oem_available: true,
      short_summary: p.shortSummary,
      rich_description: p.richDescription,
      technical_specs: p.technicalSpecsJson,
      additional_info: [],
      faq_json: p.faqJson,
      features: p.features,
      images: p.imagesJson,
      videos: [],
      pdf_document: null,
      badge: p.badge || null,
      status: "active",
      views: 140,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      is_featured: p.isFeatured,
      is_seo_locked: false,
      ai_seo_status: "PENDING",
      meta_title: p.metaTitle,
      meta_description: p.metaDescription,
      seo_info: {
        primary_keyword: p.primaryKeyword,
        long_tail_keywords: p.longTailKeywords,
        meta_description: p.metaDescription,
        related_topics: p.relatedTopics,
      },
      structured_data: null,
    };
  });

  if (filters?.include_seo) {
    list = list.map((p) => computeB2bSeoMetrics(p, 1));
  }
  if (filters?.limit) {
    list = list.slice(0, filters.limit);
  }
  return list;
}

export async function getProduct(id: string, includeInternalSecrets = false): Promise<Product | null> {
  const all = await getProducts({ includeInternalSecrets, includeInactive: true });
  return all.find((p) => p.id === id || p.slug === id) || null;
}

export async function getProductBySlug(
  slug: string,
  options?: { locale?: SupportedLocale; includeInternalSecrets?: boolean }
): Promise<Product | null> {
  const all = await getProducts({
    locale: options?.locale,
    includeInternalSecrets: options?.includeInternalSecrets,
    includeInactive: Boolean(options?.includeInternalSecrets),
  });
  return all.find((p) => p.slug === slug || p.id === slug) || null;
}

export async function getConfidentialManufacturerNames(): Promise<string[]> {
  if (isDatabaseConfigured()) {
    try {
      const rows = await prisma.product.findMany({
        where: { hideManufacturer: true },
        select: { internalManufacturerName: true },
      });
      const names = rows
        .map((r) => r.internalManufacturerName.trim())
        .filter((n) => n.length >= 3);
      if (names.length > 0) return [...new Set(names)];
    } catch {
      // fallback
    }
  }
  return [
    ...new Set(
      INITIAL_PRODUCTS.filter((p) => p.hideManufacturer)
        .map((p) => p.internalManufacturerName.trim())
        .filter((n) => n.length >= 3)
    ),
  ];
}

export async function createProduct(input: Record<string, unknown>): Promise<Product> {
  const siloId = String(input.silo_id || "silo-agri-machinery");
  const hideManufacturer = input.hide_manufacturer !== undefined ? Boolean(input.hide_manufacturer) : true;
  const internalMfg = String(input.internal_manufacturer_name || input.manufacturer || "").trim();
  const publicBrand = String(
    input.public_brand_name || "Azul Global Trade — Verified Turkish OEM"
  ).trim();

  const seoInfo = (input.seo_info as SeoInfo | undefined) || undefined;

  const created = await prisma.product.create({
    data: {
      siloId,
      categoryId: input.category_id ? String(input.category_id) : null,
      slug: String(input.slug),
      skuCode: input.sku_code ? String(input.sku_code) : null,
      name: String(input.name),
      internalManufacturerName: internalMfg,
      publicBrandName: publicBrand,
      hideManufacturer,
      priceDisplay: String(input.price || "Request FOB / CIF Quote"),
      priceDisplayMode: String(input.price_display_mode || "RFQ_ONLY"),
      hsCode: input.hs_code ? String(input.hs_code) : null,
      moq: String(input.moq || "1 Unit"),
      supplyAbility: input.supply_ability ? String(input.supply_ability) : null,
      leadTimeDays: String(input.lead_time_days || "15 - 25 Business Days"),
      incoterms: Array.isArray(input.incoterms) ? (input.incoterms as string[]) : ["FOB", "CIF", "EXW"],
      portOfLoading: String(input.port_of_loading || "Mersin / Izmir Port, Turkey"),
      containerCapacity: input.container_capacity ? String(input.container_capacity) : null,
      certifications: Array.isArray(input.certifications) ? (input.certifications as string[]) : ["CE", "ISO 9001:2015"],
      shortSummary: input.short_summary ? String(input.short_summary) : null,
      richDescription: String(input.rich_description || ""),
      features: Array.isArray(input.features) ? (input.features as string[]) : [],
      technicalSpecsJson: (input.technical_specs as object) || [],
      additionalInfoJson: (input.additional_info as object) || [],
      faqJson: (input.faq_json as object) || [],
      imagesJson: (input.images as object) || [],
      videos: Array.isArray(input.videos) ? (input.videos as string[]) : [],
      pdfDocument: input.pdf_document ? String(input.pdf_document) : null,
      badge: input.badge ? String(input.badge) : null,
      status: String(input.status || "active"),
      isFeatured: Boolean(input.is_featured),
      isSeoLocked: Boolean(input.is_seo_locked),
      ...(input.is_seo_locked ? { aiSeoStatus: "LOCKED" } : {}),
      metaTitle: input.meta_title ? String(input.meta_title) : null,
      metaDescription: input.meta_description
        ? String(input.meta_description)
        : seoInfo?.meta_description || null,
      primaryKeyword: seoInfo?.primary_keyword || null,
      longTailKeywords: seoInfo?.long_tail_keywords || [],
      relatedTopics: seoInfo?.related_topics || [],
      structuredDataJson: (input.structured_data as object) || undefined,
    },
  });

  const fetched = await getProduct(created.id, true);
  if (!fetched) throw new Error("Created product could not be reloaded");
  return fetched;
}

export async function updateProduct(id: string, input: Record<string, unknown>): Promise<Product> {
  const seoInfo = (input.seo_info as SeoInfo | undefined) || undefined;
  await prisma.product.update({
    where: { id },
    data: {
      ...(input.silo_id !== undefined ? { siloId: String(input.silo_id) } : {}),
      ...(input.category_id !== undefined ? { categoryId: input.category_id ? String(input.category_id) : null } : {}),
      ...(input.slug !== undefined ? { slug: String(input.slug) } : {}),
      ...(input.name !== undefined ? { name: String(input.name) } : {}),
      ...(input.internal_manufacturer_name !== undefined
        ? { internalManufacturerName: String(input.internal_manufacturer_name) }
        : input.manufacturer !== undefined
          ? { internalManufacturerName: String(input.manufacturer) }
          : {}),
      ...(input.public_brand_name !== undefined ? { publicBrandName: String(input.public_brand_name) } : {}),
      ...(input.hide_manufacturer !== undefined ? { hideManufacturer: Boolean(input.hide_manufacturer) } : {}),
      ...(input.price !== undefined ? { priceDisplay: String(input.price) } : {}),
      ...(input.hs_code !== undefined ? { hsCode: input.hs_code ? String(input.hs_code) : null } : {}),
      ...(input.moq !== undefined ? { moq: String(input.moq) } : {}),
      ...(input.supply_ability !== undefined ? { supplyAbility: input.supply_ability ? String(input.supply_ability) : null } : {}),
      ...(input.lead_time_days !== undefined ? { leadTimeDays: String(input.lead_time_days) } : {}),
      ...(input.port_of_loading !== undefined ? { portOfLoading: String(input.port_of_loading) } : {}),
      ...(input.container_capacity !== undefined ? { containerCapacity: input.container_capacity ? String(input.container_capacity) : null } : {}),
      ...(input.certifications !== undefined && Array.isArray(input.certifications)
        ? { certifications: input.certifications as string[] }
        : {}),
      ...(input.short_summary !== undefined ? { shortSummary: input.short_summary ? String(input.short_summary) : null } : {}),
      ...(input.rich_description !== undefined ? { richDescription: String(input.rich_description) } : {}),
      ...(input.features !== undefined && Array.isArray(input.features) ? { features: input.features as string[] } : {}),
      ...(input.technical_specs !== undefined ? { technicalSpecsJson: input.technical_specs as object } : {}),
      ...(input.additional_info !== undefined ? { additionalInfoJson: input.additional_info as object } : {}),
      ...(input.images !== undefined ? { imagesJson: input.images as object } : {}),
      ...(input.videos !== undefined && Array.isArray(input.videos) ? { videos: input.videos as string[] } : {}),
      ...(input.pdf_document !== undefined ? { pdfDocument: input.pdf_document ? String(input.pdf_document) : null } : {}),
      ...(input.badge !== undefined ? { badge: input.badge ? String(input.badge) : null } : {}),
      ...(input.status !== undefined ? { status: String(input.status) } : {}),
      ...(input.is_featured !== undefined ? { isFeatured: Boolean(input.is_featured) } : {}),
      ...(input.is_seo_locked !== undefined
        ? {
            isSeoLocked: Boolean(input.is_seo_locked),
            aiSeoStatus: Boolean(input.is_seo_locked) ? "LOCKED" : "APPROVED",
          }
        : {}),
      ...(input.meta_title !== undefined ? { metaTitle: input.meta_title ? String(input.meta_title) : null } : {}),
      ...(input.meta_description !== undefined
        ? { metaDescription: input.meta_description ? String(input.meta_description) : null }
        : seoInfo?.meta_description !== undefined
          ? { metaDescription: seoInfo.meta_description }
          : {}),
      ...(seoInfo?.primary_keyword !== undefined ? { primaryKeyword: seoInfo.primary_keyword } : {}),
      ...(seoInfo?.long_tail_keywords !== undefined ? { longTailKeywords: seoInfo.long_tail_keywords } : {}),
      ...(seoInfo?.related_topics !== undefined ? { relatedTopics: seoInfo.related_topics } : {}),
      ...(input.translations_json !== undefined ? { translationsJson: input.translations_json as object } : {}),
    },
  });

  const reloaded = await getProduct(id, true);
  if (!reloaded) throw new Error("Updated product not found");
  return reloaded;
}

export async function deleteProduct(id: string): Promise<void> {
  await prisma.product.delete({ where: { id } });
}

export async function incrementProductViews(id: string): Promise<void> {
  if (!isDatabaseConfigured()) return;
  try {
    await prisma.product.update({
      where: { id },
      data: { views: { increment: 1 } },
    });
  } catch {
    // ignore non-critical telemetry errors
  }
}

// ============================================================================
// COUNTRY × SILO TRADE HUBS (PROGRAMMATIC B2B LANDING PAGES)
// ============================================================================

export async function getCountryTradeHubs(filters?: {
  siloSlug?: string;
  countrySlug?: string;
}): Promise<CountryTradeHubRecord[]> {
  if (isDatabaseConfigured()) {
    try {
      const rows = await prisma.countryTradeHub.findMany({
        where: {
          status: "published",
          ...(filters?.siloSlug ? { silo: { slug: filters.siloSlug } } : {}),
          ...(filters?.countrySlug ? { countrySlug: filters.countrySlug } : {}),
        },
        include: { silo: { select: { id: true, slug: true, name: true } } },
        orderBy: { createdAt: "desc" },
      });

      if (rows.length > 0) {
        return rows.map((h) => ({
          id: h.id,
          silo_id: h.siloId,
          silo_slug: h.silo.slug,
          silo_name: h.silo.name,
          country_code: h.countryCode,
          country_name: h.countryName,
          country_slug: h.countrySlug,
          region_label: h.regionLabel,
          target_ports: h.targetPorts,
          transit_time_days: h.transitTimeDays,
          preferred_incoterms: h.preferredIncoterms,
          title: h.title,
          meta_title: h.metaTitle || h.title,
          meta_description: h.metaDescription || h.tldrSummary || "",
          tldr_summary: h.tldrSummary || "",
          customs_notes_html: h.customsNotesHtml || "",
          logistics_guide_html: h.logisticsGuideHtml || "",
          faq_json: Array.isArray(h.faqJson) ? (h.faqJson as { question: string; answer: string }[]) : [],
          featured_product_ids: h.featuredProductIds,
          views: h.views,
        }));
      }
    } catch {
      // fallback
    }
  }

  const siloMap = new Map(INITIAL_SILOS.map((s) => [s.id, s]));
  return INITIAL_COUNTRY_HUBS.filter((h) => {
    const silo = siloMap.get(h.siloId);
    if (filters?.siloSlug && silo?.slug !== filters.siloSlug) return false;
    if (filters?.countrySlug && h.countrySlug !== filters.countrySlug) return false;
    return true;
  }).map((h) => {
    const silo = siloMap.get(h.siloId) || INITIAL_SILOS[0];
    return {
      id: h.id,
      silo_id: h.siloId,
      silo_slug: silo.slug,
      silo_name: silo.name,
      country_code: h.countryCode,
      country_name: h.countryName,
      country_slug: h.countrySlug,
      region_label: h.regionLabel,
      target_ports: h.targetPorts,
      transit_time_days: h.transitTimeDays,
      preferred_incoterms: h.preferredIncoterms,
      title: h.title,
      meta_title: h.metaTitle,
      meta_description: h.metaDescription,
      tldr_summary: h.tldrSummary,
      customs_notes_html: h.customsNotesHtml,
      logistics_guide_html: h.logisticsGuideHtml,
      faq_json: h.faqJson,
      featured_product_ids: h.featuredProductIds,
      views: 85,
    };
  });
}

export async function getCountryTradeHub(
  siloSlug: string,
  countrySlug: string
): Promise<CountryTradeHubRecord | null> {
  const list = await getCountryTradeHubs({ siloSlug, countrySlug });
  return list[0] || null;
}

// ============================================================================
// SILO-ISOLATED BLOG & B2B EXPORT GUIDES
// ============================================================================

export async function getBlogPosts(filters?: {
  siloSlug?: string;
  siloId?: string;
  category?: string;
  search?: string;
  limit?: number;
  excludeId?: string;
  includeDrafts?: boolean;
  locale?: SupportedLocale;
}): Promise<BlogPost[]> {
  if (isDatabaseConfigured()) {
    try {
      const rows = await prisma.blogPost.findMany({
        where: {
          ...(filters?.includeDrafts ? {} : { status: "published" }),
          ...(filters?.siloId ? { siloId: filters.siloId } : {}),
          ...(filters?.siloSlug ? { silo: { slug: filters.siloSlug } } : {}),
          ...(filters?.category && filters.category !== "All Categories" ? { category: filters.category } : {}),
          ...(filters?.excludeId ? { id: { not: filters.excludeId } } : {}),
          ...(filters?.search
            ? {
                OR: [
                  { title: { contains: filters.search, mode: "insensitive" } },
                  { content: { contains: filters.search, mode: "insensitive" } },
                ],
              }
            : {}),
        },
        orderBy: { publishDate: "desc" },
        ...(filters?.limit ? { take: filters.limit } : {}),
        include: { silo: { select: { slug: true, name: true } } },
      });

      if (rows.length > 0) {
        return rows.map((p) => {
          const tMap = (p.translationsJson as TranslationsMap | null) || null;
          const loc = localizeOverlay(tMap, filters?.locale);
          return {
            id: p.id,
            silo_id: p.siloId,
            silo_slug: p.silo?.slug || "agricultural-machinery",
            silo_name: p.silo?.name || "Agricultural & Livestock Machinery",
            title: loc?.title || p.title,
            slug: p.slug,
            meta_title: loc?.seoTitle || p.metaTitle,
            meta_description: loc?.seoDescription || p.metaDescription,
            focus_keyword: p.focusKeyword,
            cluster_key: p.clusterKey,
            content_role: p.contentRole,
            tldr_summary: loc?.tldrSummary || p.tldrSummary,
            excerpt: loc?.excerpt || p.excerpt,
            content: loc?.content || p.content,
            faq_json:
              loc?.faqJson ||
              (Array.isArray(p.faqJson) ? (p.faqJson as { question: string; answer: string }[]) : []),
            author: p.author,
            author_role: p.authorRole,
            category: p.category,
            tags: p.tags,
            image: p.image || "/abouthero.png",
            featured: p.featured,
            views: p.views,
            likes: p.likes,
            comments: p.comments,
            status: p.status,
            publish_date: p.publishDate.toISOString(),
            read_time: p.readTime,
            created_at: p.createdAt.toISOString(),
            updated_at: p.updatedAt.toISOString(),
            related_products: Array.isArray(p.relatedProductsJson)
              ? (p.relatedProductsJson as { id: string; name: string; slug: string; siloSlug?: string }[])
              : [],
            translations_json: tMap,
          };
        });
      }
    } catch {
      // fallback
    }
  }

  const siloMap = new Map(INITIAL_SILOS.map((s) => [s.id, s]));
  let posts = INITIAL_BLOG_POSTS.filter((p) => {
    const silo = siloMap.get(p.siloId);
    if (filters?.siloId && p.siloId !== filters.siloId) return false;
    if (filters?.siloSlug && silo?.slug !== filters.siloSlug) return false;
    if (filters?.category && filters.category !== "All Categories" && p.category !== filters.category) return false;
    if (filters?.excludeId && p.id === filters.excludeId) return false;
    if (filters?.search) {
      const q = filters.search.toLowerCase();
      if (!`${p.title} ${p.excerpt} ${p.content}`.toLowerCase().includes(q)) return false;
    }
    return true;
  }).map((p): BlogPost => {
    const silo = siloMap.get(p.siloId) || INITIAL_SILOS[0];
    return {
      id: p.id,
      silo_id: p.siloId,
      silo_slug: silo.slug,
      silo_name: silo.name,
      title: p.title,
      slug: p.slug,
      meta_title: p.metaTitle,
      meta_description: p.metaDescription,
      focus_keyword: p.focusKeyword,
      cluster_key: p.clusterKey,
      content_role: p.contentRole,
      tldr_summary: p.tldrSummary,
      excerpt: p.excerpt,
      content: p.content,
      faq_json: p.faqJson,
      author: "Azul Export Engineering Desk",
      author_role: "Senior International Trade & Machinery Specialist",
      category: p.category,
      tags: p.tags,
      image: p.image,
      featured: p.featured,
      views: 210,
      likes: 18,
      comments: 0,
      status: "published",
      publish_date: new Date().toISOString(),
      read_time: p.readTime,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      related_products: p.relatedProductsJson,
    };
  });

  if (filters?.limit) posts = posts.slice(0, filters.limit);
  return posts;
}

export async function getBlogPostBySlug(
  slug: string,
  locale: SupportedLocale = "en"
): Promise<BlogPost | null> {
  const all = await getBlogPosts({ includeDrafts: false, locale });
  return all.find((p) => p.slug === slug || p.id === slug) || null;
}

export async function getBlogPostById(id: string): Promise<BlogPost | null> {
  const all = await getBlogPosts({ includeDrafts: true });
  return all.find((p) => p.id === id || p.slug === id) || null;
}

export async function createBlogPost(input: Record<string, unknown>): Promise<BlogPost> {
  const created = await prisma.blogPost.create({
    data: {
      siloId: input.silo_id ? String(input.silo_id) : "silo-agri-machinery",
      slug: String(input.slug),
      title: String(input.title),
      metaTitle: input.meta_title ? String(input.meta_title) : String(input.title).slice(0, 185),
      metaDescription: input.meta_description
        ? String(input.meta_description)
        : String(input.excerpt || "").slice(0, 310),
      focusKeyword: input.focus_keyword ? String(input.focus_keyword) : null,
      clusterKey: String(input.cluster_key || "general"),
      contentRole: String(input.content_role || "CLUSTER"),
      tldrSummary: input.tldr_summary ? String(input.tldr_summary) : null,
      excerpt: String(input.excerpt || ""),
      content: String(input.content || ""),
      faqJson: (input.faq_json as object) || undefined,
      author: String(input.author || "Azul Export Engineering Desk"),
      authorRole: String(input.author_role || "Senior International Trade Specialist"),
      category: String(input.category || "Export Guides"),
      tags: Array.isArray(input.tags) ? (input.tags as string[]) : [],
      image: input.image ? String(input.image) : "/abouthero.png",
      featured: Boolean(input.featured),
      status: String(input.status || "published"),
      publishDate: input.publish_date ? new Date(String(input.publish_date)) : new Date(),
      readTime: String(input.read_time || "7 min read"),
      relatedProductsJson: (input.related_products as object) || [],
    },
  });

  const reloaded = await getBlogPostById(created.id);
  if (!reloaded) throw new Error("Created blog post could not be reloaded");
  return reloaded;
}

export async function updateBlogPost(id: string, input: Record<string, unknown>): Promise<BlogPost> {
  await prisma.blogPost.update({
    where: { id },
    data: {
      ...(input.silo_id !== undefined ? { siloId: input.silo_id ? String(input.silo_id) : null } : {}),
      ...(input.slug !== undefined ? { slug: String(input.slug) } : {}),
      ...(input.title !== undefined ? { title: String(input.title) } : {}),
      ...(input.meta_title !== undefined ? { metaTitle: input.meta_title ? String(input.meta_title) : null } : {}),
      ...(input.meta_description !== undefined
        ? { metaDescription: input.meta_description ? String(input.meta_description) : null }
        : {}),
      ...(input.tldr_summary !== undefined ? { tldrSummary: input.tldr_summary ? String(input.tldr_summary) : null } : {}),
      ...(input.excerpt !== undefined ? { excerpt: String(input.excerpt) } : {}),
      ...(input.content !== undefined ? { content: String(input.content) } : {}),
      ...(input.author !== undefined ? { author: String(input.author) } : {}),
      ...(input.author_role !== undefined ? { authorRole: String(input.author_role) } : {}),
      ...(input.category !== undefined ? { category: String(input.category) } : {}),
      ...(input.tags !== undefined && Array.isArray(input.tags) ? { tags: input.tags as string[] } : {}),
      ...(input.image !== undefined ? { image: input.image ? String(input.image) : null } : {}),
      ...(input.featured !== undefined ? { featured: Boolean(input.featured) } : {}),
      ...(input.status !== undefined ? { status: String(input.status) } : {}),
      ...(input.related_products !== undefined ? { relatedProductsJson: input.related_products as object } : {}),
      ...(input.translations_json !== undefined ? { translationsJson: input.translations_json as object } : {}),
    },
  });

  const reloaded = await getBlogPostById(id);
  if (!reloaded) throw new Error("Updated blog post not found");
  return reloaded;
}

export async function deleteBlogPost(id: string): Promise<void> {
  await prisma.blogPost.delete({ where: { id } });
}

export async function incrementBlogViews(id: string): Promise<void> {
  if (!isDatabaseConfigured()) return;
  try {
    await prisma.blogPost.update({ where: { id }, data: { views: { increment: 1 } } });
  } catch {
    // ignore
  }
}

export async function incrementBlogLikes(id: string): Promise<void> {
  if (!isDatabaseConfigured()) return;
  try {
    await prisma.blogPost.update({ where: { id }, data: { likes: { increment: 1 } } });
  } catch {
    // ignore
  }
}

// ============================================================================
// STATS, MESSAGES & B2B RFQ QUOTES
// ============================================================================

export async function getStats(): Promise<Stats> {
  const [products, posts, silos] = await Promise.all([
    getProducts(),
    getBlogPosts(),
    getSilos(),
  ]);

  let totalQuotes = 0;
  if (isDatabaseConfigured()) {
    try {
      totalQuotes = await prisma.quote.count();
    } catch {
      totalQuotes = 0;
    }
  }

  return {
    total_products: products.length,
    total_blog_posts: posts.length,
    total_views:
      products.reduce((acc, p) => acc + (p.views || 0), 0) +
      posts.reduce((acc, p) => acc + (p.views || 0), 0),
    featured_posts: posts.filter((p) => p.featured).length,
    total_silos: silos.length,
    total_quotes: totalQuotes,
  };
}

export async function getMessages(filters: {
  status?: string;
  sortBy?: string;
  sortOrder?: "asc" | "desc";
  search?: string;
  page?: number;
  limit?: number;
}): Promise<{ data: Message[]; count: number }> {
  if (!isDatabaseConfigured()) return { data: [], count: 0 };

  try {
    const page = filters.page || 1;
    const limit = filters.limit || 10;
    const where = {
      ...(filters.status && filters.status !== "Tümü" ? { status: filters.status } : {}),
      ...(filters.search
        ? {
            OR: [
              { fullName: { contains: filters.search, mode: "insensitive" as const } },
              { subject: { contains: filters.search, mode: "insensitive" as const } },
              { email: { contains: filters.search, mode: "insensitive" as const } },
            ],
          }
        : {}),
    };

    const [rows, count] = await Promise.all([
      prisma.contactMessage.findMany({
        where,
        orderBy: { createdAt: filters.sortOrder === "asc" ? "asc" : "desc" },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.contactMessage.count({ where }),
    ]);

    return {
      count,
      data: rows.map((m) => ({
        id: m.id,
        full_name: m.fullName,
        email: m.email,
        company_name: m.companyName || undefined,
        country: m.country || undefined,
        phone_number: m.phoneNumber || undefined,
        subject: m.subject,
        message_content: m.messageContent,
        status: m.status as Message["status"],
        created_at: m.createdAt.toISOString(),
        updated_at: m.updatedAt.toISOString(),
        ip_address: m.ipAddress || undefined,
      })),
    };
  } catch {
    return { data: [], count: 0 };
  }
}

export async function getMessageById(id: string): Promise<Message | null> {
  if (!isDatabaseConfigured()) return null;
  try {
    let m = await prisma.contactMessage.findUnique({ where: { id } });
    if (!m) return null;
    if (m.status === "Yeni") {
      m = await prisma.contactMessage.update({
        where: { id },
        data: { status: "Okundu" },
      });
    }
    return {
      id: m.id,
      full_name: m.fullName,
      email: m.email,
      company_name: m.companyName || undefined,
      country: m.country || undefined,
      phone_number: m.phoneNumber || undefined,
      subject: m.subject,
      message_content: m.messageContent,
      status: m.status as Message["status"],
      created_at: m.createdAt.toISOString(),
      updated_at: m.updatedAt.toISOString(),
      ip_address: m.ipAddress || undefined,
    };
  } catch {
    return null;
  }
}

export async function getQuotesAdmin() {
  if (!isDatabaseConfigured()) return [];
  try {
    const rows = await prisma.quote.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        items: true,
      },
    });

    return rows.map((q) => ({
      id: q.id,
      reference_code: q.referenceCode,
      customer_name: q.customerName,
      customer_email: q.customerEmail,
      company_name: q.companyName,
      phone_number: q.phoneNumber || q.whatsappNumber,
      destination_country: q.destinationCountry,
      destination_port: q.destinationPort,
      preferred_incoterm: q.preferredIncoterm,
      container_preference: q.containerPreference,
      message: q.message,
      status: q.status,
      created_at: q.createdAt.toISOString(),
      quote_items: q.items.map((it) => ({
        quantity: it.quantity,
        notes: it.notes,
        products: [
          {
            id: it.productSlug || it.productId || "",
            name: it.productName,
            manufacturer: it.hsCode ? `HS ${it.hsCode}` : "Azul Export",
          },
        ],
      })),
    }));
  } catch {
    return [];
  }
}
