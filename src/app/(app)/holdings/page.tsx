import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader, QueryBanner, Money } from "@/components/ui";
import { requireUser } from "@/lib/guards";
import { ensurePortfolio } from "@/lib/portfolio";
import { ASSET_LABEL } from "@/lib/rebalance";

export const metadata: Metadata = { title: "Holdings" };

export default async function HoldingsPage({ searchParams }: { searchParams: Promise<{ error?: string; success?: string }> }) {
  const actor = await requireUser();
  const query = await searchParams;
  const portfolio = await ensurePortfolio(actor.id);
  return (
    <div>
      <PageHeader
        title="Holdings"
        description="Values are stored in cents. Use a sleeve name, not a ticker."
        action={<Link className="btn" href="/holdings/new">Add holding</Link>}
      />
      <QueryBanner error={query.error} success={query.success} />
      {portfolio.holdings.length === 0 ? (
        <p className="text-muted">No holdings yet. A worksheet with a zero total cannot propose a trade.</p>
      ) : (
        <div className="table-wrap">
          <table>
            <thead><tr><th>Class</th><th>Name</th><th className="num">Value</th><th></th></tr></thead>
            <tbody>
              {portfolio.holdings.map((holding) => (
                <tr key={holding.id}>
                  <td>{ASSET_LABEL[holding.assetClass as keyof typeof ASSET_LABEL] || holding.assetClass}</td>
                  <td>{holding.name}</td>
                  <td className="num"><Money cents={holding.valueCents} /></td>
                  <td><Link href={`/holdings/${holding.id}`}>Edit</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
