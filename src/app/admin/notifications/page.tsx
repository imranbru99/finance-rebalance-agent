import type { Metadata } from "next";
import { PageHeader, QueryBanner } from "@/components/ui";
import { ConfirmSubmit, StatefulForm, SubmitButton } from "@/components/forms";
import { requirePermission, requireUser } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import { formatDateTime } from "@/lib/format";
import { deleteNotificationAction, notifyAction } from "@/server/admin-actions";

export const metadata: Metadata = { title: "Notifications" };

export default async function AdminNotificationsPage({ searchParams }: { searchParams: Promise<{ error?: string; success?: string }> }) {
  const actor = await requireUser();
  requirePermission(actor, "notifications.write");
  const query = await searchParams;
  const [rows, users] = await Promise.all([
    prisma.notification.findMany({ include: { user: { select: { email: true } } }, orderBy: { createdAt: "desc" }, take: 80 }),
    prisma.user.findMany({ orderBy: { email: "asc" }, select: { id: true, email: true } }),
  ]);
  return (
    <div>
      <PageHeader title="Notifications" description="Send a worksheet note to one person. It shows on their desk." />
      <QueryBanner error={query.error} success={query.success} />
      <StatefulForm action={notifyAction} className="card mb-6 grid gap-3">
        <label className="label">
          Person
          <select className="select" name="userId" defaultValue={users[0]?.id}>
            {users.map((user) => <option key={user.id} value={user.id}>{user.email}</option>)}
          </select>
        </label>
        <label className="label">Title<input className="input" name="title" required /></label>
        <label className="label">Message<textarea className="textarea" name="body" required /></label>
        <label className="label">
          Link
          <span className="help">Optional path such as /desk.</span>
          <input className="input" name="href" placeholder="/desk" />
        </label>
        <SubmitButton>Send notification</SubmitButton>
      </StatefulForm>
      <div className="table-wrap">
        <table>
          <thead><tr><th>When</th><th>To</th><th>Title</th><th></th></tr></thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id}>
                <td>{formatDateTime(row.createdAt)}</td>
                <td>{row.user.email}</td>
                <td>{row.title}<br /><span className="text-sm text-muted">{row.body}</span></td>
                <td>
                  <form action={deleteNotificationAction}>
                    <input type="hidden" name="id" value={row.id} />
                    <ConfirmSubmit label="Delete" message="Delete this notification?" />
                  </form>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
