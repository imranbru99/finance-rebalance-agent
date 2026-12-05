import type { Metadata } from "next";
import { PageHeader } from "@/components/ui";
import { StatefulForm, SubmitButton } from "@/components/forms";
import { requirePermission, requireUser } from "@/lib/guards";
import { getSetting } from "@/lib/settings";
import { settingsAction } from "@/server/admin-actions";

export const metadata: Metadata = { title: "Settings" };

export default async function AdminSettingsPage() {
  const actor = await requireUser();
  requirePermission(actor, "settings.write");
  const [companyName, supportEmail, rebalanceEnabled, toleranceBps] = await Promise.all([
    getSetting("companyName", "Basis Desk"),
    getSetting("supportEmail", "hello@rebalance.test"),
    getSetting("rebalanceEnabled", "true"),
    getSetting("toleranceBps", "100"),
  ]);
  return (
    <div>
      <PageHeader
        title="Workspace settings"
        description="Tolerance is an integer count of basis points. 100 is one percentage point. rebalanceEnabled gates new proposals only."
      />
      <StatefulForm action={settingsAction} className="card grid max-w-xl gap-4">
        <label className="label">Company name<input className="input" name="companyName" defaultValue={companyName} required /></label>
        <label className="label">Support email<input className="input" name="supportEmail" type="email" defaultValue={supportEmail} required /></label>
        <label className="label">
          Tolerance in basis points
          <span className="help">Classes at or inside this band are skipped. Default is 100.</span>
          <input className="input" name="toleranceBps" defaultValue={toleranceBps} inputMode="numeric" required />
        </label>
        <label className="flex items-center gap-2 text-sm font-semibold">
          <input type="checkbox" name="rebalanceEnabled" defaultChecked={rebalanceEnabled === "true"} />
          rebalanceEnabled
        </label>
        <SubmitButton>Save settings</SubmitButton>
      </StatefulForm>
    </div>
  );
}
