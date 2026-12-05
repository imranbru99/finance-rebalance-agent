import type { Metadata } from "next";
import { PageHeader } from "@/components/ui";
import { StatefulForm, SubmitButton } from "@/components/forms";
import { requirePermission, requireUser } from "@/lib/guards";
import { profileAction } from "@/server/portfolio-actions";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const actor = await requireUser();
  requirePermission(actor, "profile.write");
  return (
    <div>
      <PageHeader title="Your settings" description="The household name is a label. It does not connect to an account at a bank or broker." />
      <StatefulForm action={profileAction} className="card grid max-w-xl gap-4">
        <label className="label">
          Name
          <input className="input" name="name" defaultValue={actor.name} required />
        </label>
        <label className="label">
          Household name
          <input className="input" name="householdName" defaultValue={actor.householdName} />
        </label>
        <label className="label">
          Current password
          <span className="help">Required only when you set a new password.</span>
          <input className="input" name="currentPassword" type="password" autoComplete="current-password" />
        </label>
        <label className="label">
          New password
          <input className="input" name="nextPassword" type="password" autoComplete="new-password" />
        </label>
        <SubmitButton>Save profile</SubmitButton>
      </StatefulForm>
    </div>
  );
}
