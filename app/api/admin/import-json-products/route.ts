import { NextRequest, NextResponse } from "next/server";
import { requireAdminApiAuth } from "@/lib/auth";
import { createProduct, getProductBySlug } from "@/lib/database";
import { slugify } from "@/lib/utils";
import { sanitizeRichHtml } from "@/lib/security";
import { revalidatePath } from "next/cache";

export async function POST(request: NextRequest) {
  const auth = await requireAdminApiAuth(request);
  if (!auth.ok) return auth.response;

  try {
    const jsonData = await request.json();
    const { products, silo_id } = jsonData;

    if (!products || !Array.isArray(products)) {
      return NextResponse.json({ error: 'Invalid JSON: "products" array missing' }, { status: 400 });
    }

    const results = [];
    const errors = [];

    for (const [index, product] of products.entries()) {
      try {
        if (!product.name) {
          errors.push(`Product ${index + 1}: Missing required name field`);
          continue;
        }

        const baseSlug = slugify(String(product.name).trim());
        let slug = baseSlug;
        let counter = 2;
        while (await getProductBySlug(slug, { includeInternalSecrets: true })) {
          slug = `${baseSlug}-${counter++}`;
        }

        const technicalSpecsArray =
          product.technical_specs && typeof product.technical_specs === "object" && !Array.isArray(product.technical_specs)
            ? Object.entries(product.technical_specs).map(([title, value]) => ({
                title,
                value: String(value),
              }))
            : Array.isArray(product.technical_specs)
              ? product.technical_specs
              : [];

        const additionalInfoArray = Array.isArray(product.additional_info)
          ? product.additional_info.map((item: Record<string, unknown>) => ({
              title: String(item.question || item.title || ""),
              content: sanitizeRichHtml(String(item.answer || item.content || "")),
            }))
          : [];

        const imagesArray = Array.isArray(product.images)
          ? product.images
              .map((img: unknown, idx: number) => {
                if (typeof img === "string") {
                  return { url: img, alt: `${product.name} - Export Photo ${idx + 1}` };
                }
                const obj = img as { url?: string; alt?: string };
                return {
                  url: obj.url || "",
                  alt: obj.alt || `${product.name} - Export Photo ${idx + 1}`,
                };
              })
              .filter((img: { url: string }) => Boolean(img.url))
          : [];

        const created = await createProduct({
          silo_id: product.silo_id || silo_id || "silo-agri-machinery",
          category_id: product.category_id || null,
          slug,
          name: String(product.name).trim(),
          internal_manufacturer_name: String(product.manufacturer || product.internal_manufacturer_name || "").trim(),
          public_brand_name: String(product.public_brand_name || "Azul Global Trade — Verified Turkish OEM").trim(),
          hide_manufacturer: product.hide_manufacturer !== false,
          price: String(product.price || "Request FOB / CIF Quote").trim(),
          hs_code: product.hs_code || null,
          moq: product.moq || "1 Unit",
          container_capacity: product.container_capacity || null,
          rich_description: sanitizeRichHtml(product.rich_description || product.description || ""),
          features: Array.isArray(product.features) ? product.features : [],
          technical_specs: technicalSpecsArray,
          additional_info: additionalInfoArray,
          images: imagesArray,
          videos: Array.isArray(product.videos) ? product.videos : [],
          pdf_document: product.pdf_document || null,
          badge: product.badge || null,
          status: ["active", "inactive", "draft"].includes(product.status) ? product.status : "active",
          is_featured: Boolean(product.is_featured),
          seo_info: product.seo_info || null,
          structured_data: product.structured_data || null,
        });

        results.push(created);
      } catch (err: unknown) {
        errors.push(
          `Product ${index + 1} (${product.name}): ${err instanceof Error ? err.message : "Import failed"}`
        );
      }
    }

    revalidatePath("/", "layout");
    return NextResponse.json({
      success: true,
      imported: results.length,
      errors: errors.length,
      products: results.map((p) => ({ id: p.id, name: p.name, slug: p.slug })),
      error_details: errors,
    });
  } catch (error: unknown) {
    return NextResponse.json(
      { error: "Import failed", details: error instanceof Error ? error.message : "Unknown" },
      { status: 500 }
    );
  }
}
