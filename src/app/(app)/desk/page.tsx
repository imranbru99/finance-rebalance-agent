import type { Metadata } from "next";
import Link from "next/link";
import { Disclaimer } from "@/components/disclaimer";
import { DriftTable } from "@/components/drift-table";
import { BarList } from "@/components/charts";
import { PageHeader, QueryBanner, StatusBadge, Money } from "@/components/ui";
import { StatefulForm, SubmitButton } from "@/components/forms";
import { requireUser } from "@/lib/guards";
import { ensurePortfolio } from "@/lib/portfolio";
import { buildPositions, ASSET_LABEL } from "@/lib/rebalance";
import { flagEnabled, getToleranceBps } from "@/lib/settings";
import { prisma } from "@/lib/prisma";
import { renamePortfolioAction, proposeRebalanceAction } from "@/server/portfolio-actions";

export const metadata: Metadata = { title: "Portfolio desk" };

export default async function DeskPage({ searchParams }: { searchParams: Promise<{ error?: string; success?: string }> }) {
  const actor = await requireUser();
  const query = await searchParams;
  const portfolio = await ensurePortfolio(actor.id);
  const tolerance = await getToleranceBps();
  const enabled = await flagEnabled("rebalanceEnabled", true);
  const snapshot = buildPositions(portfolio.holdings, portfolio.targets);
  const outside = snapshot.positions.filter((position) => Math.abs(position.driftBps) > tolerance).length;
  const openRun = await prisma.rebalanceRun.findFirst({
    where: { portfolioId: portfolio.id, status: "proposed" },
    orderBy: { createdAt: "desc" },
  });
  return (
    <div>
      <PageHeader
        eyebrow="Portfolio desk"
        title={portfolio.name}
        description="Drift uses the cents stored on this worksheet. A proposal names a class, a side, and an amount. It does not name a security."
      />
      <QueryBanner error={query.error} success={query.success} />
      <Disclaimer />
      <div className="mt-4 grid gap-4 sm:grid-cols-3">
        <div className="card"><p className="text-sm text-muted">Total</p><p className="metric"><Money cents={snapshot.totalCents} /></p></div>
        <div className="card"><p className="text-sm text-muted">Outside {tolerance} bps</p><p className="metric">{outside}</p></div>
        <div className="card">
          <p className="text-sm text-muted">Open proposal</p>
          <p className="mt-2">{openRun ? <Link href={`/runs/${openRun.id}`}>Review proposal</Link> : "None"}</p>
        </div>
      </div>
      <div className="mt-6"><DriftTable positions={snapshot.positions} tolerance={tolerance} /></div>
      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <div className="card">
          <h2 className="text-2xl">Value by class</h2>
          <div className="mt-4">
            <BarList
              caption="Holding value by asset class"
              money
              items={snapshot.positions.map((position) => ({ label: ASSET_LABEL[position.assetClass], value: position.valueCents }))}
            />
          </div>
        </div>
        <div className="card">
          <h2 className="text-2xl">Propose a rebalance</h2>
          <p className="mt-2 text-sm text-muted">
            This queues a REBALANCE job and runs the pending queue. {enabled ? "Rebalance is on." : "Rebalance is turned off in settings, so the job will not create a proposal."}
          </p>
          {openRun ? (
            <p className="mt-3">Accept or dismiss the <Link href={`/runs/${openRun.id}`}>open proposal</Link> before asking for another.</p>
          ) : (
            <form className="mt-4" action={proposeRebalanceAction}>
              <input type="hidden" name="portfolioId" value={portfolio.id} />
              <input type="hidden" name="returnTo" value="/desk" />
              <button className="btn" type="submit">Queue REBALANCE</button>
            </form>
          )}
          {openRun ? <p className="mt-3"><StatusBadge status={openRun.status} /></p> : null}
        </div>
      </div>
      <StatefulForm action={renamePortfolioAction} className="card mt-6 grid gap-3">
        <h2 className="text-2xl">Worksheet name</h2>
        <label className="label">
          Name
          <input className="input" name="name" defaultValue={portfolio.name} required />
        </label>
        <label className="label">
          Note
          <textarea className="textarea" name="note" defaultValue={portfolio.note} />
        </label>
        <SubmitButton>Save name</SubmitButton>
      </StatefulForm>
    </div>
  );
}
