import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/ui";
import { BarList } from "@/components/charts";
import { prisma } from "@/lib/prisma";
import { requirePermission, requireUser } from "@/lib/guards";
import { ASSET_CLASSES, ASSET_LABEL, classTotals } from "@/lib/rebalance";
import { formatMoney } from "@/lib/money";

export const metadata: Metadata = { title: "Admin" };

export default async function AdminHomePage() {
  const actor = await requireUser();
  requirePermission(actor, "admin.access");
  const [users, portfolios, proposed, accepted, dismissed, holdings, jobs] = await Promise.all([
    prisma.user.count(),
    prisma.portfolio.count(),
    prisma.rebalanceRun.count({ where: { status: "proposed" } }),
    prisma.rebalanceRun.count({ where: { status: "accepted" } }),
    prisma.rebalanceRun.count({ where: { status: "dismissed" } }),
    prisma.holding.findMany({ select: { assetClass: true, valueCents: true } }),
    prisma.job.count({ where: { status: "pending" } }),
  ]);
  const totals = classTotals(holdings);
  return (
    <div>
      <PageHeader
        title="Admin desk"
        description="Charts across every worksheet. Staff can review and edit worksheets. Only an admin can change roles or delete users."
        action={<Link className="btn" href="/admin/jobs">Jobs</Link>}
      />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="card"><p className="text-sm text-muted">People</p><p className="metric">{users}</p></div>
        <div className="card"><p className="text-sm text-muted">Worksheets</p><p className="metric">{portfolios}</p></div>
        <div className="card"><p className="text-sm text-muted">Open proposals</p><p className="metric">{proposed}</p></div>
        <div className="card"><p className="text-sm text-muted">Pending jobs</p><p className="metric">{jobs}</p></div>
      </div>
      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <div className="card">
          <h2 className="text-2xl">Value by class</h2>
          <p className="mt-1 text-sm text-muted">Sum of holding cents across worksheets. Total {formatMoney(ASSET_CLASSES.reduce((sum, key) => sum + totals[key], 0))}.</p>
          <div className="mt-4">
            <BarList
              caption="Aggregate holding value by asset class"
              money
              items={ASSET_CLASSES.map((assetClass) => ({ label: ASSET_LABEL[assetClass], value: totals[assetClass] }))}
            />
          </div>
        </div>
        <div className="card">
          <h2 className="text-2xl">Proposal status</h2>
          <div className="mt-4">
            <BarList
              caption="Rebalance runs by status"
              items={[
                { label: "Proposed", value: proposed },
                { label: "Accepted", value: accepted },
                { label: "Dismissed", value: dismissed },
              ]}
            />
          </div>
        </div>
      </div>
      <ul className="mt-6 flex flex-wrap gap-3 text-sm">
        <li><Link className="btn-ghost" href="/api/export/holdings">Holdings CSV</Link></li>
        <li><Link className="btn-ghost" href="/api/export/runs">Runs CSV</Link></li>
        <li><Link className="btn-ghost" href="/api/export/trades">Trades CSV</Link></li>
      </ul>
    </div>
  );
}
