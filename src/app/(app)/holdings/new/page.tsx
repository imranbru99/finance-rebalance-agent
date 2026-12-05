import type { Metadata } from "next";
import { PageHeader } from "@/components/ui";
import { HoldingForm } from "@/components/holding-form";
import { requireUser } from "@/lib/guards";
import { ensurePortfolio } from "@/lib/portfolio";

export const metadata: Metadata = { title: "Add holding" };

export default async function NewHoldingPage() {
  const actor = await requireUser();
  const portfolio = await ensurePortfolio(actor.id);
  return (
    <div>
      <PageHeader title="Add a holding" description="Dollars are converted to integer cents before they are saved." />
      <HoldingForm portfolioId={portfolio.id} returnTo="/holdings" />
    </div>
  );
}
