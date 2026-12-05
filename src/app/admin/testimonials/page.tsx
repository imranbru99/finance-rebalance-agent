import type { Metadata } from "next";
import { PageHeader, QueryBanner } from "@/components/ui";
import { ConfirmSubmit, StatefulForm, SubmitButton } from "@/components/forms";
import { requirePermission, requireUser } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import { deleteTestimonialAction, saveTestimonialAction } from "@/server/admin-actions";

export const metadata: Metadata = { title: "Testimonials" };

export default async function TestimonialsPage({ searchParams }: { searchParams: Promise<{ error?: string; success?: string }> }) {
  const actor = await requireUser();
  requirePermission(actor, "catalog.write");
  const query = await searchParams;
  const rows = await prisma.testimonial.findMany({ orderBy: { sortOrder: "asc" } });
  return (
    <div>
      <PageHeader title="Testimonials" description="Short notes from planning desks. They appear on the home page when published." />
      <QueryBanner error={query.error} success={query.success} />
      <div className="grid gap-4">
        {rows.map((row) => (
          <StatefulForm key={row.id} action={saveTestimonialAction} className="card grid gap-3">
            <input type="hidden" name="id" value={row.id} />
            <label className="label">Quote<textarea className="textarea" name="quote" defaultValue={row.quote} required /></label>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="label">Author<input className="input" name="author" defaultValue={row.author} required /></label>
              <label className="label">Role<input className="input" name="role" defaultValue={row.role} required /></label>
              <label className="label">Company<input className="input" name="company" defaultValue={row.company} required /></label>
              <label className="label">Sort<input className="input" name="sortOrder" defaultValue={row.sortOrder} /></label>
            </div>
            <label className="flex items-center gap-2 text-sm font-semibold">
              <input type="checkbox" name="published" defaultChecked={row.published} /> Published
            </label>
            <SubmitButton>Save testimonial</SubmitButton>
          </StatefulForm>
        ))}
        {rows.map((row) => (
          <form key={`${row.id}-delete`} action={deleteTestimonialAction}>
            <input type="hidden" name="id" value={row.id} />
            <ConfirmSubmit label={`Delete ${row.author}`} message="Delete this testimonial?" />
          </form>
        ))}
      </div>
      <StatefulForm action={saveTestimonialAction} className="card mt-6 grid gap-3">
        <h2 className="text-2xl">Add a testimonial</h2>
        <label className="label">Quote<textarea className="textarea" name="quote" required /></label>
        <label className="label">Author<input className="input" name="author" required /></label>
        <label className="label">Role<input className="input" name="role" required /></label>
        <label className="label">Company<input className="input" name="company" required /></label>
        <label className="label">Sort<input className="input" name="sortOrder" defaultValue="3" /></label>
        <label className="flex items-center gap-2 text-sm font-semibold">
          <input type="checkbox" name="published" defaultChecked /> Published
        </label>
        <SubmitButton>Add testimonial</SubmitButton>
      </StatefulForm>
    </div>
  );
}
