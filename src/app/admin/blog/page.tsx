import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader, QueryBanner } from "@/components/ui";
import { requirePermission, requireUser } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import { formatDate } from "@/lib/format";

export const metadata: Metadata = { title: "Journal" };

export default async function AdminBlogPage({ searchParams }: { searchParams: Promise<{ error?: string; success?: string }> }) {
  const actor = await requireUser();
  requirePermission(actor, "blog.write");
  const query = await searchParams;
  const posts = await prisma.blogPost.findMany({ orderBy: { updatedAt: "desc" } });
  return (
    <div>
      <PageHeader title="Journal" description="Published posts appear on the public journal." action={<Link className="btn" href="/admin/blog/new">New post</Link>} />
      <QueryBanner error={query.error} success={query.success} />
      <div className="table-wrap">
        <table>
          <thead><tr><th>Title</th><th>Slug</th><th>Status</th><th>Updated</th></tr></thead>
          <tbody>
            {posts.map((post) => (
              <tr key={post.id}>
                <td><Link href={`/admin/blog/${post.id}`}>{post.title}</Link></td>
                <td>{post.slug}</td>
                <td>{post.published ? "Published" : "Draft"}</td>
                <td>{formatDate(post.updatedAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
