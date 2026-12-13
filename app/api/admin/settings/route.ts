import { NextResponse, type NextRequest } from "next/server";
import { requireAdminApiAuth } from "@/lib/auth";
import { getCompanySettings } from "@/lib/database";
import { prisma, isDatabaseConfigured } from "@/lib/db";
import { revalidatePath } from "next/cache";

export async function GET(request: NextRequest) {
  const auth = await requireAdminApiAuth(request);
  if (!auth.ok) return auth.response;

  const profile = await getCompanySettings();
  return NextResponse.json({ profile });
}

export async function PUT(request: NextRequest) {
  const auth = await requireAdminApiAuth(request);
  if (!auth.ok) return auth.response;

  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: "Database not connected" }, { status: 503 });
  }

  const body = await request.json();
  const current = await getCompanySettings();
  const updated = { ...current, ...(body.profile || {}) };

  await prisma.siteSetting.upsert({
    where: { key: "company.profile" },
    create: {
      key: "company.profile",
      group: "GENERAL",
      valueJson: updated as unknown as object,
    },
    update: {
      valueJson: updated as unknown as object,
    },
  });

  revalidatePath("/", "layout");
  return NextResponse.json({ ok: true, profile: updated });
}
