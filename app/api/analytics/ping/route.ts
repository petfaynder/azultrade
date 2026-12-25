import { NextRequest, NextResponse } from "next/server";
import { prisma, isDatabaseConfigured } from "@/lib/db";
import { AZUL_AI_REF_COOKIE, detectAiReferrer } from "@/lib/seo/ai-attribution";
import { isValidLocale } from "@/lib/site-config";

export const dynamic = "force-dynamic";

const BOT_UA_RE =
  /bot|crawl|spider|slurp|headless|lighthouse|pagespeed|wget|curl|python|axios|node-fetch|uptime|monitor|facebookexternalhit|whatsapp|telegram|discord|gptbot|claudebot|perplexitybot|bytespider|ahrefs|semrush|mj12bot|dotbot|petalbot|SEO-SelfVerifyAgent|SEO-SiteHealth|Site-SEO\//i;

export async function POST(request: NextRequest) {
  try {
    if (!isDatabaseConfigured()) {
      return new NextResponse(null, { status: 204 });
    }

    const ua = request.headers.get("user-agent") || "";
    if (!ua || BOT_UA_RE.test(ua)) {
      return new NextResponse(null, { status: 204 });
    }

    const raw = await request.text();
    if (!raw || raw.length > 2048) {
      return new NextResponse(null, { status: 204 });
    }

    const body = JSON.parse(raw) as {
      sessionKey?: string;
      path?: string;
      referrer?: string;
      utmSource?: string;
    };

    const sessionKey = String(body.sessionKey || "").trim();
    if (!/^[a-zA-Z0-9_:-]{8,76}$/.test(sessionKey)) {
      return new NextResponse(null, { status: 204 });
    }

    const cleanPath = String(body.path || "/").split(/[?#]/)[0].slice(0, 245) || "/";
    if (cleanPath.startsWith("/admin") || cleanPath.startsWith("/api") || cleanPath === "/login") {
      return new NextResponse(null, { status: 204 });
    }

    const firstSeg = cleanPath.split("/").filter(Boolean)[0];
    const locale = isValidLocale(firstSeg) ? firstSeg : "en";
    const referrer = body.referrer ? String(body.referrer).slice(0, 490) : null;
    const utmSource = body.utmSource ? String(body.utmSource).slice(0, 75) : null;
    const aiCookie = request.cookies.get(AZUL_AI_REF_COOKIE)?.value?.trim();
    const aiReferrerSource =
      (aiCookie ? aiCookie.slice(0, 60) : null) || detectAiReferrer(referrer, utmSource);
    const country =
      (
        request.headers.get("cf-ipcountry") ||
        request.headers.get("x-vercel-ip-country") ||
        ""
      )
        .trim()
        .slice(0, 12) || null;

    const existing = await prisma.siteVisitSession.findUnique({
      where: { sessionKey },
      select: { id: true, aiReferrerSource: true },
    });

    if (!existing) {
      await prisma.siteVisitSession.create({
        data: {
          sessionKey,
          landingPage: cleanPath,
          referrer,
          utmSource,
          aiReferrerSource,
          country,
          locale,
          pageViews: 1,
        },
      });
    } else {
      await prisma.siteVisitSession.update({
        where: { id: existing.id },
        data: {
          pageViews: { increment: 1 },
          ...(!existing.aiReferrerSource && aiReferrerSource ? { aiReferrerSource } : {}),
        },
      });
    }

    return new NextResponse(null, { status: 204 });
  } catch {
    return new NextResponse(null, { status: 204 });
  }
}
