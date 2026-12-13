import { type NextRequest, NextResponse } from "next/server";
import { requireAdminApiAuth } from "@/lib/auth";
import { getProducts } from "@/lib/database";

export async function GET(request: NextRequest) {
  const auth = await requireAdminApiAuth(request);
  if (!auth.ok) return auth.response;

  const products = await getProducts({ include_seo: true });
  const tasks = [];
  const dueDate = new Date(Date.now() + 7 * 86400_000).toISOString().split("T")[0];

  for (const p of products) {
    if (!p.has_meta_description) {
      tasks.push({
        id: `meta-${p.id}`,
        product_id: p.id,
        product_slug: p.slug,
        product_name: p.name,
        silo_slug: p.silo_slug,
        task: `Optimize B2B FOB/CIF Meta Description for "${p.name}"`,
        status: "pending",
        priority: "high",
        due_date: dueDate,
        notes: "Include MOQ, HS Code or 40ft container loading benefit.",
      });
    }
    if (!p.hs_code || !p.container_capacity) {
      tasks.push({
        id: `b2b-${p.id}`,
        product_id: p.id,
        product_slug: p.slug,
        product_name: p.name,
        silo_slug: p.silo_slug,
        task: `Add HS Code & 40ft Container Loading Specs to "${p.name}"`,
        status: "pending",
        priority: "high",
        due_date: dueDate,
        notes: "Importers & GEO search engines require 8-digit HS Code and container capacity.",
      });
    }
  }

  return NextResponse.json(tasks);
}
