import { NextRequest, NextResponse } from "next/server";
import { requireAdminApiAuth } from "@/lib/auth";
import { prisma, isDatabaseConfigured } from "@/lib/db";
import { revalidatePath } from "next/cache";

export async function POST(req: NextRequest) {
  const auth = await requireAdminApiAuth(req);
  if (!auth.ok) return auth.response;

  try {
    const { action, productIds } = await req.json();
    if (!action || !Array.isArray(productIds) || productIds.length === 0) {
      return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
    }

    if (!isDatabaseConfigured()) {
      return NextResponse.json({ error: "Database offline" }, { status: 400 });
    }

    const ids = productIds.map(String);

    if (action === "delete") {
      await prisma.product.deleteMany({
        where: { id: { in: ids } },
      });
      revalidatePath("/", "layout");
      return NextResponse.json({ message: "Products deleted successfully" });
    }

    if (action === "lock_seo" || action === "unlock_seo") {
      const lock = action === "lock_seo";
      await prisma.product.updateMany({
        where: { id: { in: ids } },
        data: {
          isSeoLocked: lock,
          aiSeoStatus: lock ? "LOCKED" : "APPROVED",
        },
      });
      revalidatePath("/", "layout");
      return NextResponse.json({
        message: lock
          ? "Selected products locked against SEO Autopilot edits."
          : "SEO lock removed from selected products.",
      });
    }

    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  } catch {
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
