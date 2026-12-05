import type { Metadata } from "next";
import { Disclaimer } from "@/components/disclaimer";
import { DriftTable } from "@/components/drift-table";
import { BarList } from "@/components/charts";
import { ASSET_LABEL, HOUSEHOLD_EXAMPLE, proposeTrades, tradeNetCents } from "@/lib/rebalance";
import { formatDrift, formatMoney } from "@/lib/money";

export const metadata: Metadata = {
  title: "Public worksheet",
  description: "A worked allocation worksheet with drift in basis points and class-level trade lines.",
};

export default function WorksheetPage() {
  const sample = proposeTrades(HOUSEHOLD_EXAMPLE.holdings, HOUSEHOLD_EXAMPLE.targets, 100);
  const net = tradeNetCents(sample.trades);
  return (
    <div className="mx-auto max-w-6xl px-4 py-12">
      <p className="text-sm font-semibold uppercase tracking-wide text-gold">Portfolio desk</p>
      <h1 className="mt-2 text-4xl">A public worksheet, already off target</h1>
      <p className="mt-3 max-w-3xl text-muted">
        This page runs the same server math as a signed-in desk. The numbers are an example household, not your accounts, and not a live market quote.
      </p>
      <div className="mt-6"><Disclaimer /></div>
      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        <div className="card"><p className="text-sm text-muted">Worksheet total</p><p className="metric">{formatMoney(sample.totalCents)}</p></div>
        <div className="card"><p className="text-sm text-muted">Tolerance</p><p className="metric">100 bps</p></div>
        <div className="card"><p className="text-sm text-muted">Lines outside the band</p><p className="metric">{sample.trades.length}</p></div>
      </div>
      <h2 className="mt-8 text-3xl">Holdings you would type</h2>
      <div className="table-wrap mt-3">
        <table>
          <caption>Example holding values in cents, grouped later by asset class.</caption>
          <thead><tr><th>Class</th><th>Name</th><th className="num">Value</th></tr></thead>
          <tbody>
            {HOUSEHOLD_EXAMPLE.holdings.map((holding) => (
              <tr key={holding.name}>
                <td>{ASSET_LABEL[holding.assetClass as keyof typeof ASSET_LABEL]}</td>
                <td>{holding.name}</td>
                <td className="num">{formatMoney(holding.valueCents)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <h2 className="mt-8 text-3xl">Drift</h2>
      <div className="mt-3"><DriftTable positions={sample.positions} tolerance={100} /></div>
      <div className="mt-6 grid gap-4 md:grid-cols-2">
        <div className="card">
          <h3 className="text-2xl">Value by class</h3>
          <div className="mt-4">
            <BarList
              caption="Example value by asset class"
              money
              items={sample.positions.map((position) => ({ label: ASSET_LABEL[position.assetClass], value: position.valueCents }))}
            />
          </div>
        </div>
        <div className="card">
          <h3 className="text-2xl">Absolute drift</h3>
          <div className="mt-4">
            <BarList
              caption="Absolute drift in basis points"
              items={sample.positions.map((position) => ({ label: ASSET_LABEL[position.assetClass], value: Math.abs(position.driftBps) }))}
            />
          </div>
        </div>
      </div>
      <h2 className="mt-8 text-3xl">Proposed lines</h2>
      <p className="mt-2 text-muted">
        Buy cents minus sell cents on this example: {formatMoney(net)}. When every class is outside tolerance, the list is cash-neutral.
      </p>
      <div className="table-wrap mt-3">
        <table>
          <caption>Class-level lines only. No security is named.</caption>
          <thead><tr><th>Class</th><th>Side</th><th className="num">Amount</th><th className="num">Drift</th><th>Reason</th></tr></thead>
          <tbody>
            {sample.trades.map((trade) => (
              <tr key={trade.assetClass}>
                <td>{ASSET_LABEL[trade.assetClass]}</td>
                <td><span className={`badge badge-${trade.side}`}>{trade.side}</span></td>
                <td className="num">{formatMoney(trade.amountCents)}</td>
                <td className="num">{formatDrift(trade.driftBps)}</td>
                <td>{trade.reason}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
