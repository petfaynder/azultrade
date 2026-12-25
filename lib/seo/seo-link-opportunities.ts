import { prisma, isDatabaseConfigured } from "@/lib/db";
import { extractJsonFromAiText, runAzulAI } from "@/lib/ai/azul-ai-engine";
import { paidLive } from "./seo-live-budget";
import { trackingConfig } from "./seo-standard";
import {
  getSeoAutopilotConfig,
  getTrackedCompetitors,
} from "./seo-data-providers";
import { addBacklinkToMonitor } from "./seo-pr-outreach";
import { competitorDomain, installation, ownDomain, preset, site } from "./site-profile";
import { plainText } from "./seo-content-quality";

export const LINK_OPP_STATUS_LABELS: Record<string, string> = {
  NEW: "Yeni Fırsat",
  DRAFT_READY: "Taslak Hazır",
  CONTACTED: "E-posta Gönderildi",
  LINK_WON: "Link Kazanıldı ✓",
  REJECTED: "Olumsuz",
  IGNORED: "Yoksay",
};

export interface LinkOpportunityPitch {
  subject: string;
  body: string;
  targetUrl: string;
  angle?: string;
  draftedAt: string;
}

export interface LinkOpportunityItem {
  domain: string;
  score: number;
  kind: "BLOG_MEDIA" | "DIRECTORY";
  country?: string;
  linkedCompetitors: string[];
  sampleUrls: string[];
  sampleTitles: string[];
  contactEmails: string[];
  status: keyof typeof LINK_OPP_STATUS_LABELS | string;
  pitch?: LinkOpportunityPitch | null;
  wonUrl?: string;
  note?: string;
  updatedAt: string;
}

export interface LinkOpportunityScanRun {
  at: string;
  ok: boolean;
  error?: string;
  competitorsScanned: string[];
  rawLinksSeen: number;
  skipped: Record<string, number>;
  newFound: number;
  updated: number;
  drafted: number;
}

const OPP_KEY = "seo.link_opportunities.v1";

export async function readLinkOpportunities(): Promise<{
  items: LinkOpportunityItem[];
  lastRun: LinkOpportunityScanRun | null;
}> {
  if (!isDatabaseConfigured()) return { items: [], lastRun: null };
  try {
    const row = await prisma.siteSetting.findUnique({ where: { key: OPP_KEY } });
    const val = row?.valueJson as {
      items?: LinkOpportunityItem[];
      lastRun?: LinkOpportunityScanRun | null;
    } | null;
    return {
      items: Array.isArray(val?.items) ? val!.items! : [],
      lastRun: val?.lastRun || null,
    };
  } catch {
    return { items: [], lastRun: null };
  }
}

async function saveLinkOpportunities(payload: {
  items: LinkOpportunityItem[];
  lastRun: LinkOpportunityScanRun | null;
}) {
  if (!isDatabaseConfigured()) return;
  await prisma.siteSetting.upsert({
    where: { key: OPP_KEY },
    create: { key: OPP_KEY, group: "SEO", valueJson: payload as unknown as object },
    update: { valueJson: payload as unknown as object },
  });
}

async function discoverContactEmails(domain: string): Promise<string[]> {
  const found = new Set<string>();
  const paths = [`https://${domain}`, `https://${domain}/contact`, `https://${domain}/contact-us`, `https://${domain}/about`];
  const emailRe = /[a-zA-Z0-9._%+-]{2,40}@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,12}/g;

  for (const url of paths) {
    if (found.size >= 3) break;
    try {
      const res = await fetch(url, {
        signal: AbortSignal.timeout(5500),
        headers: { "User-Agent": "Mozilla/5.0 (compatible; AzulEditorialOutreach/2.0)" },
      });
      if (!res.ok) continue;
      const html = await res.text();
      for (const m of html.match(emailRe) || []) {
        const em = m.toLowerCase();
        if (
          /\.(png|jpg|jpeg|webp|svg|gif|css|js)$/i.test(em) ||
          /(sentry|example\.com|wixpress|cloudflare|noreply|no-reply|privacy@|gdpr@)/i.test(em)
        ) {
          continue;
        }
        found.add(em);
      }
    } catch {
      // ignore unreachable page
    }
  }
  return [...found].slice(0, 3);
}

async function draftPitchForLead(lead: LinkOpportunityItem): Promise<LinkOpportunityPitch | null> {
  const baseUrl = installation.url;
  let bestTargetUrl = `${baseUrl}/en/agricultural-machinery`;
  let resourceTitle = "Turkish Agricultural Machinery & 40ft HC Container Consolidation Guide";

  if (isDatabaseConfigured()) {
    const pillar = await prisma.blogPost.findFirst({
      where: { status: "published" },
      orderBy: [{ isPillarPage: "desc" }, { views: "desc" }],
      select: { slug: true, title: true, silo: { select: { slug: true } } },
    });
    if (pillar) {
      const sSlug = pillar.silo?.slug || "agricultural-machinery";
      bestTargetUrl = `${baseUrl}/en/${sSlug}/guides/${pillar.slug}`;
      resourceTitle = pillar.title;
    }
  }

  const aiRes = await runAzulAI({
    playbookKey: "competitor_gap",
    expectJson: true,
    temperature: 0.35,
    maxTokens: 1100,
    userPrompt: `Draft a concise, respectful, human-sounding B2B editorial outreach email in English to the editor of "${lead.domain}" (context page: "${lead.sampleTitles[0] || lead.sampleUrls[0] || lead.domain}").
Offer our engineering & container-sizing resource "${resourceTitle}" (${bestTargetUrl}) from ${site().brand} as a practical technical reference for their agribusiness / machinery readers.
RULES:
- Never offer paid links or link exchanges.
- Keep body under 140 words, sign off with "[Ad Soyad], Export Engineering Desk — ${site().brand}".
- Never reveal confidential partner factory names.
Return ONLY JSON: {"subject":"...","body":"...","angle":"1-line editorial fit note"}`,
  });

  const parsed = extractJsonFromAiText<{ subject?: string; body?: string; angle?: string }>(aiRes.text);
  if (!aiRes.ok || !parsed?.subject || !parsed?.body) return null;

  return {
    subject: parsed.subject.slice(0, 140),
    body: parsed.body.slice(0, 1800),
    targetUrl: bestTargetUrl,
    angle: parsed.angle?.slice(0, 160),
    draftedAt: new Date().toISOString(),
  };
}

export async function runLinkOpportunityScan(options?: { draftTop?: number }): Promise<{
  ok: boolean;
  skipped?: boolean;
  reason?: string;
  error?: string;
  run?: LinkOpportunityScanRun;
}> {
  const cfg = await getSeoAutopilotConfig();
  if (cfg.mode === "PAUSED") {
    return { ok: false, skipped: true, reason: "Otopilot PAUSED modunda." };
  }

  const current = await readLinkOpportunities();
  const byDomain = new Map(current.items.map((i) => [i.domain, i]));
  const competitors = (await getTrackedCompetitors()).slice(0, 4);
  const compDomains = competitors.map((c) => c.domain);
  const excluded = new Set([
    ...(preset?.excludedDomains || []),
    "google.com",
    "facebook.com",
    "linkedin.com",
    "youtube.com",
    "instagram.com",
    "x.com",
    "twitter.com",
    "reddit.com",
    "wikipedia.org",
  ]);

  const skipped: Record<string, number> = {};
  let rawLinksSeen = 0;
  let newFound = 0;
  let updated = 0;
  let apiNotice = "";

  const track = await trackingConfig();

  // Path A: Paid DataForSEO Backlinks (only when explicitly enabled + live:true)
  if (track.enabled && track.live && cfg.dataForSeoLogin && cfg.dataForSeoPassword) {
    const auth = Buffer.from(`${cfg.dataForSeoLogin}:${cfg.dataForSeoPassword}`).toString("base64");
    for (const comp of compDomains.slice(0, 3)) {
      try {
        const res = await paidLive("BACKLINK", {
          method: "POST",
          headers: { Authorization: `Basic ${auth}`, "Content-Type": "application/json" },
          body: JSON.stringify([
            {
              target: comp,
              mode: "one_per_domain",
              limit: 40,
              filters: [["dofollow", "=", true], "and", ["is_lost", "=", false]],
            },
          ]),
        });
        if (!res.ok) continue;
        const json = await res.json();
        const items = json?.tasks?.[0]?.result?.[0]?.items || [];
        for (const it of items) {
          rawLinksSeen++;
          const dom = competitorDomain(String(it.domain_from || ""));
          if (!dom || ownDomain(dom) || compDomains.includes(dom)) {
            skipped.own_or_competitor = (skipped.own_or_competitor || 0) + 1;
            continue;
          }
          if (excluded.has(dom)) {
            skipped.marketplace_or_social = (skipped.marketplace_or_social || 0) + 1;
            continue;
          }
          const existing = byDomain.get(dom);
          if (existing) {
            if (!existing.linkedCompetitors.includes(comp)) existing.linkedCompetitors.push(comp);
            existing.score = Math.min(99, existing.score + 8);
            existing.updatedAt = new Date().toISOString();
            updated++;
          } else {
            byDomain.set(dom, {
              domain: dom,
              score: Math.min(96, 55 + Math.round(Number(it.domain_from_rank || 30) / 15)),
              kind: /directory|buyers|suppliers|catalog/i.test(String(it.page_from_title || dom))
                ? "DIRECTORY"
                : "BLOG_MEDIA",
              country: it.domain_from_country || undefined,
              linkedCompetitors: [comp],
              sampleUrls: [String(it.url_from || `https://${dom}`)].slice(0, 2),
              sampleTitles: [String(it.page_from_title || dom)].slice(0, 2),
              contactEmails: [],
              status: "NEW",
              updatedAt: new Date().toISOString(),
            });
            newFound++;
          }
        }
      } catch (err) {
        apiNotice = err instanceof Error ? err.message : String(err);
      }
    }
  } else {
    // Path B: Zero-Cost Free B2B Editorial & Trade Publication Lead Discovery (when Live API is disabled)
    const queries = [
      `"agricultural machinery" "buyers guide" OR "manufacturers" blog`,
      `"farm equipment" "import" OR "dealers" trade magazine`,
      `"tractor implements" review OR directory`,
    ];
    for (const q of queries) {
      try {
        const res = await fetch(
          `https://html.duckduckgo.com/html/?q=${encodeURIComponent(q)}`,
          {
            signal: AbortSignal.timeout(8000),
            headers: { "User-Agent": "Mozilla/5.0 (compatible; AzulEditorialOutreach/2.0)" },
          }
        );
        if (!res.ok) continue;
        const html = await res.text();
        const matches = [...html.matchAll(/<a[^>]+class="result__a"[^>]+href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi)];
        for (const m of matches.slice(0, 10)) {
          rawLinksSeen++;
          let href = m[1];
          const uddg = href.match(/uddg=([^&]+)/);
          if (uddg?.[1]) href = decodeURIComponent(uddg[1]);
          const dom = competitorDomain(href);
          if (!dom || ownDomain(dom) || compDomains.includes(dom) || excluded.has(dom)) {
            skipped.filtered = (skipped.filtered || 0) + 1;
            continue;
          }
          const title = plainText(m[2]).slice(0, 120);
          const existing = byDomain.get(dom);
          if (existing) {
            updated++;
          } else {
            byDomain.set(dom, {
              domain: dom,
              score: /directory|association|magazine|journal|agri|farm/i.test(`${dom} ${title}`) ? 78 : 64,
              kind: /directory|list|suppliers/i.test(title) ? "DIRECTORY" : "BLOG_MEDIA",
              linkedCompetitors: [compDomains[0] || "sectoral-serp"],
              sampleUrls: [href],
              sampleTitles: [title || dom],
              contactEmails: [],
              status: "NEW",
              updatedAt: new Date().toISOString(),
            });
            newFound++;
          }
        }
      } catch {
        // non-blocking
      }
    }
    if (!track.live) {
      apiNotice = "Ücretli DataForSEO Live kapalı olduğu için ücretsiz sektörel yayın/dizin keşfi kullanıldı.";
    }
  }

  // Enrich top leads with contact emails & outreach draft
  const sorted = [...byDomain.values()].sort((a, b) => b.score - a.score);
  const draftTop = Math.min(6, Math.max(0, options?.draftTop ?? 3));
  let drafted = 0;

  for (const item of sorted) {
    if (drafted >= draftTop) break;
    if (item.pitch || ["LINK_WON", "REJECTED", "IGNORED"].includes(item.status)) continue;
    if (item.contactEmails.length === 0) {
      item.contactEmails = await discoverContactEmails(item.domain);
    }
    const pitch = await draftPitchForLead(item);
    if (pitch) {
      item.pitch = pitch;
      if (item.status === "NEW") item.status = "DRAFT_READY";
      drafted++;
    }
  }

  const runRecord: LinkOpportunityScanRun = {
    at: new Date().toISOString(),
    ok: true,
    ...(apiNotice ? { error: apiNotice } : {}),
    competitorsScanned: compDomains,
    rawLinksSeen,
    skipped,
    newFound,
    updated,
    drafted,
  };

  await saveLinkOpportunities({ items: sorted.slice(0, 120), lastRun: runRecord });
  return { ok: true, run: runRecord };
}

export async function updateLinkOpportunity(params: {
  domain: string;
  status?: string;
  contactEmails?: string[];
  note?: string;
  wonUrl?: string;
}) {
  const data = await readLinkOpportunities();
  const target = data.items.find((i) => i.domain === params.domain);
  if (!target) throw Error("Link fırsatı bulunamadı.");

  if (params.status && params.status in LINK_OPP_STATUS_LABELS) target.status = params.status;
  if (Array.isArray(params.contactEmails)) target.contactEmails = params.contactEmails.slice(0, 5);
  if (params.note !== undefined) target.note = params.note.slice(0, 400);
  if (params.wonUrl) {
    target.wonUrl = params.wonUrl;
    await addBacklinkToMonitor({
      sourceUrl: params.wonUrl,
      targetUrl: target.pitch?.targetUrl || installation.url,
      platform: "OUTREACH_WON",
    }).catch(() => {});
  }
  target.updatedAt = new Date().toISOString();
  await saveLinkOpportunities(data);
  return target;
}

export async function redraftOpportunityPitch(domain: string) {
  const data = await readLinkOpportunities();
  const target = data.items.find((i) => i.domain === domain);
  if (!target) throw Error("Link fırsatı bulunamadı.");

  if (target.contactEmails.length === 0) {
    target.contactEmails = await discoverContactEmails(target.domain);
  }
  const pitch = await draftPitchForLead(target);
  if (!pitch) throw Error("Taslak üretilemedi (LiteLLM bağlantısını kontrol edin).");
  target.pitch = pitch;
  if (target.status === "NEW") target.status = "DRAFT_READY";
  target.updatedAt = new Date().toISOString();
  await saveLinkOpportunities(data);
  return target;
}
