import { type NextRequest, NextResponse } from "next/server";
import { getBlogPostBySlug, incrementBlogViews } from "@/lib/database";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  try {
    if (!slug) {
      return NextResponse.json({ error: "Slug is required" }, { status: 400 });
    }
    const post = await getBlogPostBySlug(slug);
    if (!post) {
      return NextResponse.json({ error: "Post not found" }, { status: 404 });
    }
    void incrementBlogViews(post.id);
    return NextResponse.json(post);
  } catch {
    return NextResponse.json({ error: "Failed to fetch blog post" }, { status: 500 });
  }
}
