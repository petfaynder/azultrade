import { NextRequest, NextResponse } from "next/server";
import { prisma, isDatabaseConfigured } from "@/lib/db";

export const dynamic = "force-dynamic";

const hits = new Map<string, { count: number; resetAt: number }>();
const JUNK_PATH_RE =
  /(^\/(wp-|xmlrpc|\.env|\.git|phpmyadmin|cgi-bin|vendor|actuator)|\.(php|asp|aspx|jsp|env|git|sql|zip|bak|map)(\/|$))/i;

export async function POST(request: NextRequest) {
  try {
    if (!isDatabaseConfigured()) {
      return NextResponse.json({ ok: false }, { status: 200 });
    }

    const ip = (request.headers.get("x-forwarded-for") || "unknown").split(",")[0].trim();
    const now = Date.now();
    const rec = hits.get(ip);
    if (!rec || rec.resetAt < now) {
      hits.set(ip, { count: 1, resetAt: now + 60_000 });
    } else if (++rec.count > 20) {
      return NextResponse.json({ ok: false }, { status: 429 });
    }
    if (hits.size > 5000) hits.clear();

    const body = (await request.json().catch(() => ({}))) as {
      path?: string;
      referrer?: string;
    };
    const rawPath = String(body.path || "").trim();
    if (
      !rawPath ||
      !rawPath.startsWith("/") ||
      rawPath.startsWith("/api/") ||
      rawPath.startsWith("/admin") ||
      rawPath === "/login"
    ) {
      return NextResponse.json({ ok: false }, { status: 400 });
    }

    const cleanPath = rawPath.split(/[?#]/)[0].slice(0, 245);
    if (JUNK_PATH_RE.test(cleanPath)) {
      return NextResponse.json({ ok: false }, { status: 400 });
    }
    const cleanRef = body.referrer ? String(body.referrer).slice(0, 490) : null;

    await prisma.notFoundLog.upsert({
      where: { path: cleanPath },
      create: {
        path: cleanPath,
        referrer: cleanRef,
        hitCount: 1,
        resolved: false,
      },
      update: {
        hitCount: { increment: 1 },
        ...(cleanRef ? { referrer: cleanRef } : {}),
      },
    });

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false }, { status: 200 });
  }
}
