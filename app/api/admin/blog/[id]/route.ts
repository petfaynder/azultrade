import { type NextRequest, NextResponse } from "next/server";
import { getBlogPostById, updateBlogPost, deleteBlogPost } from "@/lib/database";
import { requireAdminApiAuth } from "@/lib/auth";
import { sanitizeRichHtml } from "@/lib/security";
import { slugify } from "@/lib/utils";
import { revalidatePath } from "next/cache";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminApiAuth(request);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const post = await getBlogPostById(id);
  if (!post) {
    return NextResponse.json({ error: "Post not found" }, { status: 404 });
  }
  return NextResponse.json(post);
}

export async function PUT(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminApiAuth(request);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  try {
    const body = await request.json();
    if (body.title && !body.slug) {
      body.slug = slugify(String(body.title));
    }
    if (body.content !== undefined) {
      body.content = sanitizeRichHtml(body.content);
    }
    const updatedPost = await updateBlogPost(id, body);
    revalidatePath("/", "layout");
    return NextResponse.json(updatedPost);
  } catch {
    return NextResponse.json({ error: "Failed to update blog post" }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminApiAuth(request);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  try {
    await deleteBlogPost(id);
    revalidatePath("/", "layout");
    return NextResponse.json({ message: "Blog post deleted successfully" });
  } catch {
    return NextResponse.json({ error: "Failed to delete blog post" }, { status: 500 });
  }
}
