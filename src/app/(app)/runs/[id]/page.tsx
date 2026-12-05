import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Disclaimer } from "@/components/disclaimer";
import { PageHeader, QueryBanner, StatusBadge, Money } from "@/components/ui";
import { requireUser } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import { ASSET_LABEL, tradeNetCents } from "@/lib/rebalance";
import { formatDrift, formatMoney } from "@/lib/money";
import { formatDateTime } from "@/lib/format";
import { previewAdjustedHoldings } from "@/lib/portfolio";
import { runStatusAction } from "@/server/portfolio-actions";

export const metadata: Metadata = { title: "Proposal" };

export default async function RunDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string; success?: string }>;
}) {
  const actor = await requireUser();
  const { id } = await params;
  const query = await searchParams;
  const run = await prisma.rebalanceRun.findFirst({
    where: { id, portfolio: { userId: actor.id } },
    include: { proposals: true, portfolio: { include: { holdings: true } } },
  });
  if (!run) notFound();
  const net = tradeNetCents(run.proposals);
  let preview: { name: string; assetClass: string; valueCents: number }[] = [];
  let previewError = "";
  try {
    preview = previewAdjustedHoldings(run.portfolio.holdings, run.proposals).map((holding) => ({
      name: holding.name,
      assetClass: holding.assetClass,
      valueCents: holding.valueCents,
    }));
  } catch (error) {
    previewError = error instanceof Error ? error.message : "The preview could not be built.";
  }
  return (
    <div>
      <PageHeader
        eyebrow={run.portfolio.name}
        title="Class-level proposal"
        description={`Created ${formatDateTime(run.createdAt)} with a ${run.toleranceBps} basis point tolerance. Worksheet total at the time: ${formatMoney(run.totalCents)}.`}
        action={<StatusBadge status={run.status} />}
      />
      <QueryBanner error={query.error} success={query.success} />
      <Disclaimer />
      <p className="text-muted">{run.note}</p>
      <p className="mt-3 text-sm text-muted">
        Buy cents minus sell cents: {formatMoney(net)}. A non-zero figure means some classes were inside tolerance and were left off the list.
      </p>
      <div className="table-wrap mt-4">
        <table>
          <caption>These lines name an asset class. They do not name a security.</caption>
          <thead><tr><th>Class</th><th>Side</th><th className="num">Amount</th><th className="num">Drift</th><th>Reason</th></tr></thead>
          <tbody>
            {run.proposals.map((proposal) => (
              <tr key={proposal.id}>
                <td>{ASSET_LABEL[proposal.assetClass as keyof typeof ASSET_LABEL] || proposal.assetClass}</td>
                <td><span className={`badge badge-${proposal.side}`}>{proposal.side}</span></td>
                <td className="num"><Money cents={proposal.amountCents} /></td>
                <td className="num">{formatDrift(proposal.driftBps)}</td>
                <td>{proposal.reason}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <h2 className="mt-8 text-2xl">If the lines were typed onto the worksheet</h2>
      <p className="mt-2 text-sm text-muted">This preview is not saved. Accepting the proposal does not apply it.</p>
      {previewError ? <p className="alert alert-danger mt-3">{previewError}</p> : (
        <div className="table-wrap mt-3">
          <table>
            <thead><tr><th>Class</th><th>Name</th><th className="num">Preview value</th></tr></thead>
            <tbody>
              {preview.map((holding) => (
                <tr key={`${holding.assetClass}-${holding.name}`}>
                  <td>{ASSET_LABEL[holding.assetClass as keyof typeof ASSET_LABEL] || holding.assetClass}</td>
                  <td>{holding.name}</td>
                  <td className="num">{formatMoney(holding.valueCents)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {run.status === "proposed" ? (
        <div className="mt-6 flex flex-wrap gap-3">
          <form action={runStatusAction}>
            <input type="hidden" name="runId" value={run.id} />
            <input type="hidden" name="status" value="accepted" />
            <input type="hidden" name="returnTo" value={`/runs/${run.id}`} />
            <button className="btn" type="submit">Accept as a record</button>
          </form>
          <form action={runStatusAction}>
            <input type="hidden" name="runId" value={run.id} />
            <input type="hidden" name="status" value="dismissed" />
            <input type="hidden" name="returnTo" value={`/runs/${run.id}`} />
            <button className="btn-ghost" type="submit">Dismiss</button>
          </form>
        </div>
      ) : null}
    </div>
  );
}
