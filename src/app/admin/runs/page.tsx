import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader, StatusBadge, Money } from "@/components/ui";
import { requirePermission, requireUser } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import { formatDateTime } from "@/lib/format";

export const metadata: Metadata = { title: "Proposals" };

export default async function AdminRunsPage() {
  const actor = await requireUser();
  requirePermission(actor, "runs.read");
  const runs = await prisma.rebalanceRun.findMany({
    orderBy: { createdAt: "desc" },
    take: 100,
    include: { portfolio: { include: { user: { select: { email: true } } } }, _count: { select: { proposals: true } } },
  });
  return (
    <div>
      <PageHeader title="Proposals" description="Proposed, accepted, and dismissed worksheet records." />
      <div className="table-wrap">
        <table>
          <thead><tr><th>When</th><th>Worksheet</th><th>Status</th><th className="num">Lines</th><th className="num">Total</th></tr></thead>
          <tbody>
            {runs.map((run) => (
              <tr key={run.id}>
                <td><Link href={`/admin/runs/${run.id}`}>{formatDateTime(run.createdAt)}</Link></td>
                <td>{run.portfolio.name}<br /><span className="text-sm text-muted">{run.portfolio.user.email}</span></td>
                <td><StatusBadge status={run.status} /></td>
                <td className="num">{run._count.proposals}</td>
                <td className="num"><Money cents={run.totalCents} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
