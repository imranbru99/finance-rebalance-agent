import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { csvDownload, toCsv } from "@/lib/csv";
import { ASSET_LABEL } from "@/lib/rebalance";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  if (!user.permissions.includes("export.csv")) {
    return NextResponse.json({ error: "You cannot export worksheets." }, { status: 403 });
  }
  const rows = await prisma.holding.findMany({
    include: { portfolio: { include: { user: { select: { email: true, name: true } } } } },
    orderBy: { createdAt: "asc" },
  });
  const body = toCsv(
    ["portfolio", "owner_email", "owner_name", "asset_class", "holding", "value_cents"],
    rows.map((row) => [
      row.portfolio.name,
      row.portfolio.user.email,
      row.portfolio.user.name,
      ASSET_LABEL[row.assetClass as keyof typeof ASSET_LABEL] || row.assetClass,
      row.name,
      row.valueCents,
    ]),
  );
  return csvDownload("holdings.csv", body);
}
