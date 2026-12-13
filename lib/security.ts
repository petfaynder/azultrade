/**
 * Deterministic server-safe HTML sanitizer & plain-text extractor for rich B2B descriptions and blog posts.
 * Blocks <script>, <iframe> (except YouTube embeds), inline JS event handlers (onerror, onclick...), javascript:/data: URIs.
 */

const DANGEROUS_TAG_BLOCKS = /<(script|style|object|embed|applet|meta|link|form|input|button|base)\b[\s\S]*?<\/\1>/gi;
const DANGEROUS_SELF_CLOSING = /<(script|style|object|embed|applet|meta|link|form|input|button|base)\b[^>]*\/?>/gi;
const SAFE_YOUTUBE_IFRAME = /^https:\/\/(www\.)?(youtube\.com\/embed\/|youtube-nocookie\.com\/embed\/)[a-zA-Z0-9_-]+$/;

export function sanitizeRichHtml(dirty: string | null | undefined): string {
  if (!dirty) return "";

  let html = String(dirty)
    .replace(DANGEROUS_TAG_BLOCKS, "")
    .replace(DANGEROUS_SELF_CLOSING, "");

  // Filter iframes: only allow clean YouTube embeds
  html = html.replace(/<iframe\b([^>]*)>[\s\S]*?<\/iframe>/gi, (full, attrs: string) => {
    const srcMatch = attrs.match(/\bsrc\s*=\s*["']([^"']+)["']/i);
    if (!srcMatch || !SAFE_YOUTUBE_IFRAME.test(srcMatch[1].trim())) {
      return "";
    }
    return `<iframe src="${srcMatch[1].trim()}" title="Product Video" loading="lazy" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>`;
  });

  // Strip inline on* event handlers (onclick, onerror, onload, etc.)
  html = html.replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "");

  // Neutralize javascript: and data:text/html URIs in href/src
  html = html.replace(
    /\b(href|src|xlink:href|action)\s*=\s*(["'])\s*(?:javascript:|vbscript:|data:text\/html)[^"']*\2/gi,
    '$1="#"'
  );

  return html.trim();
}

export function stripHtmlToText(html: string | null | undefined): string {
  if (!html) return "";
  return String(html)
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/\s+/g, " ")
    .trim();
}

// Lightweight in-memory sliding-window rate limiter for public RFQ & Contact endpoints
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

export function checkRateLimit(
  key: string,
  maxRequests = 8,
  windowMs = 60_000
): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  if (rateBuckets.size > 5000) {
    for (const [k, v] of rateBuckets) {
      if (v.resetAt <= now) rateBuckets.delete(k);
    }
  }

  const current = rateBuckets.get(key);
  if (!current || current.resetAt <= now) {
    rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, retryAfterSec: 0 };
  }

  if (current.count >= maxRequests) {
    return {
      allowed: false,
      retryAfterSec: Math.max(1, Math.ceil((current.resetAt - now) / 1000)),
    };
  }

  current.count += 1;
  return { allowed: true, retryAfterSec: 0 };
}
