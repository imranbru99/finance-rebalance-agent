import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Disclaimer } from "@/components/disclaimer";
import { PageHeader, QueryBanner, StatusBadge, Money } from "@/components/ui";
import { requirePermission, requireUser } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import { ASSET_LABEL, tradeNetCents } from "@/lib/rebalance";
import { formatDrift, formatMoney } from "@/lib/money";
import { formatDateTime } from "@/lib/format";
import { runStatusAction } from "@/server/portfolio-actions";

export const metadata: Metadata = { title: "Proposal" };

export default async function AdminRunPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string; success?: string }>;
}) {
  const actor = await requireUser();
  requirePermission(actor, "runs.read");
  const { id } = await params;
  const query = await searchParams;
  const run = await prisma.rebalanceRun.findUnique({
    where: { id },
    include: { proposals: true, portfolio: { include: { user: true } } },
  });
  if (!run) notFound();
  const net = tradeNetCents(run.proposals);
  return (
    <div>
      <PageHeader
        eyebrow={run.portfolio.user.email}
        title={run.portfolio.name}
        description={`Created ${formatDateTime(run.createdAt)}. Tolerance ${run.toleranceBps} basis points. Buy cents minus sell cents: ${formatMoney(net)}.`}
        action={<StatusBadge status={run.status} />}
      />
      <QueryBanner error={query.error} success={query.success} />
      <Disclaimer />
      <p className="text-muted">{run.note}</p>
      <div className="table-wrap mt-4">
        <table>
          <thead><tr><th>Class</th><th>Side</th><th className="num">Amount</th><th className="num">Drift</th><th>Reason</th></tr></thead>
          <tbody>
            {run.proposals.map((proposal) => (
              <tr key={proposal.id}>
                <td>{ASSET_LABEL[proposal.assetClass as keyof typeof ASSET_LABEL] || proposal.assetClass}</td>
                <td>{proposal.side}</td>
                <td className="num"><Money cents={proposal.amountCents} /></td>
                <td className="num">{formatDrift(proposal.driftBps)}</td>
                <td>{proposal.reason}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {run.status === "proposed" && actor.permissions.includes("runs.write") ? (
        <div className="mt-6 flex gap-3">
          <form action={runStatusAction}>
            <input type="hidden" name="runId" value={run.id} />
            <input type="hidden" name="status" value="accepted" />
            <input type="hidden" name="returnTo" value={`/admin/runs/${run.id}`} />
            <button className="btn" type="submit">Accept as a record</button>
          </form>
          <form action={runStatusAction}>
            <input type="hidden" name="runId" value={run.id} />
            <input type="hidden" name="status" value="dismissed" />
            <input type="hidden" name="returnTo" value={`/admin/runs/${run.id}`} />
            <button className="btn-ghost" type="submit">Dismiss</button>
          </form>
        </div>
      ) : null}
    </div>
  );
}
