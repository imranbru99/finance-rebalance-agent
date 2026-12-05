import { ASSET_LABEL, type ClassPosition } from "@/lib/rebalance";
import { formatBps, formatDrift, formatMoney } from "@/lib/money";

export function DriftTable({ positions, tolerance }: { positions: ClassPosition[]; tolerance: number }) {
  return (
    <div className="table-wrap">
      <table>
        <caption>Drift is current basis points minus target basis points. A class within {tolerance} bps is inside tolerance.</caption>
        <thead>
          <tr>
            <th>Class</th>
            <th className="num">Value</th>
            <th className="num">Current</th>
            <th className="num">Target</th>
            <th className="num">Drift</th>
            <th>Band</th>
          </tr>
        </thead>
        <tbody>
          {positions.map((position) => {
            const inside = Math.abs(position.driftBps) <= tolerance;
            return (
              <tr key={position.assetClass}>
                <td>{ASSET_LABEL[position.assetClass]}</td>
                <td className="num">{formatMoney(position.valueCents)}</td>
                <td className="num">{position.currentBps} bps ({formatBps(position.currentBps)})</td>
                <td className="num">{position.targetBps} bps ({formatBps(position.targetBps)})</td>
                <td className="num">{formatDrift(position.driftBps)}</td>
                <td>{inside ? "Inside tolerance" : position.driftBps > 0 ? "Above target" : "Below target"}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
