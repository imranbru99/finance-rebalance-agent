import type { Metadata } from "next";
import { PageHeader, QueryBanner } from "@/components/ui";
import { ConfirmSubmit, StatefulForm, SubmitButton } from "@/components/forms";
import { requirePermission, requireUser } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import { dollarsToInput } from "@/lib/money";
import { deletePlanAction, savePlanAction } from "@/server/admin-actions";

export const metadata: Metadata = { title: "Pricing" };

export default async function PricingAdminPage({ searchParams }: { searchParams: Promise<{ error?: string; success?: string }> }) {
  const actor = await requireUser();
  requirePermission(actor, "catalog.write");
  const query = await searchParams;
  const plans = await prisma.pricingPlan.findMany({ orderBy: { sortOrder: "asc" } });
  return (
    <div>
      <PageHeader title="Pricing labels" description="These are catalog labels. The app does not charge a card." />
      <QueryBanner error={query.error} success={query.success} />
      <div className="grid gap-4">
        {plans.map((plan) => (
          <div key={plan.id}>
            <StatefulForm action={savePlanAction} className="card grid gap-3">
              <input type="hidden" name="id" value={plan.id} />
              <label className="label">Key<input className="input" name="key" defaultValue={plan.key} required /></label>
              <label className="label">Name<input className="input" name="name" defaultValue={plan.name} required /></label>
              <label className="label">Monthly price<input className="input" name="price" defaultValue={dollarsToInput(plan.priceCents)} required /></label>
              <label className="label">Description<textarea className="textarea" name="description" defaultValue={plan.description} required /></label>
              <label className="label">Features, one per line<textarea className="textarea" name="features" defaultValue={plan.features} required /></label>
              <label className="label">Sort<input className="input" name="sortOrder" defaultValue={plan.sortOrder} /></label>
              <label className="flex items-center gap-2 text-sm font-semibold">
                <input type="checkbox" name="highlighted" defaultChecked={plan.highlighted} /> Highlighted
              </label>
              <SubmitButton>Save plan</SubmitButton>
            </StatefulForm>
            <form className="mt-2" action={deletePlanAction}>
              <input type="hidden" name="id" value={plan.id} />
              <ConfirmSubmit label={`Delete ${plan.name}`} message="Delete this plan label?" />
            </form>
          </div>
        ))}
      </div>
      <StatefulForm action={savePlanAction} className="card mt-6 grid gap-3">
        <h2 className="text-2xl">Add a plan</h2>
        <label className="label">Key<input className="input" name="key" required /></label>
        <label className="label">Name<input className="input" name="name" required /></label>
        <label className="label">Monthly price<input className="input" name="price" defaultValue="0.00" required /></label>
        <label className="label">Description<textarea className="textarea" name="description" required /></label>
        <label className="label">Features<textarea className="textarea" name="features" required /></label>
        <label className="label">Sort<input className="input" name="sortOrder" defaultValue="4" /></label>
        <SubmitButton>Add plan</SubmitButton>
      </StatefulForm>
    </div>
  );
}
