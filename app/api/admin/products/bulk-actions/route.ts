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

    if (action === "delete" && isDatabaseConfigured()) {
      await prisma.product.deleteMany({
        where: { id: { in: productIds.map(String) } },
      });
      revalidatePath("/", "layout");
      return NextResponse.json({ message: "Products deleted successfully" });
    }

    return NextResponse.json({ error: "Invalid action or database offline" }, { status: 400 });
  } catch {
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
