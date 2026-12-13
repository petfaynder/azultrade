import { NextResponse, type NextRequest } from "next/server";
import { requireAdminApiAuth } from "@/lib/auth";
import { getMessages } from "@/lib/database";
import { prisma, isDatabaseConfigured } from "@/lib/db";

export async function GET(request: NextRequest) {
  const auth = await requireAdminApiAuth(request);
  if (!auth.ok) return auth.response;

  try {
    const { searchParams } = new URL(request.url);
    const page = parseInt(searchParams.get("page") || "1", 10);
    const limit = parseInt(searchParams.get("limit") || "10", 10);
    const status = searchParams.get("status") || undefined;
    const sortOrder = (searchParams.get("sortOrder") as "asc" | "desc") || "desc";
    const search = searchParams.get("search") || undefined;

    const { data, count } = await getMessages({
      page,
      limit,
      status,
      sortOrder,
      search,
    });

    return NextResponse.json({
      data,
      count,
      totalPages: Math.ceil(count / limit),
      currentPage: page,
    });
  } catch {
    return NextResponse.json({ error: "Failed to fetch messages." }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  const auth = await requireAdminApiAuth(request);
  if (!auth.ok) return auth.response;

  try {
    const { ids } = await request.json();
    if (!Array.isArray(ids) || ids.length === 0) {
      return NextResponse.json({ error: "Message IDs are required." }, { status: 400 });
    }
    if (isDatabaseConfigured()) {
      await prisma.contactMessage.deleteMany({
        where: { id: { in: ids.map(String) } },
      });
    }
    return NextResponse.json({ message: "Messages deleted successfully." });
  } catch {
    return NextResponse.json({ error: "Failed to delete messages." }, { status: 500 });
  }
}
