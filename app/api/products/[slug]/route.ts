import { type NextRequest, NextResponse } from "next/server";
import { getProductBySlug, updateProduct, deleteProduct } from "@/lib/database";
import { revalidatePath } from "next/cache";
import { slugify } from "@/lib/utils";
import { requireAdminApiAuth, getCurrentAdminSession } from "@/lib/auth";
import { sanitizeRichHtml } from "@/lib/security";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  try {
    const adminSession = await getCurrentAdminSession();
    const product = await getProductBySlug(slug, {
      includeInternalSecrets: Boolean(adminSession),
    });

    if (!product) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 });
    }
    return NextResponse.json(product);
  } catch (error) {
    console.error(`API Error in GET /api/products/${slug}:`, error);
    return NextResponse.json({ error: "Failed to fetch product" }, { status: 500 });
  }
}

export async function PUT(
  request: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  const auth = await requireAdminApiAuth(request);
  if (!auth.ok) return auth.response;

  const { slug: currentSlug } = await context.params;
  try {
    const body = await request.json();
    const productToUpdate = await getProductBySlug(currentSlug, { includeInternalSecrets: true });
    if (!productToUpdate) {
      return NextResponse.json({ error: "Product to update not found" }, { status: 404 });
    }

    const updateData: Record<string, unknown> = { ...body };
    if (body.rich_description !== undefined) {
      updateData.rich_description = sanitizeRichHtml(body.rich_description);
    }

    if (body.name && body.name !== productToUpdate.name) {
      const baseSlug = slugify(String(body.name));
      let newSlug = baseSlug;
      let counter = 2;
      let existing = await getProductBySlug(newSlug, { includeInternalSecrets: true });
      while (existing && existing.id !== productToUpdate.id) {
        newSlug = `${baseSlug}-${counter++}`;
        existing = await getProductBySlug(newSlug, { includeInternalSecrets: true });
      }
      updateData.slug = newSlug;
    }

    const updated = await updateProduct(productToUpdate.id, updateData);
    revalidatePath("/", "layout");
    return NextResponse.json(updated);
  } catch (error) {
    console.error(`API Error in PUT /api/products/${currentSlug}:`, error);
    return NextResponse.json({ error: "Failed to update product" }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  const auth = await requireAdminApiAuth(request);
  if (!auth.ok) return auth.response;

  const { slug } = await context.params;
  try {
    const productToDelete = await getProductBySlug(slug, { includeInternalSecrets: true });
    if (!productToDelete) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 });
    }

    await deleteProduct(productToDelete.id);
    revalidatePath("/", "layout");
    return NextResponse.json({ message: "Product deleted successfully" });
  } catch (error) {
    console.error(`API Error in DELETE /api/products/${slug}:`, error);
    return NextResponse.json({ error: "Failed to delete product" }, { status: 500 });
  }
}
