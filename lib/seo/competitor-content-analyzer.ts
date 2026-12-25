import { competitorDomain, ownDomain, preset } from "./site-profile";
import { plainText } from "./seo-content-quality";

export interface AnalyzedCompetitorPage {
  url: string;
  domain: string;
  wordCount: number;
  h2Headings: string[];
  hasTable: boolean;
}

export async function analyzeCompetitorContentGap(
  focusKeyword: string,
  maxPages = 3
): Promise<{
  focusKeyword: string;
  analyzedPages: AnalyzedCompetitorPage[];
  promptBrief: string;
}> {
  const analyzedPages: AnalyzedCompetitorPage[] = [];
  const excluded = new Set(preset?.excludedDomains || []);

  try {
    const searchUrl = `https://html.duckduckgo.com/html/?q=${encodeURIComponent(focusKeyword + " specifications export")}`;
    const res = await fetch(searchUrl, {
      signal: AbortSignal.timeout(8000),
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; AzulExportResearchBot/2.0)",
      },
    });
    if (res.ok) {
      const html = await res.text();
      const urls: string[] = [];
      const linkRe = /uddg=([^&"']+)/gi;
      let m: RegExpExecArray | null;
      while ((m = linkRe.exec(html)) && urls.length < maxPages * 3) {
        try {
          const decoded = decodeURIComponent(m[1]);
          if (!/^https?:\/\//i.test(decoded)) continue;
          const dom = competitorDomain(decoded);
          if (!dom || ownDomain(dom) || excluded.has(dom)) continue;
          if (!urls.some((u) => competitorDomain(u) === dom)) urls.push(decoded);
        } catch {
          // ignore
        }
      }

      for (const url of urls.slice(0, maxPages)) {
        try {
          const pageRes = await fetch(url, {
            signal: AbortSignal.timeout(6500),
            headers: { "User-Agent": "Mozilla/5.0 (compatible; AzulExportResearchBot/2.0)" },
          });
          if (!pageRes.ok) continue;
          const pageHtml = await pageRes.text();
          const h2Headings = [...pageHtml.matchAll(/<h2\b[^>]*>([\s\S]*?)<\/h2>/gi)]
            .map((h) => plainText(h[1]).slice(0, 90))
            .filter((h) => h.length >= 6)
            .slice(0, 7);
          const words = plainText(pageHtml).split(/\s+/).filter(Boolean).length;
          if (words < 180) continue;
          analyzedPages.push({
            url,
            domain: competitorDomain(url) || url,
            wordCount: words,
            h2Headings,
            hasTable: /<table\b/i.test(pageHtml),
          });
        } catch {
          // ignore slow external page
        }
      }
    }
  } catch {
    // non-blocking
  }

  if (analyzedPages.length === 0) {
    return { focusKeyword, analyzedPages: [], promptBrief: "" };
  }

  const avgWords = Math.round(
    analyzedPages.reduce((s, p) => s + p.wordCount, 0) / analyzedPages.length
  );
  const sampleHeadings = [
    ...new Set(analyzedPages.flatMap((p) => p.h2Headings)),
  ].slice(0, 8);

  const promptBrief = [
    `LIVE SERP COMPETITOR BENCHMARK (${analyzedPages.length} ranking B2B pages, avg ~${avgWords} words):`,
    sampleHeadings.length > 0
      ? `- Competitor H2 subtopics covered: ${sampleHeadings.join(" | ")}`
      : "",
    `- Outperform them with deeper engineering specificity (ST-52/Boron metallurgy, PTO HP, 8-digit HS Code, 40ft High Cube SKD loading count, and structured comparison table).`,
  ]
    .filter(Boolean)
    .join("\n");

  return { focusKeyword, analyzedPages, promptBrief };
}
