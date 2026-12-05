import type { Metadata } from "next";
import { Disclaimer } from "@/components/disclaimer";
import { PageHeader, QueryBanner } from "@/components/ui";
import { TargetForm } from "@/components/target-form";
import { requireUser } from "@/lib/guards";
import { ensurePortfolio } from "@/lib/portfolio";

export const metadata: Metadata = { title: "Targets" };

export default async function TargetsPage({ searchParams }: { searchParams: Promise<{ error?: string; success?: string }> }) {
  const actor = await requireUser();
  const query = await searchParams;
  const portfolio = await ensurePortfolio(actor.id);
  return (
    <div>
      <PageHeader
        eyebrow={portfolio.name}
        title="Target mix"
        description="Each class is a percent that the server stores as basis points. The four numbers must sum to 10000."
      />
      <QueryBanner error={query.error} success={query.success} />
      <Disclaimer compact />
      <div className="mt-4">
        <TargetForm portfolioId={portfolio.id} returnTo="/targets" defaults={portfolio.targets} />
      </div>
    </div>
  );
}
