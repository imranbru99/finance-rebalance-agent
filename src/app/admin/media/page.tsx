import type { Metadata } from "next";
import { PageHeader, QueryBanner } from "@/components/ui";
import { ConfirmSubmit, StatefulForm, SubmitButton } from "@/components/forms";
import { requirePermission, requireUser } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import { formatDateTime } from "@/lib/format";
import { deleteMediaAction, uploadMediaAction } from "@/server/admin-actions";

export const metadata: Metadata = { title: "Files" };

export default async function MediaPage({ searchParams }: { searchParams: Promise<{ error?: string; success?: string }> }) {
  const actor = await requireUser();
  requirePermission(actor, "media.write");
  const query = await searchParams;
  const [assets, users] = await Promise.all([
    prisma.mediaAsset.findMany({ include: { user: { select: { email: true } } }, orderBy: { createdAt: "desc" }, take: 80 }),
    prisma.user.findMany({ orderBy: { email: "asc" }, select: { id: true, email: true } }),
  ]);
  return (
    <div>
      <PageHeader title="Files" description="PNG, JPEG, WEBP, PDF, or plain text. 2 MB maximum. Nothing here is a brokerage statement feed." />
      <QueryBanner error={query.error} success={query.success} />
      <StatefulForm action={uploadMediaAction} className="card mb-6 grid gap-3">
        <label className="label">
          Owner
          <select className="select" name="userId" defaultValue={actor.id}>
            {users.map((user) => <option key={user.id} value={user.id}>{user.email}</option>)}
          </select>
        </label>
        <label className="label">File<input className="input" name="file" type="file" required /></label>
        <SubmitButton>Upload</SubmitButton>
      </StatefulForm>
      <div className="table-wrap">
        <table>
          <thead><tr><th>When</th><th>File</th><th>Owner</th><th className="num">Bytes</th><th></th></tr></thead>
          <tbody>
            {assets.map((asset) => (
              <tr key={asset.id}>
                <td>{formatDateTime(asset.createdAt)}</td>
                <td><a href={asset.url}>{asset.fileName}</a><br /><span className="text-xs text-muted">{asset.mimeType}</span></td>
                <td>{asset.user.email}</td>
                <td className="num">{asset.byteSize}</td>
                <td>
                  <form action={deleteMediaAction}>
                    <input type="hidden" name="id" value={asset.id} />
                    <ConfirmSubmit label="Delete" message="Delete this file?" />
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
