import { NextRequest, NextResponse } from "next/server";
import { prisma, isDatabaseConfigured } from "@/lib/db";
import { readActiveRedirectsMap } from "@/lib/seo/redirect-cache";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const redirects = await readActiveRedirectsMap();
    return NextResponse.json(
      { ok: true, count: Object.keys(redirects).length, redirects },
      { headers: { "Cache-Control": "public, max-age=120" } }
    );
  } catch {
    return NextResponse.json({ ok: false, count: 0, redirects: {} });
  }
}

export async function POST(request: NextRequest) {
  try {
    if (!isDatabaseConfigured()) return new NextResponse(null, { status: 204 });
    if (request.headers.get("x-internal-redirect-hit") !== "1") {
      return new NextResponse(null, { status: 204 });
    }
    const body = (await request.json().catch(() => ({}))) as { id?: string };
    if (body.id) {
      await prisma.urlRedirect
        .update({
          where: { id: String(body.id) },
          data: { hitCount: { increment: 1 } },
        })
        .catch(() => {});
    }
    return new NextResponse(null, { status: 204 });
  } catch {
    return new NextResponse(null, { status: 204 });
  }
}
