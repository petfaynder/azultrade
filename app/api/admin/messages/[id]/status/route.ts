import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { requireAdminApiAuth } from "@/lib/auth";
import { prisma, isDatabaseConfigured } from "@/lib/db";

const statusSchema = z.object({
  status: z.enum(["Yeni", "Okundu", "Cevaplandı", "Arşivlendi"]),
});

export async function PUT(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminApiAuth(request);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const body = await request.json();
  const validation = statusSchema.safeParse(body);
  if (!validation.success) {
    return NextResponse.json({ errors: validation.error.flatten().fieldErrors }, { status: 400 });
  }

  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: "Database not configured" }, { status: 503 });
  }

  const data = await prisma.contactMessage.update({
    where: { id },
    data: { status: validation.data.status },
  });

  return NextResponse.json({ message: "Status updated successfully", data });
}
