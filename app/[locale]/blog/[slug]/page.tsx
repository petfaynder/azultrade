import { notFound, permanentRedirect } from "next/navigation";
import { getBlogPostBySlug } from "@/lib/database";
import { DEFAULT_LOCALE, isValidLocale } from "@/lib/site-config";

export default async function LegacyLocalizedBlogRedirect({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  const loc = isValidLocale(locale) ? locale : DEFAULT_LOCALE;
  const post = await getBlogPostBySlug(slug);
  if (!post) notFound();

  permanentRedirect(`/${loc}/${post.silo_slug || "agricultural-machinery"}/guides/${post.slug}`);
}
