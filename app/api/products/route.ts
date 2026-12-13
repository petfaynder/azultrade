import { type NextRequest, NextResponse } from "next/server";
import { getProducts, createProduct, getProductBySlug } from "@/lib/database";
import { revalidatePath } from "next/cache";
import { slugify } from "@/lib/utils";
import { requireAdminApiAuth, getCurrentAdminSession } from "@/lib/auth";
import { sanitizeRichHtml } from "@/lib/security";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const category = searchParams.get("category") || undefined;
    const siloSlug = searchParams.get("silo") || undefined;
    const search = searchParams.get("search") || undefined;
    const isFeatured = searchParams.get("is_featured") === "true";
    const sortBy = searchParams.get("sortBy") || undefined;
    const sortOrder = searchParams.get("sortOrder") || undefined;
    const includeSeo = searchParams.get("include_seo") === "true";

    const adminSession = await getCurrentAdminSession();

    const products = await getProducts({
      siloSlug,
      category: category && category !== "all" ? category : undefined,
      search,
      is_featured: isFeatured || undefined,
      sortBy,
      sortOrder,
      include_seo: includeSeo,
      includeInternalSecrets: Boolean(adminSession),
      includeInactive: Boolean(adminSession),
    });

    return NextResponse.json(products);
  } catch (error) {
    console.error("API Error in GET /api/products:", error);
    return NextResponse.json({ error: "Failed to fetch products" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireAdminApiAuth(request);
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();
    if (!body.name) {
      return NextResponse.json({ error: "Product name is required" }, { status: 400 });
    }

    const baseSlug = slugify(String(body.name));
    let slug = baseSlug;
    let counter = 2;
    while (await getProductBySlug(slug, { includeInternalSecrets: true })) {
      slug = `${baseSlug}-${counter++}`;
    }

    const newProduct = await createProduct({
      ...body,
      slug,
      rich_description: sanitizeRichHtml(body.rich_description || body.description || ""),
    });

    revalidatePath("/", "layout");
    return NextResponse.json(newProduct, { status: 201 });
  } catch (error) {
    console.error("API Error in POST /api/products:", error);
    return NextResponse.json({ error: "Failed to create product" }, { status: 500 });
  }
}
