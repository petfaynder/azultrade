import { type NextRequest, NextResponse } from "next/server";
import { requireAdminApiAuth } from "@/lib/auth";
import { getProducts } from "@/lib/database";
import { slugify } from "@/lib/utils";
import { SITE_URL } from "@/lib/site-config";

export async function POST(request: NextRequest) {
  const auth = await requireAdminApiAuth(request);
  if (!auth.ok) return auth.response;

  try {
    const { topic, products } = await request.json();
    if (!topic || !Array.isArray(products)) {
      return NextResponse.json({ error: "Missing topic or products" }, { status: 400 });
    }

    const allProducts = await getProducts({ includeInternalSecrets: false });
    const matched = allProducts.filter((p) =>
      products.some((reqP: { id?: string; slug?: string }) => reqP.id === p.id || reqP.slug === p.slug)
    );

    const internalLinks = matched.map((product) => ({
      product_name: product.name,
      product_url: `${SITE_URL}/en/${product.silo_slug}/products/${product.slug}`,
      silo_slug: product.silo_slug,
      hs_code: product.hs_code,
      moq: product.moq,
      container_capacity: product.container_capacity,
    }));

    return NextResponse.json({
      title: `${topic}: Technical Specifications, FOB/CIF Container Sizing & Import Guide`,
      slug: slugify(`${topic}-technical-fob-import-guide`),
      excerpt: `Engineering and B2B container procurement guide for ${topic} sourced from CE & ISO 9001 certified Turkish plants.`,
      silo_links: internalLinks,
      author: "Azul Export Engineering Desk",
      author_role: "Senior International Trade & Machinery Specialist",
      category: "Export Engineering Guides",
      image: "/abouthero.png",
      status: "draft",
      publish_date: new Date().toISOString().split("T")[0],
      read_time: "8 min read",
      related_products: matched.map((p) => ({
        id: p.id,
        name: p.name,
        slug: p.slug,
        siloSlug: p.silo_slug,
      })),
    });
  } catch (error: unknown) {
    return NextResponse.json(
      { error: "Failed to create AI brief", details: error instanceof Error ? error.message : "Unknown" },
      { status: 500 }
    );
  }
}
