import { type NextRequest, NextResponse } from "next/server";
import { getBlogPosts, createBlogPost, getBlogPostBySlug } from "@/lib/database";
import { requireAdminApiAuth, getCurrentAdminSession } from "@/lib/auth";
import { sanitizeRichHtml } from "@/lib/security";
import { slugify } from "@/lib/utils";
import { revalidatePath } from "next/cache";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const category = searchParams.get("category") || undefined;
    const siloSlug = searchParams.get("silo") || undefined;
    const search = searchParams.get("search") || undefined;
    const limit = searchParams.get("limit") ? parseInt(searchParams.get("limit")!, 10) : undefined;
    const excludeId = searchParams.get("excludeId") || undefined;

    const adminSession = await getCurrentAdminSession();

    const posts = await getBlogPosts({
      siloSlug,
      category,
      search,
      limit,
      excludeId,
      includeDrafts: Boolean(adminSession),
    });

    return NextResponse.json(posts);
  } catch (error) {
    console.error("API Error fetching blog posts:", error);
    return NextResponse.json({ error: "Failed to fetch blog posts" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireAdminApiAuth(request);
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();
    if (!body.title || !body.content) {
      return NextResponse.json({ error: "Missing required fields: title, content" }, { status: 400 });
    }

    const baseSlug = slugify(String(body.slug || body.title));
    let slug = baseSlug;
    let counter = 2;
    while (await getBlogPostBySlug(slug)) {
      slug = `${baseSlug}-${counter++}`;
    }

    const post = await createBlogPost({
      ...body,
      slug,
      content: sanitizeRichHtml(body.content),
      status: body.status || "published",
    });

    revalidatePath("/", "layout");
    return NextResponse.json(post, { status: 201 });
  } catch (error) {
    console.error("API Error creating blog post:", error);
    return NextResponse.json({ error: "Failed to create blog post" }, { status: 500 });
  }
}
