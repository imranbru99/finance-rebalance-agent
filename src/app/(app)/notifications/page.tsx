import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader, QueryBanner } from "@/components/ui";
import { requireUser } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import { formatDateTime } from "@/lib/format";
import { markReadAction } from "@/server/portfolio-actions";

export const metadata: Metadata = { title: "Notifications" };

export default async function NotificationsPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const actor = await requireUser();
  const query = await searchParams;
  const rows = await prisma.notification.findMany({ where: { userId: actor.id }, orderBy: { createdAt: "desc" }, take: 50 });
  return (
    <div>
      <PageHeader title="Notifications" description="Proposal notes land here. They describe worksheet records, not orders." />
      <QueryBanner error={query.error} />
      {rows.length === 0 ? <p className="text-muted">No notifications yet.</p> : (
        <ul className="space-y-3">
          {rows.map((row) => (
            <li className="card" key={row.id}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-xl">{row.title}</h2>
                  <p className="text-sm text-muted">{formatDateTime(row.createdAt)} · {row.read ? "Read" : "Unread"}</p>
                  <p className="mt-2">{row.body}</p>
                  {row.href ? <Link className="mt-2 inline-block" href={row.href}>Open</Link> : null}
                </div>
                {row.read ? null : (
                  <form action={markReadAction}>
                    <input type="hidden" name="id" value={row.id} />
                    <button className="btn-quiet" type="submit">Mark read</button>
                  </form>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
