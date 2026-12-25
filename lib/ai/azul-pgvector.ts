import { Pool } from "pg";
import { prisma, isDatabaseConfigured } from "@/lib/db";
import { installation } from "@/lib/seo/site-profile";

export interface AzulAiRuleRecord {
  id: string;
  scope: "GLOBAL" | "SILO" | "MODULE" | "FEATURE";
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
  category: string; // RANK_WIN | WILDCARD_WIN | GOOGLE_SEO_UPDATE | EXPORT_MARKET_INSIGHT | ROLLBACK_LESSON
  siloSlug: string;
  clusterName?: string;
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

const schemaName = /^azul_seo$|^seo_[a-f0-9]{16,32}$/.test(installation.memorySchema)
  ? installation.memorySchema
  : "azul_seo";
const fallbackRulesKey = "seo.governance.rules." + schemaName;
const fallbackMemoriesKey = "seo.governance.memories." + schemaName;

const globalForPg = globalThis as unknown as {
  __azulPgPool?: Pool | null;
  __azulPgInitDone?: boolean;
  __azulPgLastError?: string | null;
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
    return { ok: false, mode: "fallback", error: "PGVECTOR_DATABASE_URL / DATABASE_URL tanımlı değil." };
  }
  if (globalForPg.__azulPgInitDone) {
    return { ok: true, mode: "pgvector" };
  }

  try {
    await pool.query(`CREATE EXTENSION IF NOT EXISTS vector;`);
    await pool.query(`CREATE SCHEMA IF NOT EXISTS ${schemaName};`);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS ${schemaName}.azul_ai_rules (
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
      CREATE TABLE IF NOT EXISTS ${schemaName}.azul_ai_playbooks (
        playbook_key VARCHAR(80) PRIMARY KEY,
        title VARCHAR(180) NOT NULL,
        role_hint VARCHAR(48) NOT NULL DEFAULT 'document-generator',
        system_prompt TEXT NOT NULL,
        constraints_json JSONB NOT NULL DEFAULT '{}'::jsonb,
        is_active BOOLEAN NOT NULL DEFAULT TRUE,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS ${schemaName}.azul_seo_memories (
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
      CREATE TABLE IF NOT EXISTS ${schemaName}.azul_content_embeddings (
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
      CREATE TABLE IF NOT EXISTS ${schemaName}.azul_model_health_snapshots (
        id TEXT PRIMARY KEY,
        model_alias VARCHAR(120) NOT NULL,
        provider VARCHAR(48) NOT NULL,
        status VARCHAR(24) NOT NULL,
        latency_ms INT NOT NULL DEFAULT 0,
        error_text TEXT,
        checked_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);

    await pool.query(`
      CREATE INDEX IF NOT EXISTS idx_azul_memories_hnsw
      ON ${schemaName}.azul_seo_memories USING hnsw (embedding vector_cosine_ops);
    `);

    await pool.query(`
      CREATE INDEX IF NOT EXISTS idx_azul_content_hnsw
      ON ${schemaName}.azul_content_embeddings USING hnsw (embedding vector_cosine_ops);
    `);

    globalForPg.__azulPgInitDone = true;
    globalForPg.__azulPgLastError = null;
    return { ok: true, mode: "pgvector" };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "pgvector schema init failed";
    globalForPg.__azulPgLastError = msg;
    return { ok: false, mode: "fallback", error: msg };
  }
}

export async function getPgVectorHealth(): Promise<{
  connected: boolean;
  mode: "pgvector" | "fallback";
  memoriesCount: number;
  embeddingsCount: number;
  rulesCount: number;
  lastError?: string | null;
}> {
  const init = await ensureAzulPgVectorSchema();
  const pool = getPgPool();
  if (!init.ok || !pool) {
    const rules = await listAzulRules().catch(() => DEFAULT_AZUL_B2B_RULES);
    return {
      connected: false,
      mode: "fallback",
      memoriesCount: 0,
      embeddingsCount: 0,
      rulesCount: rules.length,
      lastError: init.error || globalForPg.__azulPgLastError,
    };
  }
  try {
    const [mem, emb, rul] = await Promise.all([
      pool.query(`SELECT COUNT(*)::int AS c FROM ${schemaName}.azul_seo_memories WHERE is_archived = FALSE`),
      pool.query(`SELECT COUNT(*)::int AS c FROM ${schemaName}.azul_content_embeddings`),
      pool.query(`SELECT COUNT(*)::int AS c FROM ${schemaName}.azul_ai_rules WHERE is_active = TRUE`),
    ]);
    return {
      connected: true,
      mode: "pgvector",
      memoriesCount: mem.rows[0]?.c || 0,
      embeddingsCount: emb.rows[0]?.c || 0,
      rulesCount: rul.rows[0]?.c || 0,
      lastError: null,
    };
  } catch (err) {
    return {
      connected: false,
      mode: "fallback",
      memoriesCount: 0,
      embeddingsCount: 0,
      rulesCount: 0,
      lastError: err instanceof Error ? err.message : String(err),
    };
  }
}

export const DEFAULT_AZUL_B2B_RULES: AzulAiRuleRecord[] = [
  {
    id: "b2b-rule-no-supplier-leak",
    scope: "GLOBAL",
    scopeKey: "all",
    ruleType: "DONT",
    title: "Tedarikçi & Partner Fabrika Gizlilik Kalkanı",
    content:
      "NEVER mention or hint at internal Turkish partner factory names in any public article, product page, meta tag, AI feed, PR draft, or client PDF report. Present all consolidated equipment under Azul Global Trade / Verified Turkish OEM.",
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
    title: "Doğrulanmamış Sertifika ve Gümrük Garantisi Yasağı",
    content:
      "Never claim UL, ASME, EPA Tier-4, or FDA drug approval unless explicitly listed in the product's verified certifications array. Always frame ocean transit days and customs tariff rates as indicative schedules subject to vessel routing and local customs verification.",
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
    title: "%100 Silo Konu İzolasyonu (Tarım %70 Lokomotif)",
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
    title: "GEO İlk 60 Kelime Doğrudan Mühendislik Yanıtı & Karşılaştırma Tablosu",
    content:
      "Every B2B guide and country import hub must open with a direct 50–65 word executive engineering summary (TL;DR) answering capacity, PTO/power, HS Code, Incoterms (FOB/CIF), and 40ft High Cube container loading capacity, followed by at least one structured HTML comparison table.",
    priority: 92,
    isActive: true,
    source: "CONSTITUTION",
    updatedAt: new Date().toISOString(),
  },
  {
    id: "b2b-good-meta-example",
    scope: "GLOBAL",
    scopeKey: "meta_ctr_doctor",
    ruleType: "GOOD_EXAMPLE",
    title: "Yüksek CTR B2B İthalatçı Meta Örneği",
    content:
      "Title: Vertical TMR Feed Mixers 4–24 m³ — CE & FOB Turkey | Desc: Heavy-duty ST-52 vertical TMR mixers (HS 8436.10). Load 2 units per 40ft HC container with FOB Mersin or CIF port delivery. Request proforma quote.",
    priority: 85,
    isActive: true,
    source: "CONSTITUTION",
    updatedAt: new Date().toISOString(),
  },
  {
    id: "b2b-bad-meta-example",
    scope: "GLOBAL",
    scopeKey: "meta_ctr_doctor",
    ruleType: "BAD_EXAMPLE",
    title: "Düşük CTR Genel/Perakende Klişe Örneği",
    content:
      "Title: Best Agricultural Machines High Quality Best Price | Desc: Welcome to our website. In today's fast-paced farming world we offer seamless world-class agricultural solutions for everyone.",
    priority: 84,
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
          scopeKey
            ? `SELECT id, scope, scope_key, rule_type, title, content, priority, is_active, source, updated_at
               FROM ${schemaName}.azul_ai_rules
               WHERE is_active = TRUE AND (scope = 'GLOBAL' OR scope_key = $1 OR scope_key = 'all')
               ORDER BY priority DESC, updated_at DESC`
            : `SELECT id, scope, scope_key, rule_type, title, content, priority, is_active, source, updated_at
               FROM ${schemaName}.azul_ai_rules
               ORDER BY is_active DESC, priority DESC, updated_at DESC`,
          scopeKey ? [scopeKey] : []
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
      const row = await prisma.siteSetting.findUnique({ where: { key: fallbackRulesKey } });
      if (Array.isArray(row?.valueJson) && row.valueJson.length > 0) {
        const all = row.valueJson as unknown as AzulAiRuleRecord[];
        return scopeKey
          ? all.filter((r) => r.isActive && (r.scope === "GLOBAL" || r.scopeKey === scopeKey || r.scopeKey === "all"))
          : all;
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
        `INSERT INTO ${schemaName}.azul_ai_rules (id, scope, scope_key, rule_type, title, content, priority, is_active, source, updated_at)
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
    filtered.unshift({ ...rule, updatedAt: new Date().toISOString() });
    await prisma.siteSetting.upsert({
      where: { key: fallbackRulesKey },
      create: { key: fallbackRulesKey, group: "SEO", valueJson: filtered.slice(0, 120) as unknown as object },
      update: { valueJson: filtered.slice(0, 120) as unknown as object },
    });
  }
}

export async function deleteAzulRule(id: string): Promise<void> {
  if (id.startsWith("b2b-rule-")) return; // Constitution rules cannot be deleted
  const init = await ensureAzulPgVectorSchema();
  if (init.ok) {
    const pool = getPgPool();
    if (pool) {
      await pool.query(`DELETE FROM ${schemaName}.azul_ai_rules WHERE id = $1 AND source <> 'CONSTITUTION'`, [id]);
      return;
    }
  }
  if (isDatabaseConfigured()) {
    const current = await listAzulRules();
    const next = current.filter((r) => r.id !== id || r.source === "CONSTITUTION");
    await prisma.siteSetting.upsert({
      where: { key: fallbackRulesKey },
      create: { key: fallbackRulesKey, group: "SEO", valueJson: next as unknown as object },
      update: { valueJson: next as unknown as object },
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
  embedding?: number[] | null;
}): Promise<void> {
  const init = await ensureAzulPgVectorSchema();
  const pool = getPgPool();
  if (!init.ok || !pool) {
    if (isDatabaseConfigured()) {
      try {
        const row = await prisma.siteSetting.findUnique({ where: { key: fallbackMemoriesKey } });
        const existing = Array.isArray(row?.valueJson) ? (row.valueJson as unknown as AzulSeoMemoryRecord[]) : [];
        const next: AzulSeoMemoryRecord[] = [
          {
            id: params.id,
            category: params.category,
            siloSlug: params.siloSlug,
            clusterName: params.siloSlug,
            summary: params.summary,
            evidenceJson: params.evidenceJson || {},
            confidence: params.confidence ?? 0.85,
            isArchived: false,
            createdAt: new Date().toISOString(),
          },
          ...existing.filter((m) => m.id !== params.id),
        ].slice(0, 150);
        await prisma.siteSetting.upsert({
          where: { key: fallbackMemoriesKey },
          create: { key: fallbackMemoriesKey, group: "SEO", valueJson: next as unknown as object },
          update: { valueJson: next as unknown as object },
        });
      } catch {
        // ignore
      }
    }
    return;
  }

  const vecLiteral = params.embedding?.length ? formatVectorLiteral(params.embedding) : null;
  await pool.query(
    `INSERT INTO ${schemaName}.azul_seo_memories (id, category, silo_slug, summary, evidence_json, confidence, is_archived, embedding, updated_at)
     VALUES ($1, $2, $3, $4, $5::jsonb, $6, FALSE, $7::vector, NOW())
     ON CONFLICT (id) DO UPDATE SET
       category = EXCLUDED.category,
       silo_slug = EXCLUDED.silo_slug,
       summary = EXCLUDED.summary,
       evidence_json = EXCLUDED.evidence_json,
       confidence = EXCLUDED.confidence,
       is_archived = FALSE,
       embedding = COALESCE(EXCLUDED.embedding, ${schemaName}.azul_seo_memories.embedding),
       updated_at = NOW()`,
    [
      params.id,
      params.category,
      params.siloSlug || "agricultural-machinery",
      params.summary,
      JSON.stringify(params.evidenceJson || {}),
      params.confidence ?? 0.85,
      vecLiteral,
    ]
  );
}

export async function archiveNonExecutableResearchMemories(): Promise<number> {
  const init = await ensureAzulPgVectorSchema();
  const pool = getPgPool();
  if (!init.ok || !pool) return 0;
  try {
    const res = await pool.query(
      `UPDATE ${schemaName}.azul_seo_memories
       SET is_archived = TRUE, updated_at = NOW()
       WHERE is_archived = FALSE
         AND category = 'GOOGLE_SEO_UPDATE'
         AND (
           silo_slug = 'technical'
           OR summary ~* '(search console api|api yenilik|json-ld|shopify|wordpress|robots\\.txt|eklenti|plugin)'
         )`
    );
    return res.rowCount ?? 0;
  } catch {
    return 0;
  }
}

export async function searchAzulSeoMemories(params: {
  queryEmbedding?: number[] | null;
  siloSlug?: string;
  limit?: number;
}): Promise<AzulSeoMemoryRecord[]> {
  const limit = params.limit ?? 6;
  const init = await ensureAzulPgVectorSchema();
  const pool = getPgPool();
  if (!init.ok || !pool) {
    if (isDatabaseConfigured()) {
      try {
        const row = await prisma.siteSetting.findUnique({ where: { key: fallbackMemoriesKey } });
        const existing = Array.isArray(row?.valueJson) ? (row.valueJson as unknown as AzulSeoMemoryRecord[]) : [];
        return existing
          .filter((m) => !m.isArchived && (!params.siloSlug || m.siloSlug === params.siloSlug))
          .slice(0, limit);
      } catch {
        return [];
      }
    }
    return [];
  }

  try {
    if (params.queryEmbedding && params.queryEmbedding.length > 0) {
      const vecLiteral = formatVectorLiteral(params.queryEmbedding);
      const res = await pool.query(
        `SELECT id, category, silo_slug, summary, evidence_json, confidence, is_archived, created_at,
                1 - (embedding <=> $1::vector) AS similarity
         FROM ${schemaName}.azul_seo_memories
         WHERE is_archived = FALSE
           AND embedding IS NOT NULL
           AND ($2::text IS NULL OR silo_slug = $2 OR category = 'GOOGLE_SEO_UPDATE')
         ORDER BY embedding <=> $1::vector ASC
         LIMIT $3`,
        [vecLiteral, params.siloSlug || null, limit]
      );
      return res.rows.map((r) => ({
        id: r.id,
        category: r.category,
        siloSlug: r.silo_slug,
        clusterName: r.silo_slug,
        summary: r.summary,
        evidenceJson: r.evidence_json || {},
        confidence: Number(r.confidence),
        isArchived: Boolean(r.is_archived),
        createdAt: new Date(r.created_at).toISOString(),
        similarity: Number(r.similarity || 0),
      }));
    }

    const res = await pool.query(
      `SELECT id, category, silo_slug, summary, evidence_json, confidence, is_archived, created_at
       FROM ${schemaName}.azul_seo_memories
       WHERE is_archived = FALSE
       ORDER BY created_at DESC
       LIMIT $1`,
      [limit]
    );
    return res.rows.map((r) => ({
      id: r.id,
      category: r.category,
      siloSlug: r.silo_slug,
      clusterName: r.silo_slug,
      summary: r.summary,
      evidenceJson: r.evidence_json || {},
      confidence: Number(r.confidence),
      isArchived: Boolean(r.is_archived),
      createdAt: new Date(r.created_at).toISOString(),
    }));
  } catch {
    return [];
  }
}

export async function upsertContentEmbedding(params: {
  entityType: "SILO" | "CATEGORY" | "PRODUCT" | "COUNTRY_HUB" | "BLOG";
  entityId: string;
  siloSlug: string;
  locale?: string;
  url: string;
  title: string;
  contentHash: string;
  embedding: number[];
}): Promise<boolean> {
  const init = await ensureAzulPgVectorSchema();
  const pool = getPgPool();
  if (!init.ok || !pool) return false;
  const vecLit = formatVectorLiteral(params.embedding);
  await pool.query(
    `INSERT INTO ${schemaName}.azul_content_embeddings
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
      params.siloSlug || "agricultural-machinery",
      params.locale || "en",
      params.url,
      params.title.slice(0, 250),
      params.contentHash,
      vecLit,
    ]
  );
  return true;
}

export async function getContentEmbeddingHashes(locale = "en"): Promise<Map<string, string>> {
  const init = await ensureAzulPgVectorSchema();
  const pool = getPgPool();
  const out = new Map<string, string>();
  if (!init.ok || !pool) return out;
  try {
    const res = await pool.query(
      `SELECT entity_type, entity_id, content_hash
       FROM ${schemaName}.azul_content_embeddings
       WHERE embedding IS NOT NULL AND locale = $1`,
      [locale]
    );
    for (const r of res.rows) {
      out.set(`${r.entity_type}:${r.entity_id}`, String(r.content_hash || ""));
    }
  } catch {
    // ignore
  }
  return out;
}

export async function findSimilarContent(params: {
  embedding: number[];
  entityTypes?: Array<"SILO" | "CATEGORY" | "PRODUCT" | "COUNTRY_HUB" | "BLOG">;
  siloSlug?: string;
  locale?: string;
  limit?: number;
  excludeUrl?: string;
}): Promise<AzulContentEmbeddingRecord[]> {
  const init = await ensureAzulPgVectorSchema();
  const pool = getPgPool();
  if (!init.ok || !pool) return [];
  const vecLit = formatVectorLiteral(params.embedding);
  const limit = params.limit ?? 5;
  const types = params.entityTypes && params.entityTypes.length > 0 ? params.entityTypes : null;

  try {
    const res = await pool.query(
      `SELECT entity_type, entity_id, silo_slug, locale, url, title,
              1 - (embedding <=> $1::vector) AS similarity
       FROM ${schemaName}.azul_content_embeddings
       WHERE embedding IS NOT NULL
         AND ($2::text[] IS NULL OR entity_type = ANY($2::text[]))
         AND ($3::text IS NULL OR silo_slug = $3)
         AND ($4::text IS NULL OR locale = $4)
         AND ($5::text IS NULL OR url <> $5)
       ORDER BY embedding <=> $1::vector ASC
       LIMIT $6`,
      [
        vecLit,
        types,
        params.siloSlug || null,
        params.locale || "en",
        params.excludeUrl || null,
        limit,
      ]
    );
    return res.rows.map((r) => ({
      entityType: r.entity_type,
      entityId: r.entity_id,
      siloSlug: r.silo_slug,
      locale: r.locale,
      url: r.url,
      title: r.title,
      similarity: Number(r.similarity || 0),
    }));
  } catch {
    return [];
  }
}

export async function recordModelHealthSnapshot(params: {
  id: string;
  modelAlias: string;
  provider: string;
  status: string;
  latencyMs: number;
  errorText?: string | null;
}): Promise<void> {
  const init = await ensureAzulPgVectorSchema();
  const pool = getPgPool();
  if (!init.ok || !pool) return;
  await pool
    .query(
      `INSERT INTO ${schemaName}.azul_model_health_snapshots
        (id, model_alias, provider, status, latency_ms, error_text, checked_at)
       VALUES ($1, $2, $3, $4, $5, $6, NOW())`,
      [
        params.id,
        params.modelAlias,
        params.provider,
        params.status,
        params.latencyMs,
        params.errorText || null,
      ]
    )
    .catch(() => {});
}
