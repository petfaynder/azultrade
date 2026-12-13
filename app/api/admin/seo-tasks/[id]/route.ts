import { type NextRequest, NextResponse } from "next/server";
import { requireAdminApiAuth } from "@/lib/auth";

export async function PATCH(request: NextRequest) {
  const auth = await requireAdminApiAuth(request);
  if (!auth.ok) return auth.response;
  return NextResponse.json({ ok: true });
}
