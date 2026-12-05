import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { csvDownload, toCsv } from "@/lib/csv";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  if (!user.permissions.includes("export.csv")) {
    return NextResponse.json({ error: "You cannot export proposals." }, { status: 403 });
  }
  const rows = await prisma.rebalanceRun.findMany({
    include: { portfolio: { include: { user: { select: { email: true } } } } },
    orderBy: { createdAt: "asc" },
  });
  const body = toCsv(
    ["run_id", "portfolio", "owner_email", "status", "tolerance_bps", "total_cents", "created_at"],
    rows.map((row) => [
      row.id,
      row.portfolio.name,
      row.portfolio.user.email,
      row.status,
      row.toleranceBps,
      row.totalCents,
      row.createdAt.toISOString(),
    ]),
  );
  return csvDownload("runs.csv", body);
}
