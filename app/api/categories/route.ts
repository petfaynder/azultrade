import { type NextRequest, NextResponse } from "next/server";
import { getCategories, createCategory } from "@/lib/database";
import { slug } from "github-slugger";
import { requireAdminApiAuth } from "@/lib/auth";
import { revalidatePath } from "next/cache";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const sortBy = searchParams.get("sortBy") || undefined;
    const sortOrder = (searchParams.get("sortOrder") as "asc" | "desc") || undefined;
    const siloSlug = searchParams.get("silo") || undefined;

    const categories = await getCategories({ siloSlug, sortBy, sortOrder });
    return NextResponse.json(categories);
  } catch (error) {
    console.error("API Error in GET /api/categories:", error);
    return NextResponse.json({ error: "Failed to fetch categories" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireAdminApiAuth(request);
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();
    const { name, description, image, order, silo_id } = body;

    if (!name) {
      return NextResponse.json({ error: "Category name is required" }, { status: 400 });
    }

    const newCategory = await createCategory({
      name,
      slug: slug(String(name)),
      silo_id: silo_id || "silo-agri-machinery",
      description: description || null,
      image: image || null,
      order: order || 0,
    });

    revalidatePath("/", "layout");
    return NextResponse.json(newCategory, { status: 201 });
  } catch (error: unknown) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to create category" },
      { status: 500 }
    );
  }
}
