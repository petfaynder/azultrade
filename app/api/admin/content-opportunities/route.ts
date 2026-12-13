import { type NextRequest, NextResponse } from "next/server";
import { requireAdminApiAuth } from "@/lib/auth";
import { getProducts, getBlogPosts } from "@/lib/database";

export async function GET(request: NextRequest) {
  const auth = await requireAdminApiAuth(request);
  if (!auth.ok) return auth.response;

  const [products, blogPosts] = await Promise.all([
    getProducts({ include_seo: true }),
    getBlogPosts({ includeDrafts: true }),
  ]);

  const topicMap = new Map<
    string,
    {
      topic: string;
      silo_slug: string;
      count: number;
      products: { id: string; name: string; slug: string; silo_slug: string }[];
      status: "pending" | "completed";
      linked_blog_posts: { id: string; title: string; slug: string }[];
    }
  >();

  for (const p of products) {
    const topics = p.seo_info?.related_topics || [];
    for (const t of topics) {
      const existing = topicMap.get(t) || {
        topic: t,
        silo_slug: p.silo_slug,
        count: 0,
        products: [],
        status: "pending" as const,
        linked_blog_posts: [],
      };
      existing.count += 1;
      existing.products.push({
        id: p.id,
        name: p.name,
        slug: p.slug,
        silo_slug: p.silo_slug,
      });

      const matchingBlogs = blogPosts.filter(
        (bp) =>
          bp.silo_slug === p.silo_slug &&
          (bp.title.toLowerCase().includes(t.toLowerCase().split(" ")[0]) ||
            bp.related_products?.some((rp) => rp.id === p.id))
      );
      if (matchingBlogs.length > 0) {
        existing.status = "completed";
        existing.linked_blog_posts = matchingBlogs.map((mb) => ({
          id: mb.id,
          title: mb.title,
          slug: mb.slug,
        }));
      }

      topicMap.set(t, existing);
    }
  }

  return NextResponse.json([...topicMap.values()].sort((a, b) => b.count - a.count));
}

export async function POST(request: NextRequest) {
  const auth = await requireAdminApiAuth(request);
  if (!auth.ok) return auth.response;
  return NextResponse.json({ ok: true });
}

export async function DELETE(request: NextRequest) {
  const auth = await requireAdminApiAuth(request);
  if (!auth.ok) return auth.response;
  return NextResponse.json({ ok: true });
}
