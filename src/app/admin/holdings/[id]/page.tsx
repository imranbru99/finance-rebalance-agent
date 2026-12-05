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

export default async function AdminHoldingPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string; success?: string }>;
}) {
  const actor = await requireUser();
  if (!actor.permissions.includes("portfolio.read")) notFound();
  const { id } = await params;
  const query = await searchParams;
  const holding = await prisma.holding.findUnique({ where: { id }, include: { portfolio: true } });
  if (!holding) notFound();
  return (
    <div>
      <PageHeader title={holding.name} description={`On ${holding.portfolio.name}. Values stay in cents.`} />
      <QueryBanner error={query.error} success={query.success} />
      <HoldingForm
        portfolioId={holding.portfolioId}
        returnTo={`/admin/holdings/${holding.id}`}
        holding={{ id: holding.id, name: holding.name, assetClass: holding.assetClass, dollars: dollarsToInput(holding.valueCents) }}
      />
      {actor.permissions.includes("portfolio.write") ? (
        <form className="mt-4" action={deleteHoldingAction}>
          <input type="hidden" name="id" value={holding.id} />
          <input type="hidden" name="returnTo" value={`/admin/portfolios/${holding.portfolioId}`} />
          <ConfirmSubmit label="Remove holding" message="Remove this holding from the worksheet?" />
        </form>
      ) : null}
    </div>
  );
}
