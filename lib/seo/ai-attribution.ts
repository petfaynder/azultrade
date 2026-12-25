import type { NextRequest } from "next/server";

const AI_REFERRER_HOST_MAP: Array<{ pattern: RegExp; source: string }> = [
  { pattern: /(^|\.)chatgpt\.com$|(^|\.)chat\.openai\.com$|(^|\.)oaistatic\.com$/i, source: "chatgpt" },
  { pattern: /(^|\.)perplexity\.ai$/i, source: "perplexity" },
  { pattern: /(^|\.)claude\.ai$/i, source: "claude" },
  { pattern: /(^|\.)gemini\.google\.com$/i, source: "gemini" },
  { pattern: /(^|\.)copilot\.microsoft\.com$/i, source: "copilot" },
  { pattern: /(^|\.)you\.com$/i, source: "you" },
];

const AI_UTM_MAP: Array<{ pattern: RegExp; source: string }> = [
  { pattern: /^(chatgpt|chatgpt\.com|openai)$/i, source: "chatgpt" },
  { pattern: /^(perplexity|perplexity\.ai)$/i, source: "perplexity" },
  { pattern: /^(claude|claude\.ai|anthropic)$/i, source: "claude" },
  { pattern: /^(gemini|bard)$/i, source: "gemini" },
  { pattern: /^(copilot|bing_chat)$/i, source: "copilot" },
  { pattern: /^(google_aio|ai_overview)$/i, source: "google_aio" },
];

export const AZUL_AI_REF_COOKIE = "azul_ai_ref";
export const AZUL_LANDING_COOKIE = "azul_landing";

export function detectAiReferrer(
  refererHeader?: string | null,
  utmSource?: string | null
): string | null {
  const cleanUtm = (utmSource || "").trim();
  if (cleanUtm) {
    for (const item of AI_UTM_MAP) {
      if (item.pattern.test(cleanUtm)) return item.source;
    }
  }

  if (!refererHeader) return null;
  try {
    const hostname = new URL(refererHeader).hostname.toLowerCase();
    for (const item of AI_REFERRER_HOST_MAP) {
      if (item.pattern.test(hostname)) return item.source;
    }
  } catch {
    return null;
  }
  return null;
}

export function extractRequestAttribution(request: NextRequest): {
  aiReferrerSource: string | null;
  landingPage: string | null;
} {
  const cookieAi = request.cookies.get(AZUL_AI_REF_COOKIE)?.value?.trim();
  const referer = request.headers.get("referer");
  const aiReferrerSource =
    (cookieAi ? cookieAi.slice(0, 60) : null) || detectAiReferrer(referer, null);

  let landingPage = request.cookies.get(AZUL_LANDING_COOKIE)?.value?.trim() || null;
  if (!landingPage && referer) {
    try {
      const refUrl = new URL(referer);
      if (refUrl.pathname && refUrl.pathname.startsWith("/")) {
        landingPage = refUrl.pathname.slice(0, 250);
      }
    } catch {
      // ignore invalid referer URL
    }
  }

  return {
    aiReferrerSource: aiReferrerSource ? aiReferrerSource.slice(0, 60) : null,
    landingPage: landingPage ? landingPage.slice(0, 250) : null,
  };
}
