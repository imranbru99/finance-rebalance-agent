import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/ui";
import { requirePermission, requireUser } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import { ASSET_LABEL } from "@/lib/rebalance";
import { formatMoney } from "@/lib/money";

export const metadata: Metadata = { title: "All holdings" };

export default async function AdminHoldingsPage() {
  const actor = await requireUser();
  requirePermission(actor, "portfolio.read");
  const rows = await prisma.holding.findMany({
    include: { portfolio: { include: { user: { select: { email: true } } } } },
    orderBy: { updatedAt: "desc" },
    take: 200,
  });
  return (
    <div>
      <PageHeader title="Holdings" description="Every sleeve on every worksheet, stored in cents." />
      <div className="table-wrap">
        <table>
          <thead><tr><th>Owner</th><th>Worksheet</th><th>Class</th><th>Name</th><th className="num">Value</th></tr></thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id}>
                <td>{row.portfolio.user.email}</td>
                <td><Link href={`/admin/portfolios/${row.portfolioId}`}>{row.portfolio.name}</Link></td>
                <td>{ASSET_LABEL[row.assetClass as keyof typeof ASSET_LABEL] || row.assetClass}</td>
                <td><Link href={`/admin/holdings/${row.id}`}>{row.name}</Link></td>
                <td className="num">{formatMoney(row.valueCents)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
