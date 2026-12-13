import { NextResponse, type NextRequest } from "next/server";
import { requireAdminApiAuth } from "@/lib/auth";
import { getMessageById } from "@/lib/database";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminApiAuth(request);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const message = await getMessageById(id);
  if (!message) {
    return NextResponse.json({ error: "Message not found" }, { status: 404 });
  }
  return NextResponse.json(message);
}
