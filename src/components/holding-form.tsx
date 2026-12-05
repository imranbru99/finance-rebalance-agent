"use client";

import { ASSET_CLASSES, ASSET_LABEL } from "@/lib/rebalance";
import { saveHoldingAction } from "@/server/portfolio-actions";
import { StatefulForm, SubmitButton } from "./forms";

export function HoldingForm({
  portfolioId,
  returnTo,
  holding,
}: {
  portfolioId: string;
  returnTo: string;
  holding?: { id: string; assetClass: string; name: string; dollars: string };
}) {
  return (
    <StatefulForm action={saveHoldingAction} className="card grid gap-4">
      <input type="hidden" name="portfolioId" value={portfolioId} />
      <input type="hidden" name="returnTo" value={returnTo} />
      {holding ? <input type="hidden" name="id" value={holding.id} /> : null}
      <label className="label">
        Name
        <span className="help">Name the sleeve. Do not enter a ticker or a fund share class.</span>
        <input className="input" name="name" defaultValue={holding?.name || ""} required maxLength={80} />
      </label>
      <label className="label">
        Asset class
        <select className="select" name="assetClass" defaultValue={holding?.assetClass || "CASH"}>
          {ASSET_CLASSES.map((assetClass) => (
            <option key={assetClass} value={assetClass}>{ASSET_LABEL[assetClass]}</option>
          ))}
        </select>
      </label>
      <label className="label">
        Value in dollars
        <span className="help">Stored as integer cents. 2500.00 becomes 250000 cents.</span>
        <input className="input" name="dollars" inputMode="decimal" defaultValue={holding?.dollars || ""} required />
      </label>
      <SubmitButton>{holding ? "Save holding" : "Add holding"}</SubmitButton>
    </StatefulForm>
  );
}
