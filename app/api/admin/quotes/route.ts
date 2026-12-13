import { NextResponse, type NextRequest } from "next/server";
import { requireAdminApiAuth } from "@/lib/auth";
import { getQuotesAdmin } from "@/lib/database";

export async function GET(request: NextRequest) {
  const auth = await requireAdminApiAuth(request);
  if (!auth.ok) return auth.response;

  const quotes = await getQuotesAdmin();
  return NextResponse.json(quotes);
}
