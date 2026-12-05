import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  const base = siteUrl().origin;
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/desk", "/holdings", "/targets", "/runs", "/notifications", "/settings", "/admin", "/api/"],
    },
    sitemap: `${base}/sitemap.xml`,
  };
}
