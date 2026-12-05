import type { Metadata } from "next";
import { PageHeader, QueryBanner } from "@/components/ui";
import { ConfirmSubmit } from "@/components/forms";
import { requirePermission, requireUser } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import { formatDateTime } from "@/lib/format";
import { deleteMessageAction, messageStatusAction } from "@/server/admin-actions";

export const metadata: Metadata = { title: "Messages" };

export default async function MessagesPage({ searchParams }: { searchParams: Promise<{ error?: string; success?: string }> }) {
  const actor = await requireUser();
  requirePermission(actor, "contacts.read");
  const query = await searchParams;
  const rows = await prisma.contactMessage.findMany({ orderBy: { createdAt: "desc" }, take: 100 });
  return (
    <div>
      <PageHeader title="Messages" description="Notes sent from the public contact form." />
      <QueryBanner error={query.error} success={query.success} />
      <div className="space-y-4">
        {rows.map((row) => (
          <article className="card" key={row.id}>
            <p className="text-sm text-muted">{formatDateTime(row.createdAt)} · {row.status} · {row.topic}</p>
            <h2 className="text-2xl">{row.name}</h2>
            <p className="text-sm">{row.email}{row.company ? ` · ${row.company}` : ""}</p>
            <p className="mt-2">{row.message}</p>
            {actor.permissions.includes("contacts.write") ? (
              <div className="mt-3 flex flex-wrap gap-2">
                {["new", "read", "archived"].map((status) => (
                  <form key={status} action={messageStatusAction}>
                    <input type="hidden" name="id" value={row.id} />
                    <input type="hidden" name="status" value={status} />
                    <button className="btn-quiet" type="submit">Mark {status}</button>
                  </form>
                ))}
                <form action={deleteMessageAction}>
                  <input type="hidden" name="id" value={row.id} />
                  <ConfirmSubmit label="Delete" message="Delete this message?" />
                </form>
              </div>
            ) : null}
          </article>
        ))}
      </div>
    </div>
  );
}
