import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { csvDownload, toCsv } from "@/lib/csv";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  if (!user.permissions.includes("export.csv")) {
    return NextResponse.json({ error: "You cannot export trades." }, { status: 403 });
  }
  const rows = await prisma.tradeProposal.findMany({
    include: { run: { include: { portfolio: true } } },
    orderBy: { run: { createdAt: "asc" } },
  });
  const body = toCsv(
    ["run_id", "portfolio", "status", "asset_class", "side", "amount_cents", "current_bps", "target_bps", "drift_bps", "reason"],
    rows.map((row) => [
      row.runId,
      row.run.portfolio.name,
      row.run.status,
      row.assetClass,
      row.side,
      row.amountCents,
      row.currentBps,
      row.targetBps,
      row.driftBps,
      row.reason,
    ]),
  );
  return csvDownload("trades.csv", body);
}
