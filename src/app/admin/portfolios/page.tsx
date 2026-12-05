import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/ui";
import { requirePermission, requireUser } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import { formatMoney } from "@/lib/money";

export const metadata: Metadata = { title: "Worksheets" };

export default async function AdminPortfoliosPage() {
  const actor = await requireUser();
  requirePermission(actor, "portfolio.read");
  const rows = await prisma.portfolio.findMany({
    include: {
      user: { select: { name: true, email: true } },
      holdings: { select: { valueCents: true } },
      _count: { select: { runs: true } },
    },
    orderBy: { updatedAt: "desc" },
  });
  return (
    <div>
      <PageHeader title="Worksheets" description="Every household and planning worksheet stored on this desk." />
      <div className="table-wrap">
        <table>
          <thead><tr><th>Worksheet</th><th>Owner</th><th className="num">Value</th><th className="num">Runs</th></tr></thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id}>
                <td><Link href={`/admin/portfolios/${row.id}`}>{row.name}</Link></td>
                <td>{row.user.name}<br /><span className="text-sm text-muted">{row.user.email}</span></td>
                <td className="num">{formatMoney(row.holdings.reduce((sum, holding) => sum + holding.valueCents, 0))}</td>
                <td className="num">{row._count.runs}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
