import { type NextRequest, NextResponse } from "next/server";
import { requireAdminApiAuth } from "@/lib/auth";
import { prisma, isDatabaseConfigured } from "@/lib/db";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminApiAuth(request);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const { alt_text } = await request.json();

  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: "Database not configured." }, { status: 503 });
  }

  const updated = await prisma.mediaAsset.update({
    where: { id },
    data: { altText: String(alt_text || "") },
  });

  return NextResponse.json({
    message: "Alt text updated successfully.",
    mediaItem: {
      id: updated.id,
      url: updated.url,
      alt_text: updated.altText,
      file_name: updated.fileName,
    },
  });
}
