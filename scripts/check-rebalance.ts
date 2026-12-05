import {
  HOUSEHOLD_EXAMPLE,
  allocateByWeights,
  applyTradesToHoldings,
  proposeTrades,
} from "../src/lib/rebalance";

function assert(condition: boolean, message: string) {
  if (!condition) throw new Error(message);
}

const result = proposeTrades(HOUSEHOLD_EXAMPLE.holdings, HOUSEHOLD_EXAMPLE.targets, 100);
assert(result.totalCents === 10_000_000, `expected 10000000 cents, got ${result.totalCents}`);
assert(result.trades.length === 4, `expected 4 trades, got ${result.trades.length}`);

const byClass = Object.fromEntries(result.trades.map((trade) => [trade.assetClass, trade]));
assert(byClass.CASH.side === "buy" && byClass.CASH.amountCents === 800_000, "cash buy 800000");
assert(byClass.BONDS.side === "buy" && byClass.BONDS.amountCents === 500_000, "bonds buy 500000");
assert(byClass.EQUITIES.side === "sell" && byClass.EQUITIES.amountCents === 1_800_000, "equities sell 1800000");
assert(byClass.OTHER.side === "buy" && byClass.OTHER.amountCents === 500_000, "other buy 500000");
assert(byClass.EQUITIES.driftBps === 1800, "equities drift");

const buy = result.trades.filter((trade) => trade.side === "buy").reduce((sum, trade) => sum + trade.amountCents, 0);
const sell = result.trades.filter((trade) => trade.side === "sell").reduce((sum, trade) => sum + trade.amountCents, 0);
assert(buy === sell, "full trade list should be cash-neutral");

const positions = Object.fromEntries(result.positions.map((position) => [position.assetClass, position]));
assert(positions.CASH.currentBps === 200, "cash bps");
assert(positions.BONDS.currentBps === 2500, "bond bps");
assert(positions.EQUITIES.currentBps === 6800, "equity bps");
assert(positions.OTHER.currentBps === 500, "other bps");
assert(result.positions.reduce((sum, position) => sum + position.currentBps, 0) === 10_000, "bps sum");

const inside = proposeTrades(HOUSEHOLD_EXAMPLE.holdings, HOUSEHOLD_EXAMPLE.targets, 600);
assert(inside.trades.length === 2, "tolerance of 600 skips the 500 bps classes");
assert(inside.trades.every((trade) => Math.abs(trade.driftBps) > 600), "skipped inside tolerance");

const applied = applyTradesToHoldings(HOUSEHOLD_EXAMPLE.holdings, result.trades);
const equityCuts = HOUSEHOLD_EXAMPLE.holdings
  .filter((holding) => holding.assetClass === "EQUITIES")
  .map((holding) => {
    const next = applied.find((row) => row.name === holding.name);
    return holding.valueCents - (next?.valueCents ?? 0);
  });
assert(equityCuts.reduce((sum, value) => sum + value, 0) === 1_800_000, "equity sell splits across sleeves");
assert(equityCuts.every((value) => value >= 0), "no sleeve goes negative");

const after = proposeTrades(applied, HOUSEHOLD_EXAMPLE.targets, 0);
assert(after.trades.length === 0, "applied preview lands on target");
assert(after.totalCents === result.totalCents, "preview conserves total when every class trades");

const bps = allocateByWeights([1, 1, 1], 10_000);
assert(bps.reduce((sum, value) => sum + value, 0) === 10_000, "largest remainder sums to 10000");

let rejected = false;
try {
  proposeTrades(
    HOUSEHOLD_EXAMPLE.holdings,
    HOUSEHOLD_EXAMPLE.targets.map((slice) =>
      slice.assetClass === "CASH" ? { ...slice, targetBps: 1001 } : slice,
    ),
    100,
  );
} catch {
  rejected = true;
}
assert(rejected, "targets that do not sum to 10000 are rejected");

const empty = proposeTrades([], HOUSEHOLD_EXAMPLE.targets, 100);
assert(empty.empty && empty.trades.length === 0, "empty worksheet proposes nothing");

console.log("rebalance checks passed");
