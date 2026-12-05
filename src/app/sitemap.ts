import type { MetadataRoute } from "next";
import { prisma } from "@/lib/prisma";
import { siteUrl } from "@/lib/site";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteUrl().origin;
  const posts = await prisma.blogPost.findMany({ where: { published: true }, select: { slug: true, updatedAt: true } });
  const staticRoutes = ["", "/about", "/features", "/pricing", "/blog", "/contact", "/disclaimer", "/worksheet", "/privacy", "/terms"].map(
    (path) => ({ url: `${base}${path || "/"}`, lastModified: new Date() }),
  );
  return [
    ...staticRoutes,
    ...posts.map((post) => ({ url: `${base}/blog/${post.slug}`, lastModified: post.updatedAt })),
  ];
}
