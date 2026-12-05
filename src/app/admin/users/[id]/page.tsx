import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader, QueryBanner } from "@/components/ui";
import { ConfirmSubmit, StatefulForm, SubmitButton } from "@/components/forms";
import { requireUser } from "@/lib/guards";
import { AppError } from "@/lib/errors";
import { getManagedUser } from "@/lib/admin";
import { prisma } from "@/lib/prisma";
import { deleteUserAction, updateUserAction } from "@/server/admin-actions";

export const metadata: Metadata = { title: "User" };

export default async function UserDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string; success?: string }>;
}) {
  const actor = await requireUser();
  const { id } = await params;
  const query = await searchParams;
  let user;
  try {
    user = await getManagedUser(actor, id);
  } catch (error) {
    if (error instanceof AppError && error.code === "NOT_FOUND") notFound();
    throw error;
  }
  const [roles, plans] = await Promise.all([
    prisma.role.findMany({ orderBy: { name: "asc" } }),
    prisma.pricingPlan.findMany({ orderBy: { sortOrder: "asc" } }),
  ]);
  const canRoles = actor.role === "ADMIN" && actor.permissions.includes("users.roles");
  const canDelete = actor.role === "ADMIN" && actor.permissions.includes("users.delete");
  return (
    <div>
      <PageHeader title={user.name} description={`${user.email} · ${user.role.name}. Staff cannot change this role or delete the login.`} />
      <QueryBanner error={query.error} success={query.success} />
      <StatefulForm action={updateUserAction} className="card grid max-w-xl gap-3">
        <input type="hidden" name="id" value={user.id} />
        <label className="label">Name<input className="input" name="name" defaultValue={user.name} required /></label>
        <label className="label">Household<input className="input" name="householdName" defaultValue={user.householdName} /></label>
        {canRoles ? (
          <label className="label">
            Role
            <select className="select" name="roleId" defaultValue={user.roleId}>
              {roles.map((role) => <option key={role.id} value={role.id}>{role.name}</option>)}
            </select>
          </label>
        ) : (
          <p>Role: <strong>{user.role.name}</strong></p>
        )}
        <label className="label">
          Plan
          <select className="select" name="planKey" defaultValue={user.planKey}>
            {plans.map((plan) => <option key={plan.id} value={plan.key}>{plan.name}</option>)}
          </select>
        </label>
        {actor.permissions.includes("users.write") ? <SubmitButton>Save user</SubmitButton> : null}
      </StatefulForm>
      {canDelete ? (
        <form className="mt-4" action={deleteUserAction}>
          <input type="hidden" name="id" value={user.id} />
          <ConfirmSubmit label="Delete user" message="Delete this login and their worksheet? This cannot be undone." />
        </form>
      ) : null}
    </div>
  );
}
