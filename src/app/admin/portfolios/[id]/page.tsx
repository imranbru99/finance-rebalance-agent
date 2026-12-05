import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Disclaimer } from "@/components/disclaimer";
import { DriftTable } from "@/components/drift-table";
import { PageHeader, QueryBanner, StatusBadge } from "@/components/ui";
import { TargetForm } from "@/components/target-form";
import { HoldingForm } from "@/components/holding-form";
import { requireUser } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import { AppError } from "@/lib/errors";
import { getPortfolioForActor } from "@/lib/portfolio";
import { buildPositions, ASSET_LABEL } from "@/lib/rebalance";
import { getToleranceBps } from "@/lib/settings";
import { formatMoney } from "@/lib/money";
import { proposeRebalanceAction } from "@/server/portfolio-actions";
import { queueRebalanceAction } from "@/server/admin-actions";

export const metadata: Metadata = { title: "Worksheet" };

export default async function AdminPortfolioPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string; success?: string }>;
}) {
  const actor = await requireUser();
  const { id } = await params;
  const query = await searchParams;
  let portfolio;
  try {
    portfolio = await getPortfolioForActor(actor, id);
  } catch (error) {
    if (error instanceof AppError && error.code === "NOT_FOUND") notFound();
    throw error;
  }
  const tolerance = await getToleranceBps();
  const snapshot = buildPositions(portfolio.holdings, portfolio.targets);
  const runs = await prisma.rebalanceRun.findMany({
    where: { portfolioId: portfolio.id },
    orderBy: { createdAt: "desc" },
    take: 8,
  });
  const open = runs.find((run) => run.status === "proposed");
  return (
    <div>
      <PageHeader
        eyebrow={portfolio.user.email}
        title={portfolio.name}
        description={portfolio.note || "No note on this worksheet."}
      />
      <QueryBanner error={query.error} success={query.success} />
      <Disclaimer compact />
      <p className="mb-4 text-sm text-muted">Total {formatMoney(snapshot.totalCents)}. Owner: {portfolio.user.name}.</p>
      <DriftTable positions={snapshot.positions} tolerance={tolerance} />
      <div className="mt-6 flex flex-wrap gap-3">
        {actor.permissions.includes("runs.write") && !open ? (
          <form action={proposeRebalanceAction}>
            <input type="hidden" name="portfolioId" value={portfolio.id} />
            <input type="hidden" name="returnTo" value={`/admin/portfolios/${portfolio.id}`} />
            <button className="btn" type="submit">Run REBALANCE now</button>
          </form>
        ) : null}
        {actor.permissions.includes("jobs.run") ? (
          <form action={queueRebalanceAction}>
            <input type="hidden" name="portfolioId" value={portfolio.id} />
            <button className="btn-ghost" type="submit">Queue only</button>
          </form>
        ) : null}
        {open ? <Link className="btn-ghost" href={`/admin/runs/${open.id}`}>Open proposal</Link> : null}
      </div>
      <h2 className="mt-8 text-2xl">Targets</h2>
      <div className="mt-3">
        <TargetForm portfolioId={portfolio.id} returnTo={`/admin/portfolios/${portfolio.id}`} defaults={portfolio.targets} />
      </div>
      <h2 className="mt-8 text-2xl">Holdings</h2>
      <div className="table-wrap mt-3">
        <table>
          <thead><tr><th>Class</th><th>Name</th><th className="num">Value</th><th></th></tr></thead>
          <tbody>
            {portfolio.holdings.map((holding) => (
              <tr key={holding.id}>
                <td>{ASSET_LABEL[holding.assetClass as keyof typeof ASSET_LABEL] || holding.assetClass}</td>
                <td>{holding.name}</td>
                <td className="num">{formatMoney(holding.valueCents)}</td>
                <td><Link href={`/admin/holdings/${holding.id}`}>Edit</Link></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <h2 className="mt-8 text-2xl">Add a holding</h2>
      <div className="mt-3">
        <HoldingForm portfolioId={portfolio.id} returnTo={`/admin/portfolios/${portfolio.id}`} />
      </div>
      <h2 className="mt-8 text-2xl">Recent proposals</h2>
      <ul className="mt-3 space-y-2">
        {runs.map((run) => (
          <li key={run.id}>
            <Link href={`/admin/runs/${run.id}`}>{run.status}</Link> <StatusBadge status={run.status} />
          </li>
        ))}
      </ul>
    </div>
  );
}
