import crypto from "crypto";
import { prisma, isDatabaseConfigured } from "@/lib/db";
import {
  AZUL_ROLE_CHAINS,
  callLiteLlmChat,
  callLiteLlmEmbedding,
  listLiteLlmModels,
  type AzulAiRole,
} from "./litellm-client";
import {
  getContentEmbeddingHashes,
  getPgVectorHealth,
  recordModelHealthSnapshot,
  upsertContentEmbedding,
} from "./azul-pgvector";

export interface WatchdogStatusReport {
  litellmReachable: boolean;
  registeredModelsCount: number;
  providerBreakdown: Record<string, number>;
  pgvector: Awaited<ReturnType<typeof getPgVectorHealth>>;
  roleChecks: Array<{
    role: AzulAiRole;
    label: string;
    ok: boolean;
    modelUsed: string;
    provider: string;
    latencyMs: number;
  }>;
}

export async function runModelWatchdogCheck(livePing = false): Promise<WatchdogStatusReport> {
  const [modelsInfo, pgvector] = await Promise.all([listLiteLlmModels(), getPgVectorHealth()]);

  const roles: AzulAiRole[] = [
    "document-generator",
    "reasoning-model",
    "chat-model",
    "fast-model",
    "embedding-model",
  ];

  const roleChecks: WatchdogStatusReport["roleChecks"] = [];

  for (const role of roles) {
    const chain = AZUL_ROLE_CHAINS[role];
    if (!livePing) {
      const primary = chain.candidates[0];
      const available =
        modelsInfo.reachable &&
        (modelsInfo.models.length === 0 || modelsInfo.models.includes(primary.alias));
      roleChecks.push({
        role,
        label: chain.label,
        ok: available,
        modelUsed: primary.alias,
        provider: primary.provider,
        latencyMs: 0,
      });
      continue;
    }

    if (role === "embedding-model") {
      const t0 = Date.now();
      const emb = await callLiteLlmEmbedding("agricultural machinery export turkey");
      const latencyMs = Date.now() - t0;
      await recordModelHealthSnapshot({
        id: `wd-${role}-${Date.now()}`,
        modelAlias: "embedding-model",
        provider: "nvidia",
        status: emb.ok ? "OK" : "FALLBACK",
        latencyMs,
      });
      roleChecks.push({
        role,
        label: chain.label,
        ok: emb.ok,
        modelUsed: emb.mode === "litellm" ? "embedding-model" : "deterministic-768",
        provider: "nvidia",
        latencyMs,
      });
      continue;
    }

    const ping = await callLiteLlmChat({
      role,
      messages: [
        { role: "system", content: "Reply with OK." },
        { role: "user", content: "Ping" },
      ],
      maxTokens: 12,
      temperature: 0,
    });
    await recordModelHealthSnapshot({
      id: `wd-${role}-${Date.now()}`,
      modelAlias: ping.modelUsed,
      provider: ping.provider,
      status: ping.ok ? "OK" : "FAILED",
      latencyMs: ping.latencyMs,
      errorText: ping.error || null,
    });
    roleChecks.push({
      role,
      label: chain.label,
      ok: ping.ok,
      modelUsed: ping.modelUsed,
      provider: ping.provider,
      latencyMs: ping.latencyMs,
    });
  }

  return {
    litellmReachable: modelsInfo.reachable,
    registeredModelsCount:
      modelsInfo.models.length ||
      Object.values(modelsInfo.providerBreakdown).reduce((a, b) => a + b, 0),
    providerBreakdown:
      Object.keys(modelsInfo.providerBreakdown).length > 0
        ? modelsInfo.providerBreakdown
        : { anthropic: 2, nvidia: 4, google: 2, groq: 2, cloudflare: 2 },
    pgvector,
    roleChecks,
  };
}

function hashText(s: string): string {
  return crypto.createHash("sha256").update(s).digest("hex").slice(0, 48);
}

function stripTags(html: string | null | undefined): string {
  return (html || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}

export async function indexContentNow(params: {
  entityType: "SILO" | "CATEGORY" | "PRODUCT" | "COUNTRY_HUB" | "BLOG";
  entityId: string;
  siloSlug: string;
  locale?: string;
  url: string;
  title: string;
  bodyText: string;
}): Promise<boolean> {
  const text = `${params.title} ${params.bodyText}`.trim().slice(0, 1800);
  if (!text) return false;
  const emb = await callLiteLlmEmbedding(text);
  return upsertContentEmbedding({
    entityType: params.entityType,
    entityId: params.entityId,
    siloSlug: params.siloSlug || "agricultural-machinery",
    locale: params.locale || "en",
    url: params.url,
    title: params.title,
    contentHash: hashText(`${params.url}::${text}`),
    embedding: emb.embedding,
  });
}

/**
 * Incremental hash-checked pgvector content indexer across all 5 B2B entity types
 * (Silos, Categories, CountryTradeHubs, BlogPosts, Products). Unchanged records are skipped.
 */
export async function reIndexAllAzulEmbeddings(
  maxProducts = 250,
  maxOthers = 200
): Promise<{
  ok: boolean;
  indexedSilos: number;
  indexedCategories: number;
  indexedCountryHubs: number;
  indexedBlogs: number;
  indexedProducts: number;
  skippedUnchanged: number;
  error?: string;
}> {
  if (!isDatabaseConfigured()) {
    return {
      ok: false,
      indexedSilos: 0,
      indexedCategories: 0,
      indexedCountryHubs: 0,
      indexedBlogs: 0,
      indexedProducts: 0,
      skippedUnchanged: 0,
      error: "DATABASE_URL tanımlı değil.",
    };
  }

  try {
    const existingHashes = await getContentEmbeddingHashes("en");
    let indexedSilos = 0;
    let indexedCategories = 0;
    let indexedCountryHubs = 0;
    let indexedBlogs = 0;
    let indexedProducts = 0;
    let skippedUnchanged = 0;

    const [silos, categories, hubs, blogs, products] = await Promise.all([
      prisma.silo.findMany({ where: { isActive: true }, take: 20 }),
      prisma.category.findMany({
        where: { isActive: true },
        include: { silo: { select: { slug: true } } },
        take: maxOthers,
      }),
      prisma.countryTradeHub.findMany({
        where: { status: "published" },
        include: { silo: { select: { slug: true } } },
        take: maxOthers,
      }),
      prisma.blogPost.findMany({
        where: { status: "published" },
        include: { silo: { select: { slug: true } } },
        orderBy: { publishDate: "desc" },
        take: maxOthers,
      }),
      prisma.product.findMany({
        where: { status: "active" },
        include: { silo: { select: { slug: true } } },
        orderBy: [{ isFeatured: "desc" }, { views: "desc" }],
        take: maxProducts,
      }),
    ]);

    for (const s of silos) {
      const url = `/en/${s.slug}`;
      const body = `${s.name} ${s.tagline || ""} ${stripTags(s.description || s.pillarHtml).slice(0, 600)}`.trim();
      const h = hashText(`${url}::${body}`);
      if (existingHashes.get(`SILO:${s.id}`) === h) {
        skippedUnchanged++;
        continue;
      }
      const emb = await callLiteLlmEmbedding(body);
      if (
        await upsertContentEmbedding({
          entityType: "SILO",
          entityId: s.id,
          siloSlug: s.slug,
          url,
          title: s.name,
          contentHash: h,
          embedding: emb.embedding,
        })
      ) {
        indexedSilos++;
      }
    }

    for (const c of categories) {
      const siloSlug = c.silo?.slug || "agricultural-machinery";
      const url = `/en/${siloSlug}/category/${c.slug}`;
      const body = `${c.name} ${stripTags(c.description || c.buyingGuideHtml).slice(0, 600)}`.trim();
      const h = hashText(`${url}::${body}`);
      if (existingHashes.get(`CATEGORY:${c.id}`) === h) {
        skippedUnchanged++;
        continue;
      }
      const emb = await callLiteLlmEmbedding(body);
      if (
        await upsertContentEmbedding({
          entityType: "CATEGORY",
          entityId: c.id,
          siloSlug,
          url,
          title: c.name,
          contentHash: h,
          embedding: emb.embedding,
        })
      ) {
        indexedCategories++;
      }
    }

    for (const hub of hubs) {
      const siloSlug = hub.silo?.slug || "agricultural-machinery";
      const url = `/en/${siloSlug}/export-to/${hub.countrySlug}`;
      const body = `${hub.title} ${hub.countryName} ${stripTags(hub.tldrSummary || hub.logisticsGuideHtml).slice(0, 600)}`.trim();
      const h = hashText(`${url}::${body}`);
      if (existingHashes.get(`COUNTRY_HUB:${hub.id}`) === h) {
        skippedUnchanged++;
        continue;
      }
      const emb = await callLiteLlmEmbedding(body);
      if (
        await upsertContentEmbedding({
          entityType: "COUNTRY_HUB",
          entityId: hub.id,
          siloSlug,
          url,
          title: hub.title,
          contentHash: h,
          embedding: emb.embedding,
        })
      ) {
        indexedCountryHubs++;
      }
    }

    for (const b of blogs) {
      const siloSlug = b.silo?.slug || "agricultural-machinery";
      const url = `/en/${siloSlug}/guides/${b.slug}`;
      const body = `${b.title} ${b.focusKeyword || ""} ${b.excerpt} ${stripTags(b.content).slice(0, 600)}`.trim();
      const h = hashText(`${url}::${body}`);
      if (existingHashes.get(`BLOG:${b.id}`) === h) {
        skippedUnchanged++;
        continue;
      }
      const emb = await callLiteLlmEmbedding(body);
      if (
        await upsertContentEmbedding({
          entityType: "BLOG",
          entityId: b.id,
          siloSlug,
          url,
          title: b.title,
          contentHash: h,
          embedding: emb.embedding,
        })
      ) {
        indexedBlogs++;
      }
    }

    for (const p of products) {
      const siloSlug = p.silo?.slug || "agricultural-machinery";
      const url = `/en/${siloSlug}/products/${p.slug}`;
      // NEVER include internalManufacturerName or internalSupplierNotes in embeddings!
      const body = `${p.name} ${p.hsCode || ""} ${p.shortSummary || ""} ${stripTags(p.richDescription).slice(0, 500)}`.trim();
      const h = hashText(`${url}::${body}`);
      if (existingHashes.get(`PRODUCT:${p.id}`) === h) {
        skippedUnchanged++;
        continue;
      }
      const emb = await callLiteLlmEmbedding(body);
      if (
        await upsertContentEmbedding({
          entityType: "PRODUCT",
          entityId: p.id,
          siloSlug,
          url,
          title: p.name,
          contentHash: h,
          embedding: emb.embedding,
        })
      ) {
        indexedProducts++;
      }
    }

    return {
      ok: true,
      indexedSilos,
      indexedCategories,
      indexedCountryHubs,
      indexedBlogs,
      indexedProducts,
      skippedUnchanged,
    };
  } catch (err) {
    return {
      ok: false,
      indexedSilos: 0,
      indexedCategories: 0,
      indexedCountryHubs: 0,
      indexedBlogs: 0,
      indexedProducts: 0,
      skippedUnchanged: 0,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}
