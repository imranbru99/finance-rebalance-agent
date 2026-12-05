import bcrypt from "bcryptjs";
import { prisma } from "../src/lib/prisma";
import { keysForRole, PERMISSIONS } from "../src/lib/permissions";
import { HOUSEHOLD_EXAMPLE, PLANNER_EXAMPLE, proposeTrades } from "../src/lib/rebalance";

const ROLE_COPY = {
  ADMIN: "Full access, including roles, user deletion, and workspace settings.",
  STAFF: "Planning desk access. Cannot edit roles, change a person's role, or delete users.",
  USER: "Own household worksheet: targets, holdings, and proposal records.",
} as const;

async function main() {
  await prisma.tradeProposal.deleteMany();
  await prisma.rebalanceRun.deleteMany();
  await prisma.holding.deleteMany();
  await prisma.targetSlice.deleteMany();
  await prisma.portfolio.deleteMany();
  await prisma.notification.deleteMany();
  await prisma.auditLog.deleteMany();
  await prisma.mediaAsset.deleteMany();
  await prisma.job.deleteMany();
  await prisma.contactMessage.deleteMany();
  await prisma.blogPost.deleteMany();
  await prisma.testimonial.deleteMany();
  await prisma.pricingPlan.deleteMany();
  await prisma.user.deleteMany();
  await prisma.rolePermission.deleteMany();
  await prisma.role.deleteMany();
  await prisma.permission.deleteMany();
  await prisma.setting.deleteMany();

  const permissions = await Promise.all(
    PERMISSIONS.map(([key, description]) => prisma.permission.create({ data: { key, description } })),
  );
  const permissionByKey = new Map(permissions.map((permission) => [permission.key, permission]));

  const roles = {} as Record<"ADMIN" | "STAFF" | "USER", { id: string }>;
  for (const name of ["ADMIN", "STAFF", "USER"] as const) {
    const role = await prisma.role.create({ data: { name, description: ROLE_COPY[name] } });
    roles[name] = role;
    await prisma.rolePermission.createMany({
      data: keysForRole(name).map((key) => ({
        roleId: role.id,
        permissionId: permissionByKey.get(key)!.id,
      })),
    });
  }

  await prisma.pricingPlan.createMany({
    data: [
      {
        key: "worksheet",
        name: "Worksheet",
        priceCents: 0,
        description: "One household worksheet, class-level drift, and proposal records.",
        features: "One worksheet\nFour asset classes\nTolerance defaults to 100 basis points\nNo brokerage connection",
        highlighted: false,
        sortOrder: 0,
      },
      {
        key: "household",
        name: "Household",
        priceCents: 1200,
        description: "The same worksheet with saved runs and a notification when a proposal is ready.",
        features: "Saved proposal history\nNotifications\nCSV is an admin export\nStill no market data feed",
        highlighted: true,
        sortOrder: 1,
      },
      {
        key: "desk",
        name: "Planning desk",
        priceCents: 4900,
        description: "For a planner reviewing client worksheets. Plans are labels. Billing is not connected.",
        features: "Staff review of client worksheets\nAudit log\nJob queue for REBALANCE\nRole limits stay in the database",
        highlighted: false,
        sortOrder: 2,
      },
    ],
  });

  const adminHash = await bcrypt.hash("Admin12345!", 10);
  const staffHash = await bcrypt.hash("Staff12345!", 10);
  const userHash = await bcrypt.hash("User12345!", 10);

  const admin = await prisma.user.create({
    data: {
      email: "admin@rebalance.test",
      name: "Workspace Admin",
      householdName: "Basis Desk",
      passwordHash: adminHash,
      roleId: roles.ADMIN.id,
      planKey: "desk",
    },
  });
  const staff = await prisma.user.create({
    data: {
      email: "staff@rebalance.test",
      name: "Planning Desk",
      householdName: "Harbor Planning Cooperative",
      passwordHash: staffHash,
      roleId: roles.STAFF.id,
      planKey: "desk",
    },
  });
  const owner = await prisma.user.create({
    data: {
      email: "user@rebalance.test",
      name: "Household Owner",
      householdName: "Primary household",
      passwordHash: userHash,
      roleId: roles.USER.id,
      planKey: "household",
    },
  });

  const household = await prisma.portfolio.create({
    data: {
      userId: owner.id,
      name: HOUSEHOLD_EXAMPLE.name,
      note: "Seeded off target so drift is visible before any job runs. Equities are heavy. Cash is light.",
      targets: { create: HOUSEHOLD_EXAMPLE.targets },
      holdings: { create: HOUSEHOLD_EXAMPLE.holdings },
    },
    include: { holdings: true, targets: true },
  });

  const draft = proposeTrades(household.holdings, household.targets, 100);
  const run = await prisma.rebalanceRun.create({
    data: {
      portfolioId: household.id,
      status: "proposed",
      note: "Seeded proposal. Accepting records a review and leaves holding values unchanged. It does not name a security and it does not send an order.",
      toleranceBps: 100,
      totalCents: draft.totalCents,
      createdById: owner.id,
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

  const planner = await prisma.portfolio.create({
    data: {
      userId: staff.id,
      name: PLANNER_EXAMPLE.name,
      note: "Second worksheet, also off target, with no open proposal. The pending REBALANCE job is aimed here.",
      targets: { create: PLANNER_EXAMPLE.targets },
      holdings: { create: PLANNER_EXAMPLE.holdings },
    },
  });

  await prisma.notification.create({
    data: {
      userId: owner.id,
      title: "Your household worksheet is off target",
      body: "Equities sit above the 5000 basis point target and cash sits below 1000. Open the proposal to review class-level lines. This is a worksheet, not a brokerage order.",
      href: `/runs/${run.id}`,
    },
  });

  await prisma.blogPost.createMany({
    data: [
      {
        slug: "basis-points-keep-a-mix-honest",
        title: "Basis points keep a mix honest",
        excerpt: "A target of 5000 basis points is 50 percent. The worksheet stores that as an integer so drift is not a rounded guess.",
        content:
          "Basis Desk stores every target as basis points, and the four slices must sum to 10000. That is the whole pie: cash, bonds, equities, and other.\n\nHolding values are stored in cents. Current weight is the class total divided by the worksheet total, allocated with integers so the four current weights also sum to 10000 basis points.\n\nDrift is current basis points minus target basis points. A positive drift means the class is above the target you typed. A negative drift means it is below. The trade amount is the cents required to close that gap. Classes inside the tolerance, 100 basis points unless an admin changes it, are left off the list.\n\nNone of this looks up a price. If a holding is worth $68,000 on this worksheet, that is because you typed 6800000 cents.",
        published: true,
        publishedAt: new Date("2026-02-02T15:00:00.000Z"),
      },
      {
        slug: "what-this-worksheet-will-not-do",
        title: "What this worksheet will not do",
        excerpt: "There is no brokerage login, no quote feed, and no line that names a fund, share class, or ticker.",
        content:
          "A rebalance proposal on Basis Desk names an asset class, a side, and an amount in cents. The reason explains the drift in basis points. It stops there.\n\nAccepting a proposal marks the record accepted. Dismissing marks it dismissed. Neither action changes the holding rows, and neither action can reach a broker because there is no broker connection in the product.\n\nThe feature flag rebalanceEnabled can turn new proposals off. Existing records stay readable. Staff can review worksheets. Only an admin can edit the role matrix, change someone's role, or delete a user.\n\nIf you need a trade in a real account, that decision happens outside this worksheet, with a person who is allowed to give that advice.",
        published: true,
        publishedAt: new Date("2026-03-11T15:00:00.000Z"),
      },
      {
        slug: "reading-a-class-level-trade-list",
        title: "Reading a class-level trade list",
        excerpt: "When every class is outside tolerance, buys and sells of cents match. When some classes are skipped, they may not.",
        content:
          "The engine first gives each class a target number of cents using the basis-point weights. The gap is target cents minus current cents. A positive gap becomes a buy. A negative gap becomes a sell.\n\nIf the tolerance is wide enough to skip a class, that class contributes neither a buy nor a sell. The remaining lines can then fail to net to zero. The proposal page says so. That is a worksheet consequence, not a suggestion to add or remove money from a real account.\n\nThe public sample uses a $100,000 household: $2,000 cash, $25,000 bonds, $68,000 equities, and $5,000 other, against a 10/30/50/10 target. At a 100 basis point tolerance every class appears on the list.",
        published: true,
        publishedAt: new Date("2026-04-20T15:00:00.000Z"),
      },
    ],
  });

  await prisma.testimonial.createMany({
    data: [
      {
        quote: "We paste the class totals from the client's own spreadsheet and read the drift together. The page never names a fund.",
        author: "Elena Voss",
        role: "Principal",
        company: "Harbor Planning Cooperative",
        published: true,
        sortOrder: 0,
      },
      {
        quote: "The 100 basis point tolerance keeps the meeting on classes that actually moved, and the disclaimer stays on the screen.",
        author: "Marcus Adeyemi",
        role: "Advisor",
        company: "Lumen Household Office",
        published: true,
        sortOrder: 1,
      },
      {
        quote: "Staff can prepare a worksheet. They cannot delete a login or rewrite the role matrix. That split is what we wanted.",
        author: "Ruth Keller",
        role: "Operations",
        company: "Fieldnote Planning",
        published: true,
        sortOrder: 2,
      },
    ],
  });

  await prisma.contactMessage.create({
    data: {
      name: "Noah Grant",
      email: "noah.grant@example.com",
      company: "Fieldnote Planning",
      topic: "Planning desk",
      message: "We would like the planning desk label for two staff logins. We understand billing is not connected and the tool stays a worksheet.",
      status: "new",
    },
  });

  await prisma.setting.createMany({
    data: [
      { key: "companyName", value: "Basis Desk" },
      { key: "supportEmail", value: "hello@rebalance.test" },
      { key: "rebalanceEnabled", value: "true" },
      { key: "toleranceBps", value: "100" },
    ],
  });

  await prisma.job.create({
    data: {
      type: "REBALANCE",
      payload: JSON.stringify({ portfolioId: planner.id }),
      status: "pending",
    },
  });

  await prisma.auditLog.create({
    data: {
      actorId: admin.id,
      action: "seed.complete",
      entityType: "Portfolio",
      entityId: household.id,
      summary: "Seeded the primary household off target and queued REBALANCE for the planning sample.",
    },
  });

  console.log("Seeded Basis Desk.");
  console.log(`Household portfolio ${household.id}`);
  console.log(`Open proposal ${run.id}`);
  console.log(`Planner portfolio ${planner.id} has a pending REBALANCE job.`);
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
