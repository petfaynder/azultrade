import "server-only";
import { hasDegenerateRepetitionLoop } from "@/lib/ai/litellm-client";
import { checkAzulB2bCompliance } from "@/lib/ai/b2b-export-compliance";
import { SITE_URL } from "@/lib/site-config";

export interface LivePageVerificationResult {
  ok: boolean;
  httpStatus: number;
  url: string;
  wordCount: number;
  hasH1: boolean;
  hasJsonLd: boolean;
  hasRepetitionLoop: boolean;
  compliancePassed: boolean;
  reasons: string[];
}

function extractMainText(html: string): string {
  const mainMatch = html.match(/<main[\s\S]*?<\/main>/i) || html.match(/<article[\s\S]*?<\/article>/i);
  const body = mainMatch ? mainMatch[0] : html;
  return body
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * LIVE SSR POST-PUBLICATION SELF-VERIFICATION
 * Immediately fetches the live rendered SSR HTML to verify:
 * 1. HTTP 200 OK
 * 2. Valid <h1> tag & application/ld+json Schema
 * 3. Zero confidential Turkish supplier factory leaks in rendered DOM
 * 4. Minimum engineering word depth & zero repetition loops
 */
export async function verifyLivePublishedB2bUrl(
  relativePath: string,
  options?: { minWords?: number }
): Promise<LivePageVerificationResult> {
  const cleanPath = relativePath.startsWith("/") ? relativePath : `/${relativePath}`;
  const internalBase = "http://127.0.0.1:3000";
  const minWords = options?.minWords ?? 250;

  let httpStatus = 0;
  let html = "";
  let usedUrl = `${internalBase}${cleanPath}`;

  for (const base of [internalBase, SITE_URL]) {
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 8_000);
      usedUrl = `${base}${cleanPath}`;
      const res = await fetch(usedUrl, {
        signal: ctrl.signal,
        headers: {
          "User-Agent": "AzulGlobalTrade-B2BSelfVerify/2.0",
          "Cache-Control": "no-cache",
        },
      });
      clearTimeout(timer);
      httpStatus = res.status;
      if (res.ok) {
        html = await res.text();
        break;
      }
    } catch {
      // try next base
    }
  }

  const reasons: string[] = [];
  if (httpStatus !== 200 || !html) {
    reasons.push(`Live SSR URL returned HTTP ${httpStatus || 0}`);
    return {
      ok: false,
      httpStatus,
      url: usedUrl,
      wordCount: 0,
      hasH1: false,
      hasJsonLd: false,
      hasRepetitionLoop: false,
      compliancePassed: true,
      reasons,
    };
  }

  const plain = extractMainText(html);
  const wordCount = plain ? plain.split(/\s+/).length : 0;
  const hasH1 = /<h1\b/i.test(html);
  const hasJsonLd = /application\/ld\+json/i.test(html);
  const hasRepetitionLoop = hasDegenerateRepetitionLoop(plain);
  const compliance = await checkAzulB2bCompliance(plain);

  if (hasRepetitionLoop) reasons.push("Degenerate repetition loop detected in live DOM!");
  if (!compliance.passed) {
    reasons.push(`B2B Constitution violation: ${compliance.violations[0]?.advice}`);
  }
  if (!hasH1) reasons.push("Missing <h1> tag on rendered SSR page");
  if (!hasJsonLd) reasons.push("Missing JSON-LD structured data on rendered SSR page");
  if (wordCount < minWords) reasons.push(`Insufficient engineering depth (${wordCount} < ${minWords} words)`);

  return {
    ok: reasons.length === 0,
    httpStatus,
    url: usedUrl,
    wordCount,
    hasH1,
    hasJsonLd,
    hasRepetitionLoop,
    compliancePassed: compliance.passed,
    reasons,
  };
}
