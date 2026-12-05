import { prisma } from "./prisma";
import { AppError } from "./errors";
import { assertPerm, type CurrentUser } from "./permissions";
import { notifyUser, writeAudit } from "./audit";
import { flagEnabled, getToleranceBps } from "./settings";
import {
  ASSET_CLASSES,
  ASSET_LABEL,
  STARTER_TARGETS,
  applyTradesToHoldings,
  isAssetClass,
  proposeTrades,
  type TradeDraft,
} from "./rebalance";
import { MAX_CENTS } from "./money";

const portfolioInclude = {
  user: { select: { id: true, name: true, email: true, householdName: true } },
  targets: true,
  holdings: { orderBy: [{ assetClass: "asc" as const }, { name: "asc" as const }] },
};

export async function ensurePortfolio(userId: string) {
  const existing = await prisma.portfolio.findFirst({
    where: { userId },
    include: portfolioInclude,
    orderBy: { createdAt: "asc" },
  });
  if (existing) return existing;
  return prisma.portfolio.create({
    data: {
      userId,
      name: "Household worksheet",
      note: "Starter mix. The four targets must keep summing to 10000 basis points.",
      targets: { create: STARTER_TARGETS.map((slice) => ({ ...slice })) },
    },
    include: portfolioInclude,
  });
}

export async function getOwnedPortfolio(userId: string) {
  const portfolio = await ensurePortfolio(userId);
  return portfolio;
}

function canRead(actor: CurrentUser, ownerId: string) {
  if (actor.id === ownerId) return actor.permissions.includes("portfolio.read") || actor.permissions.includes("desk.view");
  return actor.permissions.includes("admin.access") && actor.permissions.includes("portfolio.read");
}

function canWrite(actor: CurrentUser, ownerId: string) {
  if (!actor.permissions.includes("portfolio.write")) return false;
  if (actor.id === ownerId) return true;
  return actor.permissions.includes("admin.access");
}

function canDecideRuns(actor: CurrentUser, ownerId: string) {
  if (!actor.permissions.includes("runs.write")) return false;
  if (actor.id === ownerId) return true;
  return actor.permissions.includes("admin.access");
}

export async function getPortfolioForActor(actor: CurrentUser, portfolioId: string) {
  assertPerm(actor, "portfolio.read");
  const portfolio = await prisma.portfolio.findUnique({ where: { id: portfolioId }, include: portfolioInclude });
  if (!portfolio) throw new AppError("Worksheet not found.", "NOT_FOUND");
  if (!canRead(actor, portfolio.userId)) throw new AppError("You cannot view this worksheet.", "FORBIDDEN");
  return portfolio;
}

export async function renamePortfolio(actor: CurrentUser, portfolioId: string, name: string, note: string) {
  const portfolio = await getPortfolioForActor(actor, portfolioId);
  if (!canWrite(actor, portfolio.userId)) throw new AppError("You cannot edit this worksheet.", "FORBIDDEN");
  const cleanName = name.trim();
  const cleanNote = note.trim();
  if (cleanName.length < 2 || cleanName.length > 80) throw new AppError("Name the worksheet in 2 to 80 characters.");
  if (cleanNote.length > 400) throw new AppError("The note must be 400 characters or fewer.");
  await prisma.portfolio.update({ where: { id: portfolioId }, data: { name: cleanName, note: cleanNote } });
  await writeAudit(actor.id, "portfolio.rename", "Portfolio", portfolioId, `Renamed worksheet to ${cleanName}.`);
}

export async function saveTargets(
  actor: CurrentUser,
  portfolioId: string,
  slices: { assetClass: string; targetBps: number }[],
) {
  const portfolio = await getPortfolioForActor(actor, portfolioId);
  if (!canWrite(actor, portfolio.userId)) throw new AppError("You cannot edit this worksheet.", "FORBIDDEN");
  const draft = proposeTrades(portfolio.holdings, slices, 10_000);
  await prisma.$transaction(async (tx) => {
    for (const position of draft.positions) {
      await tx.targetSlice.upsert({
        where: { portfolioId_assetClass: { portfolioId, assetClass: position.assetClass } },
        update: { targetBps: position.targetBps },
        create: { portfolioId, assetClass: position.assetClass, targetBps: position.targetBps },
      });
    }
  });
  await writeAudit(actor.id, "targets.update", "Portfolio", portfolioId, "Updated target basis points.");
}

export async function saveHolding(
  actor: CurrentUser,
  input: { id?: string; portfolioId: string; assetClass: string; name: string; valueCents: number },
) {
  const portfolio = await getPortfolioForActor(actor, input.portfolioId);
  if (!canWrite(actor, portfolio.userId)) throw new AppError("You cannot edit this worksheet.", "FORBIDDEN");
  if (!isAssetClass(input.assetClass)) throw new AppError("Choose cash, bonds, equities, or other.");
  const name = input.name.trim();
  if (name.length < 2 || name.length > 80) throw new AppError("Name the holding in 2 to 80 characters.");
  if (!Number.isInteger(input.valueCents) || input.valueCents < 0 || input.valueCents > MAX_CENTS) {
    throw new AppError("Enter a value from $0.00 to $20,000,000.00.");
  }
  const others = portfolio.holdings.filter((holding) => holding.id !== input.id);
  const nextTotal = others.reduce((sum, holding) => sum + holding.valueCents, 0) + input.valueCents;
  if (nextTotal > MAX_CENTS) throw new AppError("The worksheet total would be too large.");
  if (input.id) {
    const existing = portfolio.holdings.find((holding) => holding.id === input.id);
    if (!existing) throw new AppError("Holding not found.", "NOT_FOUND");
    const holding = await prisma.holding.update({
      where: { id: input.id },
      data: { assetClass: input.assetClass, name, valueCents: input.valueCents },
    });
    await writeAudit(actor.id, "holding.update", "Holding", holding.id, `Updated ${name}.`);
    return holding;
  }
  const holding = await prisma.holding.create({
    data: {
      portfolioId: portfolio.id,
      assetClass: input.assetClass,
      name,
      valueCents: input.valueCents,
    },
  });
  await writeAudit(actor.id, "holding.create", "Holding", holding.id, `Added ${name}.`);
  return holding;
}

export async function deleteHolding(actor: CurrentUser, holdingId: string) {
  const holding = await prisma.holding.findUnique({ where: { id: holdingId }, include: { portfolio: true } });
  if (!holding) throw new AppError("Holding not found.", "NOT_FOUND");
  await getPortfolioForActor(actor, holding.portfolioId);
  if (!canWrite(actor, holding.portfolio.userId)) throw new AppError("You cannot edit this worksheet.", "FORBIDDEN");
  await prisma.holding.delete({ where: { id: holdingId } });
  await writeAudit(actor.id, "holding.delete", "Holding", holdingId, `Removed ${holding.name}.`);
}

export async function rebalancePortfolio(portfolioId: string, actorId: string | null) {
  const enabled = await flagEnabled("rebalanceEnabled", true);
  if (!enabled) {
    return "Rebalance is turned off (rebalanceEnabled is false). No proposal was created.";
  }
  const portfolio = await prisma.portfolio.findUnique({
    where: { id: portfolioId },
    include: {
      ...portfolioInclude,
      runs: { where: { status: "proposed" }, take: 1 },
    },
  });
  if (!portfolio) return "Worksheet no longer exists.";
  if (portfolio.runs.length > 0) {
    return `Skipped ${portfolio.name}: an open proposal already exists.`;
  }
  const toleranceBps = await getToleranceBps();
  let draft;
  try {
    draft = proposeTrades(portfolio.holdings, portfolio.targets, toleranceBps);
  } catch (error) {
    const message = error instanceof Error ? error.message : "The worksheet could not be read.";
    return `Skipped ${portfolio.name}: ${message}`;
  }
  if (draft.empty) {
    return `${portfolio.name}: the worksheet total is zero, so there is nothing to move.`;
  }
  if (draft.trades.length === 0) {
    return `${portfolio.name}: every class is inside the ${toleranceBps} bps tolerance. No proposal was created.`;
  }
  const note =
    `Proposed from worksheet values with a ${toleranceBps} basis point tolerance. ` +
    `Accepting records your review. It does not send an order and it does not change holding values.`;
  const run = await prisma.rebalanceRun.create({
    data: {
      portfolioId: portfolio.id,
      status: "proposed",
      note,
      toleranceBps,
      totalCents: draft.totalCents,
      createdById: actorId,
      proposals: {
        create: draft.trades.map((trade) => ({
          assetClass: trade.assetClass,
          side: trade.side,
          amountCents: trade.amountCents,
          reason: trade.reason,
          currentBps: trade.currentBps,
          targetBps: trade.targetBps,
          driftBps: trade.driftBps,
        })),
      },
    },
  });
  await writeAudit(
    actorId,
    "rebalance.propose",
    "RebalanceRun",
    run.id,
    `${portfolio.name}: proposed ${draft.trades.length} class-level lines.`,
  );
  await notifyUser(
    portfolio.userId,
    "Rebalance proposal is ready",
    `${portfolio.name} has ${draft.trades.length} class-level lines to review. This is a worksheet record, not a brokerage order.`,
    `/runs/${run.id}`,
  );
  return `${portfolio.name}: proposed ${draft.trades.length} lines.`;
}

export async function rebalanceAll(actorId: string | null) {
  const enabled = await flagEnabled("rebalanceEnabled", true);
  if (!enabled) {
    return "Rebalance is turned off (rebalanceEnabled is false). No proposals were created.";
  }
  const portfolios = await prisma.portfolio.findMany({ select: { id: true }, orderBy: { createdAt: "asc" } });
  if (portfolios.length === 0) return "No worksheets to rebalance.";
  const lines: string[] = [];
  for (const portfolio of portfolios) {
    lines.push(await rebalancePortfolio(portfolio.id, actorId));
  }
  return lines.join(" ").slice(0, 4000);
}

export async function setRunStatus(actor: CurrentUser, runId: string, status: "accepted" | "dismissed") {
  assertPerm(actor, "runs.write");
  const run = await prisma.rebalanceRun.findUnique({
    where: { id: runId },
    include: { portfolio: true, proposals: true },
  });
  if (!run) throw new AppError("Proposal not found.", "NOT_FOUND");
  if (!canDecideRuns(actor, run.portfolio.userId)) {
    throw new AppError("You cannot update this proposal.", "FORBIDDEN");
  }
  if (run.status !== "proposed") throw new AppError("Only an open proposal can be accepted or dismissed.");
  const note =
    status === "accepted"
      ? `${run.note} Accepted as a worksheet record on ${new Date().toISOString().slice(0, 10)}. Holding values were left unchanged.`
      : `${run.note} Dismissed on ${new Date().toISOString().slice(0, 10)}. Holding values were left unchanged.`;
  const updated = await prisma.rebalanceRun.updateMany({
    where: { id: runId, status: "proposed" },
    data: { status, note },
  });
  if (updated.count !== 1) throw new AppError("That proposal is no longer open.");
  await writeAudit(actor.id, `rebalance.${status}`, "RebalanceRun", runId, `${run.portfolio.name} marked ${status}.`);
  await notifyUser(
    run.portfolio.userId,
    status === "accepted" ? "Proposal accepted" : "Proposal dismissed",
    `${run.portfolio.name} was marked ${status}. No brokerage order was sent, and holding values were not changed.`,
    `/runs/${runId}`,
  );
}

export function previewAdjustedHoldings(
  holdings: { id: string; assetClass: string; name: string; valueCents: number }[],
  proposals: { assetClass: string; side: string; amountCents: number; reason: string; currentBps: number; targetBps: number; driftBps: number }[],
) {
  const trades: TradeDraft[] = proposals.map((proposal) => {
    if (proposal.side !== "buy" && proposal.side !== "sell") {
      throw new AppError("A stored trade has an unknown side.");
    }
    if (!isAssetClass(proposal.assetClass)) throw new AppError("A stored trade has an unknown class.");
    return {
      assetClass: proposal.assetClass,
      side: proposal.side,
      amountCents: proposal.amountCents,
      reason: proposal.reason,
      currentBps: proposal.currentBps,
      targetBps: proposal.targetBps,
      driftBps: proposal.driftBps,
    };
  });
  return applyTradesToHoldings(holdings, trades);
}

export function orderedClasses() {
  return ASSET_CLASSES.map((assetClass) => ({ assetClass, label: ASSET_LABEL[assetClass] }));
}
