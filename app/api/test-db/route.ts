import { NextResponse, type NextRequest } from "next/server";
import { requireAdminApiAuth } from "@/lib/auth";
import { isDatabaseConfigured, prisma } from "@/lib/db";

export async function GET(request: NextRequest) {
  const auth = await requireAdminApiAuth(request);
  if (!auth.ok) return auth.response;

  const dbConfigured = isDatabaseConfigured();
  if (!dbConfigured) {
    return NextResponse.json({
      ok: true,
      mode: "seed-catalog-fallback",
      message: "DATABASE_URL not yet connected; serving deterministic Multi-Silo B2B seed catalog.",
    });
  }

  try {
    const [silos, products, posts] = await Promise.all([
      prisma.silo.count(),
      prisma.product.count(),
      prisma.blogPost.count(),
    ]);
    return NextResponse.json({ ok: true, mode: "postgresql-prisma", silos, products, posts });
  } catch (error: unknown) {
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : "DB connection error" },
      { status: 500 }
    );
  }
}
