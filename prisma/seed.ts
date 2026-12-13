import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import {
  DEFAULT_COMPANY_SETTINGS,
  INITIAL_BLOG_POSTS,
  INITIAL_CATEGORIES,
  INITIAL_COUNTRY_HUBS,
  INITIAL_PRODUCTS,
  INITIAL_SILOS,
} from "../lib/seed-data";

const prisma = new PrismaClient();

async function main() {
  console.log("🚀 Seeding Azul Global Trade Multi-Vertical B2B & Autonomous SEO database...");

  // 1. Seed Initial Super Admin
  const adminEmail = (process.env.ADMIN_INITIAL_EMAIL || "admin@azulglobaltrade.com").trim().toLowerCase();
  const adminPass = process.env.ADMIN_INITIAL_PASSWORD || "ChangeMe_Azul2026!";
  const passwordHash = await bcrypt.hash(adminPass, 12);

  await prisma.adminUser.upsert({
    where: { email: adminEmail },
    update: {},
    create: {
      email: adminEmail,
      name: "Azul Super Admin",
      passwordHash,
      role: "SUPER_ADMIN",
      isActive: true,
    },
  });
  console.log(`✅ Admin user ensured: ${adminEmail}`);

  // 2. Seed Company Settings
  await prisma.siteSetting.upsert({
    where: { key: "company.profile" },
    update: {},
    create: {
      key: "company.profile",
      group: "GENERAL",
      valueJson: DEFAULT_COMPANY_SETTINGS as unknown as object,
    },
  });

  // 3. Seed 4 Multi-Vertical Silos (Agricultural Machinery = 70% Priority Locomotive)
  for (const silo of INITIAL_SILOS) {
    await prisma.silo.upsert({
      where: { slug: silo.slug },
      update: {
        name: silo.name,
        tagline: silo.tagline,
        description: silo.description,
        priorityWeight: silo.priorityWeight,
        isPrimaryLocomotive: silo.isPrimaryLocomotive,
        seoTitle: silo.seoTitle,
        seoDescription: silo.seoDescription,
      },
      create: {
        id: silo.id,
        slug: silo.slug,
        name: silo.name,
        tagline: silo.tagline,
        description: silo.description,
        heroImage: silo.heroImage,
        accentColor: silo.accentColor,
        iconName: silo.iconName,
        priorityWeight: silo.priorityWeight,
        isPrimaryLocomotive: silo.isPrimaryLocomotive,
        sortOrder: silo.sortOrder,
        defaultIncoterms: silo.defaultIncoterms,
        certificationsList: silo.certificationsList,
        seoTitle: silo.seoTitle,
        seoDescription: silo.seoDescription,
        pillarHtml: silo.pillarHtml,
        faqJson: silo.faqJson,
        translationsJson: silo.translationsJson as unknown as object,
      },
    });
  }
  console.log(`✅ Seeded ${INITIAL_SILOS.length} isolated industry silos`);

  // 4. Seed Categories
  for (const cat of INITIAL_CATEGORIES) {
    await prisma.category.upsert({
      where: { slug: cat.slug },
      update: {
        name: cat.name,
        description: cat.description,
        siloId: cat.siloId,
      },
      create: {
        id: cat.id,
        siloId: cat.siloId,
        slug: cat.slug,
        name: cat.name,
        description: cat.description,
        sortOrder: cat.sortOrder,
        seoTitle: cat.seoTitle,
        seoDescription: cat.seoDescription,
      },
    });
  }
  console.log(`✅ Seeded ${INITIAL_CATEGORIES.length} B2B categories`);

  // 5. Seed B2B Products with Manufacturer Confidentiality Shield
  for (const prod of INITIAL_PRODUCTS) {
    await prisma.product.upsert({
      where: { slug: prod.slug },
      update: {
        siloId: prod.siloId,
        categoryId: prod.categoryId,
        hsCode: prod.hsCode,
        moq: prod.moq,
        containerCapacity: prod.containerCapacity,
      },
      create: {
        id: prod.id,
        siloId: prod.siloId,
        categoryId: prod.categoryId,
        slug: prod.slug,
        skuCode: prod.skuCode,
        name: prod.name,
        internalManufacturerName: prod.internalManufacturerName,
        publicBrandName: prod.publicBrandName,
        hideManufacturer: prod.hideManufacturer,
        priceDisplay: prod.priceDisplay,
        priceDisplayMode: prod.priceDisplayMode,
        fobPriceMin: prod.fobPriceMin,
        fobPriceMax: prod.fobPriceMax,
        hsCode: prod.hsCode,
        moq: prod.moq,
        supplyAbility: prod.supplyAbility,
        leadTimeDays: prod.leadTimeDays,
        incoterms: prod.incoterms,
        portOfLoading: prod.portOfLoading,
        containerCapacity: prod.containerCapacity,
        certifications: prod.certifications,
        warrantyMonths: prod.warrantyMonths,
        badge: prod.badge,
        isFeatured: prod.isFeatured,
        shortSummary: prod.shortSummary,
        richDescription: prod.richDescription,
        features: prod.features,
        technicalSpecsJson: prod.technicalSpecsJson,
        faqJson: prod.faqJson,
        imagesJson: prod.imagesJson,
        metaTitle: prod.metaTitle,
        metaDescription: prod.metaDescription,
        primaryKeyword: prod.primaryKeyword,
        longTailKeywords: prod.longTailKeywords,
        relatedTopics: prod.relatedTopics,
        aiSeoStatus: "APPROVED",
      },
    });
  }
  console.log(`✅ Seeded ${INITIAL_PRODUCTS.length} B2B export products (Manufacturer Confidentiality ON)`);

  // 6. Seed Programmatic Country × Silo Trade Hubs
  for (const hub of INITIAL_COUNTRY_HUBS) {
    await prisma.countryTradeHub.upsert({
      where: {
        siloId_countrySlug: {
          siloId: hub.siloId,
          countrySlug: hub.countrySlug,
        },
      },
      update: {
        title: hub.title,
        tldrSummary: hub.tldrSummary,
      },
      create: {
        id: hub.id,
        siloId: hub.siloId,
        countryCode: hub.countryCode,
        countryName: hub.countryName,
        countrySlug: hub.countrySlug,
        regionLabel: hub.regionLabel,
        targetPorts: hub.targetPorts,
        transitTimeDays: hub.transitTimeDays,
        preferredIncoterms: hub.preferredIncoterms,
        title: hub.title,
        metaTitle: hub.metaTitle,
        metaDescription: hub.metaDescription,
        tldrSummary: hub.tldrSummary,
        customsNotesHtml: hub.customsNotesHtml,
        logisticsGuideHtml: hub.logisticsGuideHtml,
        faqJson: hub.faqJson,
        featuredProductIds: hub.featuredProductIds,
      },
    });
  }
  console.log(`✅ Seeded ${INITIAL_COUNTRY_HUBS.length} Country × Silo trade hubs`);

  // 7. Seed Silo-Isolated B2B Technical Guides
  for (const post of INITIAL_BLOG_POSTS) {
    await prisma.blogPost.upsert({
      where: { slug: post.slug },
      update: {
        siloId: post.siloId,
        tldrSummary: post.tldrSummary,
      },
      create: {
        id: post.id,
        siloId: post.siloId,
        slug: post.slug,
        title: post.title,
        metaTitle: post.metaTitle,
        metaDescription: post.metaDescription,
        focusKeyword: post.focusKeyword,
        clusterKey: post.clusterKey,
        contentRole: post.contentRole,
        tldrSummary: post.tldrSummary,
        excerpt: post.excerpt,
        content: post.content,
        faqJson: post.faqJson,
        category: post.category,
        tags: post.tags,
        image: post.image,
        featured: post.featured,
        readTime: post.readTime,
        relatedProductsJson: post.relatedProductsJson,
      },
    });
  }
  console.log(`✅ Seeded ${INITIAL_BLOG_POSTS.length} Silo-isolated B2B engineering guides`);

  // 8. Seed Initial Multi-Geo B2B Keyword Targets
  const seedKeywords = [
    {
      siloId: "silo-agri-machinery",
      keyword: "vertical tmr feed mixer manufacturer turkey",
      targetLocale: "en",
      targetCountry: "GLOBAL",
      clusterKey: "tmr-feed-mixers",
      tier: 1,
      monthlySearchVolume: 480,
      opportunityScore: 92,
      targetUrl: "/en/agricultural-machinery/products/vertical-tmr-cattle-feed-mixer-wagon-12m3",
    },
    {
      siloId: "silo-agri-machinery",
      keyword: "import agricultural machinery from turkey to kenya",
      targetLocale: "en",
      targetCountry: "KE",
      clusterKey: "country-import-kenya",
      tier: 2,
      monthlySearchVolume: 320,
      opportunityScore: 89,
      targetUrl: "/en/agricultural-machinery/export-to/kenya",
    },
    {
      siloId: "silo-agri-machinery",
      keyword: "exportateur machine agricole turquie algerie",
      targetLocale: "fr",
      targetCountry: "DZ",
      clusterKey: "country-import-algeria",
      tier: 1,
      monthlySearchVolume: 590,
      opportunityScore: 94,
      targetUrl: "/fr/agricultural-machinery/export-to/algeria",
    },
    {
      siloId: "silo-agri-machinery",
      keyword: "استيراد الآلات الزراعية من تركيا",
      targetLocale: "ar",
      targetCountry: "SA",
      clusterKey: "mena-agri-import",
      tier: 1,
      monthlySearchVolume: 720,
      opportunityScore: 95,
      targetUrl: "/ar/agricultural-machinery",
    },
    {
      siloId: "silo-agri-machinery",
      keyword: "турецкая сельхозтехника кормосмеситель цена",
      targetLocale: "ru",
      targetCountry: "UZ",
      clusterKey: "cis-agri-import",
      tier: 2,
      monthlySearchVolume: 410,
      opportunityScore: 88,
      targetUrl: "/ru/agricultural-machinery/export-to/uzbekistan",
    },
    {
      siloId: "silo-food-commodities",
      keyword: "bulk turkish extra virgin olive oil flexitank exporter",
      targetLocale: "en",
      targetCountry: "US",
      clusterKey: "olive-oil-bulk",
      tier: 2,
      monthlySearchVolume: 390,
      opportunityScore: 84,
      targetUrl: "/en/food-commodities/products/aegean-cold-pressed-extra-virgin-olive-oil-bulk-private-label",
    },
  ];

  for (const kw of seedKeywords) {
    await prisma.seoKeywordTarget.upsert({
      where: {
        keyword_targetLocale_targetCountry: {
          keyword: kw.keyword,
          targetLocale: kw.targetLocale,
          targetCountry: kw.targetCountry,
        },
      },
      update: {},
      create: {
        siloId: kw.siloId,
        keyword: kw.keyword,
        normalizedKeyword: kw.keyword.toLowerCase(),
        targetLocale: kw.targetLocale,
        targetCountry: kw.targetCountry,
        clusterKey: kw.clusterKey,
        tier: kw.tier,
        monthlySearchVolume: kw.monthlySearchVolume,
        opportunityScore: kw.opportunityScore,
        targetUrl: kw.targetUrl,
        status: "ACTIVE",
      },
    });
  }

  console.log("🎉 Azul Global Trade database seed completed successfully!");
}

main()
  .catch((e) => {
    console.error("❌ Seed failed:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
