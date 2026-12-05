import { MAX_CENTS } from "./money";

export const ASSET_CLASSES = ["CASH", "BONDS", "EQUITIES", "OTHER"] as const;
export type AssetClass = (typeof ASSET_CLASSES)[number];
export const BPS_TOTAL = 10_000;
export const SLEEVE_HOLDING_NAME = "Worksheet sleeve";

export const ASSET_LABEL: Record<AssetClass, string> = {
  CASH: "Cash",
  BONDS: "Bonds",
  EQUITIES: "Equities",
  OTHER: "Other",
};

export function isAssetClass(value: string): value is AssetClass {
  return (ASSET_CLASSES as readonly string[]).includes(value);
}

export function allocateByWeights(weights: number[], total: number): number[] {
  if (weights.length === 0) return [];
  if (!Number.isInteger(total) || total < 0) {
    throw new Error("Allocation total must be a non-negative integer.");
  }
  for (const weight of weights) {
    if (!Number.isInteger(weight) || weight < 0) {
      throw new Error("Weights must be non-negative integers.");
    }
  }
  const sum = weights.reduce((acc, weight) => acc + weight, 0);
  if (!Number.isSafeInteger(sum)) throw new Error("Weights are too large.");
  if (sum === 0 || total === 0) return weights.map(() => 0);
  const base = weights.map((weight) => Math.floor((weight * total) / sum));
  let leftover = total - base.reduce((acc, value) => acc + value, 0);
  const ranked = weights
    .map((weight, index) => ({ index, remainder: (weight * total) % sum }))
    .sort((a, b) => b.remainder - a.remainder || a.index - b.index);
  const result = [...base];
  for (let index = 0; index < ranked.length && leftover > 0; index += 1) {
    result[ranked[index].index] += 1;
    leftover -= 1;
  }
  if (leftover !== 0) throw new Error("Allocation did not consume the total.");
  return result;
}

export type ClassPosition = {
  assetClass: AssetClass;
  valueCents: number;
  currentBps: number;
  targetBps: number;
  driftBps: number;
  targetCents: number;
  gapCents: number;
};

export type TradeDraft = {
  assetClass: AssetClass;
  side: "buy" | "sell";
  amountCents: number;
  reason: string;
  currentBps: number;
  targetBps: number;
  driftBps: number;
};

export type HoldingDraft = {
  id?: string;
  assetClass: string;
  name: string;
  valueCents: number;
};

export function classTotals(holdings: { assetClass: string; valueCents: number }[]) {
  const totals: Record<AssetClass, number> = { CASH: 0, BONDS: 0, EQUITIES: 0, OTHER: 0 };
  for (const holding of holdings) {
    if (!isAssetClass(holding.assetClass)) throw new Error("Unknown asset class.");
    if (!Number.isInteger(holding.valueCents) || holding.valueCents < 0) {
      throw new Error("Holding values must be non-negative integer cents.");
    }
    totals[holding.assetClass] += holding.valueCents;
    if (totals[holding.assetClass] > MAX_CENTS) throw new Error("A class total is too large.");
  }
  return totals;
}

export function targetMap(slices: { assetClass: string; targetBps: number }[]) {
  const map = new Map<AssetClass, number>();
  for (const slice of slices) {
    if (!isAssetClass(slice.assetClass)) throw new Error("Unknown asset class.");
    if (!Number.isInteger(slice.targetBps) || slice.targetBps < 0 || slice.targetBps > BPS_TOTAL) {
      throw new Error("Each target must be an integer from 0 to 10000 basis points.");
    }
    if (map.has(slice.assetClass)) throw new Error("Each asset class can have one target.");
    map.set(slice.assetClass, slice.targetBps);
  }
  for (const assetClass of ASSET_CLASSES) {
    if (!map.has(assetClass)) throw new Error(`Add a target for ${ASSET_LABEL[assetClass]}.`);
  }
  const sum = ASSET_CLASSES.reduce((acc, assetClass) => acc + (map.get(assetClass) ?? 0), 0);
  if (sum !== BPS_TOTAL) {
    throw new Error(`Targets must sum to 10000 basis points. They currently sum to ${sum}.`);
  }
  return map;
}

export function buildPositions(
  holdings: { assetClass: string; valueCents: number }[],
  slices: { assetClass: string; targetBps: number }[],
) {
  const targets = targetMap(slices);
  const totals = classTotals(holdings);
  const values = ASSET_CLASSES.map((assetClass) => totals[assetClass]);
  const totalCents = values.reduce((acc, value) => acc + value, 0);
  if (totalCents > MAX_CENTS) throw new Error("The worksheet total is too large.");
  const currentBps = totalCents === 0 ? ASSET_CLASSES.map(() => 0) : allocateByWeights(values, BPS_TOTAL);
  const targetBpsList = ASSET_CLASSES.map((assetClass) => targets.get(assetClass) ?? 0);
  const targetCents = totalCents === 0 ? ASSET_CLASSES.map(() => 0) : allocateByWeights(targetBpsList, totalCents);
  const positions: ClassPosition[] = ASSET_CLASSES.map((assetClass, index) => ({
    assetClass,
    valueCents: values[index],
    currentBps: currentBps[index],
    targetBps: targetBpsList[index],
    driftBps: currentBps[index] - targetBpsList[index],
    targetCents: targetCents[index],
    gapCents: targetCents[index] - values[index],
  }));
  return { totalCents, positions };
}

function tradeReason(position: ClassPosition, side: "buy" | "sell", amountCents: number) {
  const direction = position.driftBps > 0 ? "above" : "below";
  const label = ASSET_LABEL[position.assetClass];
  return (
    `${label} is ${Math.abs(position.driftBps)} basis points ${direction} the worksheet target ` +
    `(current ${position.currentBps} bps, target ${position.targetBps} bps). ` +
    `A ${side} of ${amountCents} cents would close that gap on this worksheet. ` +
    `The line names an asset class only. It is not an instruction to trade a specific security.`
  );
}

export function proposeTrades(
  holdings: { assetClass: string; valueCents: number }[],
  slices: { assetClass: string; targetBps: number }[],
  toleranceBps: number,
) {
  if (!Number.isInteger(toleranceBps) || toleranceBps < 0 || toleranceBps > BPS_TOTAL) {
    throw new Error("Tolerance must be an integer from 0 to 10000 basis points.");
  }
  const snapshot = buildPositions(holdings, slices);
  const trades: TradeDraft[] = [];
  if (snapshot.totalCents === 0) {
    return { ...snapshot, trades, empty: true as const };
  }
  for (const position of snapshot.positions) {
    if (Math.abs(position.driftBps) <= toleranceBps) continue;
    if (position.gapCents === 0) continue;
    const side: "buy" | "sell" = position.gapCents > 0 ? "buy" : "sell";
    const amountCents = Math.abs(position.gapCents);
    trades.push({
      assetClass: position.assetClass,
      side,
      amountCents,
      reason: tradeReason(position, side, amountCents),
      currentBps: position.currentBps,
      targetBps: position.targetBps,
      driftBps: position.driftBps,
    });
  }
  return { ...snapshot, trades, empty: false as const };
}

export function applyTradesToHoldings(holdings: HoldingDraft[], trades: TradeDraft[]): HoldingDraft[] {
  const next = holdings.map((holding) => ({ ...holding }));
  for (const trade of trades) {
    if (!isAssetClass(trade.assetClass)) throw new Error("Unknown asset class.");
    if (!Number.isInteger(trade.amountCents) || trade.amountCents < 0) {
      throw new Error("Trade amounts must be non-negative integer cents.");
    }
    if (trade.side === "sell") {
      const indexes = next
        .map((holding, index) => ({ holding, index }))
        .filter((row) => row.holding.assetClass === trade.assetClass && row.holding.valueCents > 0);
      const weights = indexes.map((row) => row.holding.valueCents);
      const sum = weights.reduce((acc, value) => acc + value, 0);
      if (trade.amountCents > sum) {
        throw new Error(`${ASSET_LABEL[trade.assetClass]} does not have enough value to cover that sell.`);
      }
      const cuts = allocateByWeights(weights, trade.amountCents);
      indexes.forEach((row, offset) => {
        next[row.index] = {
          ...next[row.index],
          valueCents: next[row.index].valueCents - cuts[offset],
        };
      });
    } else if (trade.side === "buy") {
      const existing = next.find(
        (holding) => holding.assetClass === trade.assetClass && holding.name === SLEEVE_HOLDING_NAME,
      );
      if (existing) {
        existing.valueCents += trade.amountCents;
      } else {
        next.push({
          assetClass: trade.assetClass,
          name: SLEEVE_HOLDING_NAME,
          valueCents: trade.amountCents,
        });
      }
    } else {
      throw new Error("Trade side must be buy or sell.");
    }
  }
  for (const holding of next) {
    if (holding.valueCents < 0 || holding.valueCents > MAX_CENTS) {
      throw new Error("An adjusted holding is outside the allowed range.");
    }
  }
  return next;
}

export function tradeNetCents(trades: { side: string; amountCents: number }[]) {
  return trades.reduce((sum, trade) => sum + (trade.side === "buy" ? trade.amountCents : -trade.amountCents), 0);
}

export const HOUSEHOLD_EXAMPLE = {
  name: "Primary household",
  targets: [
    { assetClass: "CASH", targetBps: 1000 },
    { assetClass: "BONDS", targetBps: 3000 },
    { assetClass: "EQUITIES", targetBps: 5000 },
    { assetClass: "OTHER", targetBps: 1000 },
  ],
  holdings: [
    { assetClass: "CASH", name: "Bank cash", valueCents: 200_000 },
    { assetClass: "BONDS", name: "Treasury ladder", valueCents: 2_500_000 },
    { assetClass: "EQUITIES", name: "Domestic equity sleeve", valueCents: 4_000_000 },
    { assetClass: "EQUITIES", name: "International equity sleeve", valueCents: 2_800_000 },
    { assetClass: "OTHER", name: "Real asset notes", valueCents: 500_000 },
  ],
};

export const PLANNER_EXAMPLE = {
  name: "Sample client worksheet",
  targets: [
    { assetClass: "CASH", targetBps: 500 },
    { assetClass: "BONDS", targetBps: 4000 },
    { assetClass: "EQUITIES", targetBps: 4500 },
    { assetClass: "OTHER", targetBps: 1000 },
  ],
  holdings: [
    { assetClass: "CASH", name: "Reserve cash", valueCents: 1_500_000 },
    { assetClass: "BONDS", name: "Intermediate bond sleeve", valueCents: 1_500_000 },
    { assetClass: "EQUITIES", name: "Global equity sleeve", valueCents: 1_500_000 },
    { assetClass: "OTHER", name: "Diversifier sleeve", valueCents: 500_000 },
  ],
};

export const STARTER_TARGETS = [
  { assetClass: "CASH" as const, targetBps: 2000 },
  { assetClass: "BONDS" as const, targetBps: 3000 },
  { assetClass: "EQUITIES" as const, targetBps: 4000 },
  { assetClass: "OTHER" as const, targetBps: 1000 },
];
