import { NextResponse } from "next/server";
import { prisma, isDatabaseConfigured } from "@/lib/db";
import { installation } from "@/lib/seo/site-profile";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      {
        status: "degraded",
        database: "unconfigured",
        seoStorage: "fallback",
        domain: installation.domain,
      },
      { status: 200 }
    );
  }

  try {
    await prisma.$queryRaw`SELECT 1`;
    const seoReady = await prisma.seoSearchDay
      .count()
      .then(() => true)
      .catch(() => false);

    return NextResponse.json({
      status: "ok",
      database: "connected",
      seoStorage: seoReady ? "ready" : "migration_needed",
      domain: installation.domain,
      memorySchema: installation.memorySchema,
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    return NextResponse.json(
      {
        status: "error",
        database: "disconnected",
        error: err instanceof Error ? err.message : "DB error",
      },
      { status: 503 }
    );
  }
}
