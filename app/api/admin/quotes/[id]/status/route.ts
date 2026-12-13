import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { requireAdminApiAuth } from "@/lib/auth";
import { prisma, isDatabaseConfigured } from "@/lib/db";

const updateStatusSchema = z.object({
  status: z.enum(["pending", "processed", "proforma_sent", "negotiating", "completed", "won", "cancelled", "archived"]),
});

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminApiAuth(request);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const body = await request.json();
  const validation = updateStatusSchema.safeParse(body);
  if (!validation.success) {
    return NextResponse.json({ error: validation.error.format() }, { status: 400 });
  }

  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: "Database not configured" }, { status: 503 });
  }

  const updated = await prisma.quote.update({
    where: { id },
    data: { status: validation.data.status },
  });

  return NextResponse.json(updated);
}
