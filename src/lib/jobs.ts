import { prisma } from "./prisma";
import { rebalanceAll, rebalancePortfolio } from "./portfolio";

export async function enqueueJob(type: string, payload: Record<string, string>) {
  return prisma.job.create({
    data: {
      type,
      payload: JSON.stringify(payload),
      status: "pending",
    },
  });
}

export async function processPendingJobs(limit = 25) {
  const pending = await prisma.job.findMany({
    where: { status: "pending" },
    orderBy: { createdAt: "asc" },
    take: limit,
  });
  const results: { id: string; type: string; status: string; detail: string }[] = [];

  for (const job of pending) {
    const claimed = await prisma.job.updateMany({
      where: { id: job.id, status: "pending" },
      data: {
        status: "running",
        startedAt: new Date(),
        attempts: { increment: 1 },
      },
    });
    if (claimed.count !== 1) continue;

    try {
      const detail = await runJob(job.type, job.payload);
      await prisma.job.update({
        where: { id: job.id },
        data: { status: "completed", result: detail.slice(0, 4000), error: "", finishedAt: new Date() },
      });
      results.push({ id: job.id, type: job.type, status: "completed", detail });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Job failed.";
      await prisma.job.update({
        where: { id: job.id },
        data: { status: "failed", error: message.slice(0, 1000), finishedAt: new Date() },
      });
      results.push({ id: job.id, type: job.type, status: "failed", detail: message });
    }
  }

  return results;
}

async function runJob(type: string, payload: string) {
  const data = JSON.parse(payload) as Record<string, unknown>;
  if (type !== "REBALANCE") throw new Error(`Unknown job type ${type}.`);
  const portfolioId = typeof data.portfolioId === "string" ? data.portfolioId : "";
  const scope = typeof data.scope === "string" ? data.scope : "";
  if (portfolioId) return rebalancePortfolio(portfolioId, null);
  if (scope === "all") return rebalanceAll(null);
  throw new Error("REBALANCE needs a portfolioId or scope=all.");
}
