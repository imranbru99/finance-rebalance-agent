import type { Metadata } from "next";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { formatDate } from "@/lib/format";

export const metadata: Metadata = { title: "Journal" };

export default async function BlogIndexPage() {
  const posts = await prisma.blogPost.findMany({ where: { published: true }, orderBy: { publishedAt: "desc" } });
  return (
    <div className="mx-auto max-w-3xl px-4 py-12">
      <h1 className="text-4xl">Journal</h1>
      <p className="mt-3 text-muted">Notes on basis points, tolerance, and the limits of a worksheet.</p>
      <div className="mt-8 space-y-4">
        {posts.map((post) => (
          <article className="card" key={post.id}>
            <p className="text-sm text-muted">{formatDate(post.publishedAt)}</p>
            <h2 className="text-2xl"><Link href={`/blog/${post.slug}`}>{post.title}</Link></h2>
            <p className="mt-2 text-muted">{post.excerpt}</p>
          </article>
        ))}
      </div>
    </div>
  );
}
