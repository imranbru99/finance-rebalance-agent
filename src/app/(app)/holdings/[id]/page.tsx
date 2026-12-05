import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader, QueryBanner } from "@/components/ui";
import { HoldingForm } from "@/components/holding-form";
import { ConfirmSubmit } from "@/components/forms";
import { requireUser } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import { dollarsToInput } from "@/lib/money";
import { deleteHoldingAction } from "@/server/portfolio-actions";

export const metadata: Metadata = { title: "Edit holding" };

export default async function EditHoldingPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string; success?: string }>;
}) {
  const actor = await requireUser();
  const { id } = await params;
  const query = await searchParams;
  const holding = await prisma.holding.findFirst({ where: { id, portfolio: { userId: actor.id } } });
  if (!holding) notFound();
  return (
    <div>
      <PageHeader title={holding.name} description="Update the sleeve name, class, or dollar value." />
      <QueryBanner error={query.error} success={query.success} />
      <HoldingForm
        portfolioId={holding.portfolioId}
        returnTo={`/holdings/${holding.id}`}
        holding={{ id: holding.id, assetClass: holding.assetClass, name: holding.name, dollars: dollarsToInput(holding.valueCents) }}
      />
      <form className="mt-4" action={deleteHoldingAction}>
        <input type="hidden" name="id" value={holding.id} />
        <input type="hidden" name="returnTo" value="/holdings" />
        <ConfirmSubmit label="Remove holding" message="Remove this holding from the worksheet?" />
      </form>
    </div>
  );
}
