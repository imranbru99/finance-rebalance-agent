import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader, Pager, QueryBanner } from "@/components/ui";
import { StatefulForm, SubmitButton } from "@/components/forms";
import { requirePermission, requireUser } from "@/lib/guards";
import { listUsers } from "@/lib/admin";
import { parsePage } from "@/lib/parse";
import { prisma } from "@/lib/prisma";
import { createUserAction } from "@/server/admin-actions";

export const metadata: Metadata = { title: "Users" };

export default async function UsersPage({ searchParams }: { searchParams: Promise<{ q?: string; page?: string; error?: string; success?: string }> }) {
  const actor = await requireUser();
  requirePermission(actor, "users.read");
  const query = await searchParams;
  const page = parsePage(query.page);
  const result = await listUsers(actor, query.q || "", page);
  const [roles, plans] = await Promise.all([
    prisma.role.findMany({ orderBy: { name: "asc" } }),
    prisma.pricingPlan.findMany({ orderBy: { sortOrder: "asc" } }),
  ]);
  const creatable = actor.role === "ADMIN" ? roles : roles.filter((role) => role.name === "USER");
  return (
    <div>
      <PageHeader title="Users" description="Staff can create household users. Only an admin can assign another role or delete a login." />
      <QueryBanner error={query.error} success={query.success} />
      <form className="mb-4 flex gap-2" method="get">
        <label className="label flex-1">
          Search
          <input className="input" name="q" defaultValue={query.q || ""} />
        </label>
        <button className="btn self-end" type="submit">Search</button>
      </form>
      <div className="table-wrap">
        <table>
          <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Plan</th><th className="num">Worksheets</th></tr></thead>
          <tbody>
            {result.rows.map((user) => (
              <tr key={user.id}>
                <td><Link href={`/admin/users/${user.id}`}>{user.name}</Link></td>
                <td>{user.email}</td>
                <td>{user.role.name}</td>
                <td>{user.planKey}</td>
                <td className="num">{user._count.portfolios}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Pager page={result.page} pages={result.pages} path="/admin/users" params={{ q: query.q }} />
      {actor.permissions.includes("users.write") ? (
        <StatefulForm action={createUserAction} className="card mt-6 grid gap-3">
          <h2 className="text-2xl">Create a user</h2>
          <label className="label">Name<input className="input" name="name" required /></label>
          <label className="label">Email<input className="input" name="email" type="email" required /></label>
          <label className="label">Household<input className="input" name="householdName" /></label>
          <label className="label">Password<input className="input" name="password" type="password" required /></label>
          <label className="label">
            Role
            <select className="select" name="roleId" defaultValue={creatable.find((role) => role.name === "USER")?.id}>
              {creatable.map((role) => <option key={role.id} value={role.id}>{role.name}</option>)}
            </select>
          </label>
          <label className="label">
            Plan
            <select className="select" name="planKey" defaultValue={plans[0]?.key}>
              {plans.map((plan) => <option key={plan.id} value={plan.key}>{plan.name}</option>)}
            </select>
          </label>
          <SubmitButton>Create user</SubmitButton>
        </StatefulForm>
      ) : null}
    </div>
  );
}
