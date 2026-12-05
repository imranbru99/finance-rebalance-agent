import type { Metadata } from "next";
import { PageHeader, Pager } from "@/components/ui";
import { requireUser } from "@/lib/guards";
import { listAudit } from "@/lib/admin";
import { parsePage } from "@/lib/parse";
import { formatDateTime } from "@/lib/format";

const TYPES = ["all", "User", "Role", "Portfolio", "Holding", "RebalanceRun", "Setting", "Job", "BlogPost", "ContactMessage", "Notification", "MediaAsset", "PricingPlan", "Testimonial"];

export const metadata: Metadata = { title: "Audit" };

export default async function AuditPage({ searchParams }: { searchParams: Promise<{ type?: string; page?: string }> }) {
  const actor = await requireUser();
  const query = await searchParams;
  const type = query.type || "all";
  const result = await listAudit(actor, type, parsePage(query.page));
  return (
    <div>
      <PageHeader title="Audit log" description="Creates, edits, proposal decisions, and job retries are recorded here." />
      <form className="mb-4 flex gap-2" method="get">
        <label className="label">
          Entity
          <select className="select" name="type" defaultValue={type}>
            {TYPES.map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
        </label>
        <button className="btn self-end" type="submit">Filter</button>
      </form>
      <div className="table-wrap">
        <table>
          <thead><tr><th>When</th><th>Actor</th><th>Action</th><th>Summary</th></tr></thead>
          <tbody>
            {result.rows.map((row) => (
              <tr key={row.id}>
                <td>{formatDateTime(row.createdAt)}</td>
                <td>{row.actor ? row.actor.email : "System"}</td>
                <td>{row.action}<br /><span className="text-xs text-muted">{row.entityType}</span></td>
                <td>{row.summary}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Pager page={result.page} pages={result.pages} path="/admin/audit" params={{ type }} />
    </div>
  );
}
