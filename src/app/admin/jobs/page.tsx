import type { Metadata } from "next";
import { PageHeader, QueryBanner, StatusBadge } from "@/components/ui";
import { requirePermission, requireUser } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import { formatDateTime } from "@/lib/format";
import { queueRebalanceAction, retryJobAction, runJobsAction } from "@/server/admin-actions";

export const metadata: Metadata = { title: "Jobs" };

export default async function JobsPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; success?: string; jobs?: string; failed?: string }>;
}) {
  const actor = await requireUser();
  requirePermission(actor, "jobs.read");
  const query = await searchParams;
  const jobs = await prisma.job.findMany({ orderBy: { createdAt: "desc" }, take: 100 });
  return (
    <div>
      <PageHeader
        title="Job queue"
        description="REBALANCE reads worksheet cents and writes a proposal when a class sits outside tolerance. The same processor runs from this button and from npm run jobs. The rebalanceEnabled setting can turn new proposals off."
      />
      <QueryBanner error={query.error} success={query.success} jobs={query.jobs} failed={query.failed} />
      {actor.permissions.includes("jobs.run") ? (
        <div className="mb-4 flex flex-wrap gap-3">
          <form action={queueRebalanceAction}>
            <button className="btn" type="submit">Queue REBALANCE for every worksheet</button>
          </form>
          <form action={runJobsAction}>
            <input type="hidden" name="returnTo" value="/admin/jobs" />
            <button className="btn-ghost" type="submit">Run pending jobs</button>
          </form>
        </div>
      ) : null}
      <div className="table-wrap">
        <table>
          <thead><tr><th>When</th><th>Type</th><th>Status</th><th>Result</th><th></th></tr></thead>
          <tbody>
            {jobs.map((job) => (
              <tr key={job.id}>
                <td>{formatDateTime(job.createdAt)}</td>
                <td>{job.type}<br /><span className="text-xs text-muted">{job.payload}</span></td>
                <td><StatusBadge status={job.status} /> · {job.attempts}</td>
                <td>{job.error || job.result}</td>
                <td>
                  {actor.permissions.includes("jobs.run") && job.status !== "running" ? (
                    <form action={retryJobAction}>
                      <input type="hidden" name="id" value={job.id} />
                      <button className="btn-quiet" type="submit">Requeue</button>
                    </form>
                  ) : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
