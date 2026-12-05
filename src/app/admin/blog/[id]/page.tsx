import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader, QueryBanner } from "@/components/ui";
import { BlogFields } from "@/components/blog-form";
import { requirePermission, requireUser } from "@/lib/guards";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = { title: "Edit post" };

export default async function EditBlogPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string; success?: string }>;
}) {
  const actor = await requireUser();
  requirePermission(actor, "blog.write");
  const { id } = await params;
  const query = await searchParams;
  const post = await prisma.blogPost.findUnique({ where: { id } });
  if (!post) notFound();
  return (
    <div>
      <PageHeader title={post.title} description="Edits publish immediately when the published box is checked." />
      <QueryBanner error={query.error} success={query.success} />
      <BlogFields post={post} />
    </div>
  );
}
