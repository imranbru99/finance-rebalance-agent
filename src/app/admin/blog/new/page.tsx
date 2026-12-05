import type { Metadata } from "next";
import { PageHeader } from "@/components/ui";
import { BlogFields } from "@/components/blog-form";

export const metadata: Metadata = { title: "New post" };

export default function NewBlogPage() {
  return (
    <div>
      <PageHeader title="New post" description="Write about the worksheet. Avoid filler copy." />
      <BlogFields />
    </div>
  );
}
