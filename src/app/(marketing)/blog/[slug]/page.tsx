import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { formatDate } from "@/lib/format";
import { getCurrentUser } from "@/lib/auth";

type Params = { slug: string };

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { slug } = await params;
  const post = await prisma.blogPost.findUnique({ where: { slug } });
  if (!post) return { title: "Journal" };
  return { title: post.title, description: post.excerpt };
}

export default async function BlogPostPage({ params }: { params: Promise<Params> }) {
  const { slug } = await params;
  const post = await prisma.blogPost.findUnique({ where: { slug } });
  if (!post) notFound();
  if (!post.published) {
    const user = await getCurrentUser();
    if (!user?.permissions.includes("blog.write")) notFound();
  }
  return (
    <article className="mx-auto max-w-3xl px-4 py-12">
      <p className="text-sm text-muted">{formatDate(post.publishedAt)}</p>
      <h1 className="mt-2 text-4xl">{post.title}</h1>
      <p className="mt-3 text-lg text-muted">{post.excerpt}</p>
      <div className="mt-6 space-y-4">
        {post.content.split(/\n\n+/).map((paragraph) => (
          <p key={paragraph.slice(0, 40)}>{paragraph}</p>
        ))}
      </div>
    </article>
  );
}
