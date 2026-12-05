import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader, StatusBadge, Money } from "@/components/ui";
import { requireUser } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import { formatDateTime } from "@/lib/format";

export const metadata: Metadata = { title: "Proposals" };

export default async function RunsPage() {
  const actor = await requireUser();
  const runs = await prisma.rebalanceRun.findMany({
    where: { portfolio: { userId: actor.id } },
    orderBy: { createdAt: "desc" },
    include: { portfolio: true, _count: { select: { proposals: true } } },
  });
  return (
    <div>
      <PageHeader title="Proposals" description="Each run is a record. Accepted and dismissed runs leave holding values unchanged." />
      {runs.length === 0 ? (
        <p className="text-muted">No proposals yet. Queue a rebalance from the desk when the mix sits outside tolerance.</p>
      ) : (
        <div className="table-wrap">
          <table>
            <thead><tr><th>When</th><th>Worksheet</th><th>Status</th><th className="num">Lines</th><th className="num">Total</th></tr></thead>
            <tbody>
              {runs.map((run) => (
                <tr key={run.id}>
                  <td><Link href={`/runs/${run.id}`}>{formatDateTime(run.createdAt)}</Link></td>
                  <td>{run.portfolio.name}</td>
                  <td><StatusBadge status={run.status} /></td>
                  <td className="num">{run._count.proposals}</td>
                  <td className="num"><Money cents={run.totalCents} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
