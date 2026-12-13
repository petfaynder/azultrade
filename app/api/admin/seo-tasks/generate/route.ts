import { type NextRequest, NextResponse } from "next/server";
import { requireAdminApiAuth } from "@/lib/auth";

export async function POST(request: NextRequest) {
  const auth = await requireAdminApiAuth(request);
  if (!auth.ok) return auth.response;
  return NextResponse.json({ message: "B2B SEO audit tasks synchronized." });
}
