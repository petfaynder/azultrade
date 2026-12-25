import { prisma, isDatabaseConfigured } from "@/lib/db";
import { callLiteLlmEmbedding } from "@/lib/ai/litellm-client";
import {
  archiveNonExecutableResearchMemories,
  saveAzulSeoMemory,
  searchAzulSeoMemories,
} from "@/lib/ai/azul-pgvector";
import { extractJsonFromAiText, runAzulAI } from "@/lib/ai/azul-ai-engine";
import { checkAzulB2bCompliance } from "@/lib/ai/b2b-export-compliance";
import { installation } from "./site-profile";
import { suggest } from "./seo-review";
import { beginRun, finishRun, runLoggedStep } from "./seo-run-log";
import { plainText } from "./seo-content-quality";

export interface LiveVerifyResult {
  ok: boolean;
  url: string;
  httpStatus: number;
  wordCount: number;
  reasons: string[];
}

export async function verifyLivePublishedUrl(
  pathOrUrl: string,
  options?: { minWords?: number; checkCompliance?: boolean }
): Promise<LiveVerifyResult> {
  const fullUrl = /^https?:\/\//i.test(pathOrUrl)
    ? pathOrUrl
    : `${installation.url}${pathOrUrl.startsWith("/") ? "" : "/"}${pathOrUrl}`;

  try {
    const res = await fetch(fullUrl, {
      signal: AbortSignal.timeout(12000),
      cache: "no-store",
      headers: { "User-Agent": "Mozilla/5.0 (compatible; AzulLiveSentinel/2.0)" },
    });
    const reasons: string[] = [];
    if (res.status >= 400) {
      return {
        ok: false,
        url: fullUrl,
        httpStatus: res.status,
        wordCount: 0,
        reasons: [`HTTP ${res.status}`],
      };
    }

    const html = await res.text();
    const mainSegment = html.match(/<main[\s\S]*?<\/main>/i)?.[0] || html;
    const words = plainText(mainSegment).split(/\s+/).filter(Boolean).length;

    if (options?.minWords && words < options.minWords) {
      reasons.push(`Canlı sayfa kelime sayısı düşük (${words} < ${options.minWords})`);
    }
    if (options?.checkCompliance !== false) {
      const comp = await checkAzulB2bCompliance(mainSegment, { checkInfraSecrets: false });
      if (!comp.passed) {
        for (const v of comp.violations.slice(0, 2)) {
          reasons.push(`${v.code}: "${v.matched}"`);
        }
      }
    }

    return {
      ok: reasons.length === 0,
      url: fullUrl,
      httpStatus: res.status,
      wordCount: words,
      reasons,
    };
  } catch (err) {
    return {
      ok: false,
      url: fullUrl,
      httpStatus: 0,
      wordCount: 0,
      reasons: [err instanceof Error ? err.message : "Canlı URL erişilemedi"],
    };
  }
}

const AUTHORITY_SEO_FEEDS = [
  { name: "Google Search Central", url: "https://developers.google.com/search/blog/feeds/posts/default" },
  { name: "Search Engine Journal", url: "https://www.searchenginejournal.com/category/seo/feed/" },
  { name: "Search Engine Land", url: "https://searchengineland.com/feed" },
  { name: "Ahrefs Blog", url: "https://ahrefs.com/blog/feed/" },
  { name: "Moz Blog", url: "https://moz.com/posts/rss/blog" },
  { name: "Marie Haynes", url: "https://www.mariehaynes.com/feed/" },
];

/**
 * Weekly Authority SEO & GEO Researcher:
 * Reads 6 trusted SEO RSS feeds, archives non-executable dev memories, deduplicates at >=85% pgvector cosine similarity,
 * and distills actionable B2B content/CTR/table/FAQ tactics into `azul_seo.azul_seo_memories`.
 */
export async function runWeeklySeoResearchSync(): Promise<{
  feedsChecked: number;
  articlesEvaluated: number;
  memoriesSaved: number;
  archivedOld: number;
}> {
  const archivedOld = await archiveNonExecutableResearchMemories();
  const rawItems: Array<{ source: string; title: string; summary: string }> = [];
  let feedsChecked = 0;

  for (const feed of AUTHORITY_SEO_FEEDS) {
    try {
      const res = await fetch(feed.url, {
        signal: AbortSignal.timeout(8000),
        headers: { "User-Agent": "Mozilla/5.0 (compatible; AzulSeoResearcher/2.0)" },
      });
      if (!res.ok) continue;
      feedsChecked++;
      const xml = await res.text();
      const entries = [
        ...xml.matchAll(/<(?:item|entry)\b[\s\S]*?<\/(?:item|entry)>/gi),
      ].slice(0, 3);
      for (const e of entries) {
        const block = e[0];
        const title = plainText(block.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] || "").slice(0, 160);
        const desc = plainText(
          block.match(/<(?:description|summary|content)[^>]*>([\s\S]*?)<\/(?:description|summary|content)>/i)?.[1] ||
            ""
        ).slice(0, 420);
        if (title.length >= 12) {
          rawItems.push({ source: feed.name, title, summary: desc });
        }
      }
    } catch {
      // ignore unreachable external feed
    }
  }

  if (rawItems.length === 0) {
    return { feedsChecked, articlesEvaluated: 0, memoriesSaved: 0, archivedOld };
  }

  const aiCall = await runAzulAI({
    playbookKey: "seo_research_analyst",
    expectJson: true,
    enforceCompliance: false,
    temperature: 0.2,
    maxTokens: 1600,
    userPrompt: `Aşağıdaki güncel Google Search & SEO makale özetlerinden, B2B ihracat içerik yazarlarının doğrudan uygulayabileceği EN FAZLA 3 adet somut içerik/başlık/CTR/tablo/SSS/GEO yazım kuralı çıkar.
Kodlama, WordPress/Shopify eklentisi, API kurulumu veya doğrulanmamış yüzde/istatistik YAZMA.
GİRDİLER:
${rawItems
  .slice(0, 12)
  .map((it, idx) => `${idx + 1}. [${it.source}] ${it.title} — ${it.summary}`)
  .join("\n")}

SADECE JSON döndür:
{"insights":[{"summary":"Tek cümlelik doğrudan uygulanabilir Türkçe içerik/SEO kuralı","source":"Kaynak adı"}]}`,
  });

  const parsed = extractJsonFromAiText<{
    insights?: Array<{ summary?: string; source?: string }>;
  }>(aiCall.text);

  let memoriesSaved = 0;
  for (const ins of (parsed?.insights || []).slice(0, 3)) {
    const summary = (ins.summary || "").trim();
    if (summary.length < 25) continue;
    const emb = await callLiteLlmEmbedding(summary);
    const existing = await searchAzulSeoMemories({
      queryEmbedding: emb.embedding,
      limit: 1,
    });
    if (existing[0] && (existing[0].similarity || 0) >= 0.85) {
      continue; // >=85% cosine similarity deduplication
    }
    await saveAzulSeoMemory({
      id: `research-${Date.now()}-${memoriesSaved}`,
      category: "GOOGLE_SEO_UPDATE",
      siloSlug: "agricultural-machinery",
      summary: summary.slice(0, 360),
      evidenceJson: { source: ins.source || "SEO Authority Feed" },
      confidence: 0.86,
      embedding: emb.embedding,
    });
    memoriesSaved++;
  }

  return {
    feedsChecked,
    articlesEvaluated: rawItems.length,
    memoriesSaved,
    archivedOld,
  };
}

/**
 * 4-Hour Autonomous Live Sentinel (`task=seo_sentinel`):
 * Verifies live storefront availability, XML sitemap, AI catalog feed, top silos/products/blogs,
 * records non-destructive review suggestions on anomalies, and runs weekly SEO research sync every 7 days.
 */
export async function runAutonomousLiveSentinelShift(): Promise<Record<string, unknown>> {
  const run = beginRun("seo_sentinel");

  const coreHealth = await runLoggedStep(
    run,
    "core_endpoints",
    "Canlı vitrin (/en), sitemap.xml ve AI ürün kataloğu kontrolü",
    async () => {
      const paths = ["/en", "/sitemap.xml", "/robots.txt", "/api/feeds/ai-catalog.json"];
      const failed: string[] = [];
      for (const p of paths) {
        const res = await verifyLivePublishedUrl(p, { checkCompliance: p === "/en" });
        if (!res.ok && res.httpStatus !== 0) {
          failed.push(`${p} (${res.reasons.join(", ")})`);
          await suggest({
            kind: "CHECK",
            url: p,
            reason: `4 saatlik bekçi uyarısı: ${res.reasons.join(" | ")}`,
            suggestion: "Canlı sayfa yanıtını ve son dağıtımı kontrol edin.",
          });
        }
      }
      return {
        checked: paths.length,
        failedCount: failed.length,
        ...(failed.length ? { error: failed.join(" | ") } : {}),
      };
    },
    { checked: 0, failedCount: 1, error: "Temel uç kontrolü başarısız" },
    (r) => `${r.checked} kritik uç kontrol edildi (${r.failedCount} uyarı)`
  );

  const samplePages = await runLoggedStep(
    run,
    "content_sentinel",
    "Yayınlı silo, B2B ürün ve rehberlerin canlı HTTP + gizlilik kalkanı kontrolü",
    async () => {
      if (!isDatabaseConfigured()) return { checked: 0, anomalies: 0 };
      const [silos, prods, blogs] = await Promise.all([
        prisma.silo.findMany({ where: { isActive: true }, select: { slug: true }, take: 4 }),
        prisma.product.findMany({
          where: { status: "active" },
          select: { slug: true, silo: { select: { slug: true } } },
          take: 4,
        }),
        prisma.blogPost.findMany({
          where: { status: "published" },
          orderBy: { publishDate: "desc" },
          select: { slug: true, silo: { select: { slug: true } } },
          take: 4,
        }),
      ]);
      const urls = [
        ...silos.map((s) => `/en/${s.slug}`),
        ...prods.map((p) => `/en/${p.silo?.slug || "agricultural-machinery"}/products/${p.slug}`),
        ...blogs.map((b) => `/en/${b.silo?.slug || "agricultural-machinery"}/guides/${b.slug}`),
      ];
      let anomalies = 0;
      const notes: string[] = [];
      for (const u of urls) {
        const v = await verifyLivePublishedUrl(u, { checkCompliance: true });
        if (!v.ok && v.httpStatus !== 0) {
          anomalies++;
          notes.push(`${u}: ${v.reasons.join(", ")}`);
          await suggest({
            kind: "CHECK",
            url: u,
            reason: `Canlı bekçi bulgusu: ${v.reasons.join(" | ")}`,
            suggestion: "Sayfa yayında bırakıldı; HTTP yanıtını ve içerik bütünlüğünü inceleyin.",
          });
        }
      }
      return {
        checked: urls.length,
        anomalies,
        ...(notes.length ? { error: notes.slice(0, 3).join(" | ") } : {}),
      };
    },
    { checked: 0, anomalies: 0 },
    (r) => `${r.checked} canlı sayfa doğrulandı (${r.anomalies} bulgu)`
  );

  let researchResult: Record<string, unknown> = { skipped: true };
  if (isDatabaseConfigured()) {
    const lastResearch = await prisma.siteSetting
      .findUnique({ where: { key: "seo.research.last_sync" } })
      .catch(() => null);
    const lastAt = Number((lastResearch?.valueJson as { at?: number } | null)?.at || 0);
    if (Date.now() - lastAt >= 7 * 86400000) {
      researchResult = await runLoggedStep(
        run,
        "weekly_seo_research",
        "6 otorite SEO kaynağından haftalık algoritma & GEO saha araştırması",
        async () => {
          const r = await runWeeklySeoResearchSync();
          await prisma.siteSetting.upsert({
            where: { key: "seo.research.last_sync" },
            create: { key: "seo.research.last_sync", group: "SEO", valueJson: { at: Date.now() } },
            update: { valueJson: { at: Date.now() } },
          });
          return r;
        },
        { feedsChecked: 0, articlesEvaluated: 0, memoriesSaved: 0, archivedOld: 0 },
        (r) => `${r.feedsChecked} kaynak tarandı, ${r.memoriesSaved} yeni SEO hafızası kaydedildi`
      );
    }
  }

  const record = await finishRun(run);
  return {
    runLogId: record.id,
    status: record.status,
    coreHealth,
    samplePages,
    researchResult,
  };
}
