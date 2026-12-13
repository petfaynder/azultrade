import "server-only";
import { Pool } from "pg";
import { prisma, isDatabaseConfigured } from "@/lib/db";

/**
 * AZUL GLOBAL TRADE — Isolated PostgreSQL pgvector Memory & Governance Layer (`azul_seo`)
 * Can run on its own PostgreSQL container OR on the shared `botas-postgres-pgvector:5432`
 * server using an isolated `azul_seo` schema without touching `botas_ai` or `amura_seo`.
 */

export interface AzulAiRuleRecord {
  id: string;
  scope: "GLOBAL" | "SILO" | "MODULE";
  scopeKey: string;
  ruleType: "DO" | "DONT" | "EXCLUSION" | "THRESHOLD" | "GOOD_EXAMPLE" | "BAD_EXAMPLE";
  title: string;
  content: string;
  priority: number;
  isActive: boolean;
  source: string;
  updatedAt: string;
}

export interface AzulSeoMemoryRecord {
  id: string;
  category: string; // RANK_WIN | WILDCARD_WIN | EXPORT_MARKET_INSIGHT | ROLLBACK_LESSON
  siloSlug: string;
  summary: string;
  evidenceJson: Record<string, unknown>;
  confidence: number;
  isArchived: boolean;
  createdAt: string;
  similarity?: number;
}

export interface AzulContentEmbeddingRecord {
  entityType: "SILO" | "CATEGORY" | "PRODUCT" | "COUNTRY_HUB" | "BLOG";
  entityId: string;
  siloSlug: string;
  locale: string;
  url: string;
  title: string;
  similarity: number;
}

const globalForPg = globalThis as unknown as {
  __azulPgPool?: Pool | null;
  __azulPgInitDone?: boolean;
};

export function getPgVectorConnectionUrl(): string | null {
  const url = (process.env.PGVECTOR_DATABASE_URL || process.env.DATABASE_URL || "").trim();
  return url.startsWith("postgres://") || url.startsWith("postgresql://") ? url : null;
}

export function getPgPool(): Pool | null {
  const connUrl = getPgVectorConnectionUrl();
  if (!connUrl) return null;
  if (!globalForPg.__azulPgPool) {
    globalForPg.__azulPgPool = new Pool({
      connectionString: connUrl,
      max: 6,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 4500,
    });
  }
  return globalForPg.__azulPgPool;
}

export function formatVectorLiteral(vec: number[]): string {
  const fixed = vec.slice(0, 768);
  while (fixed.length < 768) fixed.push(0);
  return `[${fixed.map((n) => (Number.isFinite(n) ? Number(n).toFixed(6) : "0")).join(",")}]`;
}

export async function ensureAzulPgVectorSchema(): Promise<{
  ok: boolean;
  mode: "pgvector" | "fallback";
  error?: string;
}> {
  const pool = getPgPool();
  if (!pool) {
    return { ok: false, mode: "fallback", error: "PGVECTOR_DATABASE_URL / DATABASE_URL not configured." };
  }
  if (globalForPg.__azulPgInitDone) {
    return { ok: true, mode: "pgvector" };
  }

  try {
    await pool.query(`CREATE EXTENSION IF NOT EXISTS vector;`);
    await pool.query(`CREATE SCHEMA IF NOT EXISTS azul_seo;`);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS azul_seo.azul_ai_rules (
        id TEXT PRIMARY KEY,
        scope VARCHAR(24) NOT NULL DEFAULT 'GLOBAL',
        scope_key VARCHAR(80) NOT NULL DEFAULT 'all',
        rule_type VARCHAR(24) NOT NULL DEFAULT 'DO',
        title VARCHAR(200) NOT NULL,
        content TEXT NOT NULL,
        priority INT NOT NULL DEFAULT 50,
        is_active BOOLEAN NOT NULL DEFAULT TRUE,
        source VARCHAR(48) NOT NULL DEFAULT 'SYSTEM',
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS azul_seo.azul_seo_memories (
        id TEXT PRIMARY KEY,
        category VARCHAR(48) NOT NULL DEFAULT 'RANK_WIN',
        silo_slug VARCHAR(120) NOT NULL DEFAULT 'agricultural-machinery',
        summary TEXT NOT NULL,
        evidence_json JSONB NOT NULL DEFAULT '{}'::jsonb,
        confidence NUMERIC(4,3) NOT NULL DEFAULT 0.850,
        is_archived BOOLEAN NOT NULL DEFAULT FALSE,
        embedding vector(768),
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS azul_seo.azul_content_embeddings (
        entity_type VARCHAR(24) NOT NULL,
        entity_id VARCHAR(80) NOT NULL,
        silo_slug VARCHAR(120) NOT NULL DEFAULT 'agricultural-machinery',
        locale VARCHAR(12) NOT NULL DEFAULT 'en',
        url VARCHAR(255) NOT NULL,
        title VARCHAR(255) NOT NULL,
        content_hash VARCHAR(64) NOT NULL,
        embedding vector(768),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        PRIMARY KEY (entity_type, entity_id, locale)
      );
    `);

    await pool.query(`
      CREATE INDEX IF NOT EXISTS idx_azul_memories_hnsw
      ON azul_seo.azul_seo_memories USING hnsw (embedding vector_cosine_ops);
    `);

    await pool.query(`
      CREATE INDEX IF NOT EXISTS idx_azul_content_hnsw
      ON azul_seo.azul_content_embeddings USING hnsw (embedding vector_cosine_ops);
    `);

    globalForPg.__azulPgInitDone = true;
    return { ok: true, mode: "pgvector" };
  } catch (err: unknown) {
    return {
      ok: false,
      mode: "fallback",
      error: err instanceof Error ? err.message : "pgvector schema init failed",
    };
  }
}

export const DEFAULT_AZUL_B2B_RULES: AzulAiRuleRecord[] = [
  {
    id: "b2b-rule-no-supplier-leak",
    scope: "GLOBAL",
    scopeKey: "all",
    ruleType: "DONT",
    title: "Strict Manufacturer Confidentiality Shield",
    content:
      "NEVER mention or hint at internal Turkish partner factory names in any public article, product page, meta tag, or JSON-LD schema. Present all consolidated equipment under Azul Global Trade / Azul AgriTech / Verified Turkish OEM.",
    priority: 100,
    isActive: true,
    source: "CONSTITUTION",
    updatedAt: new Date().toISOString(),
  },
  {
    id: "b2b-rule-no-fake-certs",
    scope: "GLOBAL",
    scopeKey: "all",
    ruleType: "DONT",
    title: "Zero Hallucinated Certifications or Binding Freight Guarantees",
    content:
      "Never claim UL, ASME, EPA Tier-4, or FDA drug approval unless explicitly listed in the product's certifications array. Always frame ocean transit days and customs tariff rates as indicative schedules subject to vessel routing and local customs tariff verification.",
    priority: 98,
    isActive: true,
    source: "CONSTITUTION",
    updatedAt: new Date().toISOString(),
  },
  {
    id: "b2b-rule-silo-isolation",
    scope: "GLOBAL",
    scopeKey: "all",
    ruleType: "DO",
    title: "100% Silo Topical Isolation",
    content:
      "Never cross-link unrelated verticals (e.g., never link olive oil commodities inside an agricultural tractor implement or stone bridge saw guide). Keep all internal links, technical tables, and RFQs strictly within the active Silo.",
    priority: 95,
    isActive: true,
    source: "CONSTITUTION",
    updatedAt: new Date().toISOString(),
  },
  {
    id: "b2b-rule-geo-tldr-specs",
    scope: "GLOBAL",
    scopeKey: "all",
    ruleType: "DO",
    title: "GEO-First 60-Word Direct Answer & Engineering Table",
    content:
      "Every B2B guide and country import hub must open with a direct 50–65 word executive engineering summary (TL;DR) answering capacity, PTO/power, HS Code, Incoterms (FOB/CIF), and 40ft High Cube container loading capacity, followed by at least one structured HTML comparison table.",
    priority: 92,
    isActive: true,
    source: "CONSTITUTION",
    updatedAt: new Date().toISOString(),
  },
];

export async function listAzulRules(scopeKey?: string): Promise<AzulAiRuleRecord[]> {
  const init = await ensureAzulPgVectorSchema();
  if (init.ok) {
    const pool = getPgPool();
    if (pool) {
      try {
        const res = await pool.query(
          `SELECT id, scope, scope_key, rule_type, title, content, priority, is_active, source, updated_at
           FROM azul_seo.azul_ai_rules
           WHERE is_active = TRUE AND (scope = 'GLOBAL' OR scope_key = $1 OR scope_key = 'all')
           ORDER BY priority DESC`,
          [scopeKey || "all"]
        );
        if (res.rows.length > 0) {
          return res.rows.map((r) => ({
            id: r.id,
            scope: r.scope,
            scopeKey: r.scope_key,
            ruleType: r.rule_type,
            title: r.title,
            content: r.content,
            priority: Number(r.priority),
            isActive: Boolean(r.is_active),
            source: r.source,
            updatedAt: new Date(r.updated_at).toISOString(),
          }));
        }
      } catch {
        // fallback below
      }
    }
  }

  if (isDatabaseConfigured()) {
    try {
      const row = await prisma.siteSetting.findUnique({ where: { key: "seo.governance.rules" } });
      if (Array.isArray(row?.valueJson) && row.valueJson.length > 0) {
        return row.valueJson as unknown as AzulAiRuleRecord[];
      }
    } catch {
      // ignore
    }
  }

  return DEFAULT_AZUL_B2B_RULES;
}

export async function upsertAzulRule(rule: Omit<AzulAiRuleRecord, "updatedAt">): Promise<void> {
  const init = await ensureAzulPgVectorSchema();
  if (init.ok) {
    const pool = getPgPool();
    if (pool) {
      await pool.query(
        `INSERT INTO azul_seo.azul_ai_rules (id, scope, scope_key, rule_type, title, content, priority, is_active, source, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, NOW())
         ON CONFLICT (id) DO UPDATE SET
           scope = EXCLUDED.scope,
           scope_key = EXCLUDED.scope_key,
           rule_type = EXCLUDED.rule_type,
           title = EXCLUDED.title,
           content = EXCLUDED.content,
           priority = EXCLUDED.priority,
           is_active = EXCLUDED.is_active,
           source = EXCLUDED.source,
           updated_at = NOW()`,
        [
          rule.id,
          rule.scope,
          rule.scopeKey,
          rule.ruleType,
          rule.title,
          rule.content,
          rule.priority,
          rule.isActive,
          rule.source,
        ]
      );
      return;
    }
  }

  if (isDatabaseConfigured()) {
    const current = await listAzulRules();
    const filtered = current.filter((r) => r.id !== rule.id);
    filtered.push({ ...rule, updatedAt: new Date().toISOString() });
    await prisma.siteSetting.upsert({
      where: { key: "seo.governance.rules" },
      create: { key: "seo.governance.rules", group: "SEO", valueJson: filtered as unknown as object },
      update: { valueJson: filtered as unknown as object },
    });
  }
}

export async function saveAzulSeoMemory(params: {
  id: string;
  category: string;
  siloSlug: string;
  summary: string;
  evidenceJson?: Record<string, unknown>;
  confidence?: number;
  embedding?: number[];
}): Promise<void> {
  const init = await ensureAzulPgVectorSchema();
  if (!init.ok) return;
  const pool = getPgPool();
  if (!pool) return;

  const vecLiteral = params.embedding?.length ? formatVectorLiteral(params.embedding) : null;
  await pool.query(
    `INSERT INTO azul_seo.azul_seo_memories (id, category, silo_slug, summary, evidence_json, confidence, embedding, updated_at)
     VALUES ($1, $2, $3, $4, $5::jsonb, $6, ${vecLiteral ? "$7::vector" : "NULL"}, NOW())
     ON CONFLICT (id) DO UPDATE SET
       summary = EXCLUDED.summary,
       evidence_json = EXCLUDED.evidence_json,
       confidence = EXCLUDED.confidence,
       updated_at = NOW()`,
    vecLiteral
      ? [
          params.id,
          params.category,
          params.siloSlug,
          params.summary,
          JSON.stringify(params.evidenceJson || {}),
          params.confidence ?? 0.85,
          vecLiteral,
        ]
      : [
          params.id,
          params.category,
          params.siloSlug,
          params.summary,
          JSON.stringify(params.evidenceJson || {}),
          params.confidence ?? 0.85,
        ]
  );
}

export async function searchAzulSeoMemories(params: {
  queryEmbedding: number[];
  siloSlug?: string;
  limit?: number;
}): Promise<AzulSeoMemoryRecord[]> {
  const init = await ensureAzulPgVectorSchema();
  if (!init.ok || !params.queryEmbedding?.length) return [];
  const pool = getPgPool();
  if (!pool) return [];

  try {
    const vecLiteral = formatVectorLiteral(params.queryEmbedding);
    const res = await pool.query(
      `SELECT id, category, silo_slug, summary, evidence_json, confidence, is_archived, created_at,
              1 - (embedding <=> $1::vector) AS similarity
       FROM azul_seo.azul_seo_memories
       WHERE is_archived = FALSE
         AND embedding IS NOT NULL
         AND ($2::text IS NULL OR silo_slug = $2)
       ORDER BY embedding <=> $1::vector ASC
       LIMIT $3`,
      [vecLiteral, params.siloSlug || null, params.limit || 6]
    );

    return res.rows.map((r) => ({
      id: r.id,
      category: r.category,
      siloSlug: r.silo_slug,
      summary: r.summary,
      evidenceJson: r.evidence_json || {},
      confidence: Number(r.confidence),
      isArchived: Boolean(r.is_archived),
      createdAt: new Date(r.created_at).toISOString(),
      similarity: Number(r.similarity),
    }));
  } catch {
    return [];
  }
}

export async function upsertContentEmbedding(params: {
  entityType: "SILO" | "CATEGORY" | "PRODUCT" | "COUNTRY_HUB" | "BLOG";
  entityId: string;
  siloSlug: string;
  locale: string;
  url: string;
  title: string;
  contentHash: string;
  embedding: number[];
}): Promise<void> {
  const init = await ensureAzulPgVectorSchema();
  if (!init.ok || !params.embedding?.length) return;
  const pool = getPgPool();
  if (!pool) return;

  const vecLiteral = formatVectorLiteral(params.embedding);
  await pool.query(
    `INSERT INTO azul_seo.azul_content_embeddings
       (entity_type, entity_id, silo_slug, locale, url, title, content_hash, embedding, updated_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8::vector, NOW())
     ON CONFLICT (entity_type, entity_id, locale) DO UPDATE SET
       silo_slug = EXCLUDED.silo_slug,
       url = EXCLUDED.url,
       title = EXCLUDED.title,
       content_hash = EXCLUDED.content_hash,
       embedding = EXCLUDED.embedding,
       updated_at = NOW()`,
    [
      params.entityType,
      params.entityId,
      params.siloSlug,
      params.locale,
      params.url,
      params.title,
      params.contentHash,
      vecLiteral,
    ]
  );
}

/**
 * Silo-isolated semantic cannibalization & internal-linking neighbor search.
 * Guarantees internal link recommendations NEVER cross silo boundaries.
 */
export async function findSimilarSiloContent(params: {
  queryEmbedding: number[];
  siloSlug: string;
  locale?: string;
  excludeUrl?: string;
  limit?: number;
}): Promise<AzulContentEmbeddingRecord[]> {
  const init = await ensureAzulPgVectorSchema();
  if (!init.ok || !params.queryEmbedding?.length) return [];
  const pool = getPgPool();
  if (!pool) return [];

  try {
    const vecLiteral = formatVectorLiteral(params.queryEmbedding);
    const res = await pool.query(
      `SELECT entity_type, entity_id, silo_slug, locale, url, title,
              1 - (embedding <=> $1::vector) AS similarity
       FROM azul_seo.azul_content_embeddings
       WHERE silo_slug = $2
         AND locale = $3
         AND ($4::text IS NULL OR url <> $4)
         AND embedding IS NOT NULL
       ORDER BY embedding <=> $1::vector ASC
       LIMIT $5`,
      [vecLiteral, params.siloSlug, params.locale || "en", params.excludeUrl || null, params.limit || 6]
    );

    return res.rows.map((r) => ({
      entityType: r.entity_type,
      entityId: r.entity_id,
      siloSlug: r.silo_slug,
      locale: r.locale,
      url: r.url,
      title: r.title,
      similarity: Number(r.similarity),
    }));
  } catch {
    return [];
  }
}
