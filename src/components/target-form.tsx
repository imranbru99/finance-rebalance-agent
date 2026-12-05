"use client";

import { useMemo, useState } from "react";
import { ASSET_CLASSES, ASSET_LABEL } from "@/lib/rebalance";
import { bpsToPercentInput } from "@/lib/money";
import { saveTargetsAction } from "@/server/portfolio-actions";
import { StatefulForm, SubmitButton } from "./forms";

export function TargetForm({
  portfolioId,
  returnTo,
  defaults,
}: {
  portfolioId: string;
  returnTo: string;
  defaults: { assetClass: string; targetBps: number }[];
}) {
  const initial = Object.fromEntries(
    ASSET_CLASSES.map((assetClass) => {
      const found = defaults.find((slice) => slice.assetClass === assetClass);
      return [assetClass, bpsToPercentInput(found?.targetBps ?? 0)];
    }),
  );
  const [values, setValues] = useState<Record<string, string>>(initial);
  const sum = useMemo(() => {
    return ASSET_CLASSES.reduce((total, assetClass) => {
      const cleaned = values[assetClass]?.trim().replace(/%$/, "") || "0";
      if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return total;
      const [whole, fraction = ""] = cleaned.split(".");
      return total + Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
    }, 0);
  }, [values]);

  return (
    <StatefulForm action={saveTargetsAction} className="card grid gap-4">
      <input type="hidden" name="portfolioId" value={portfolioId} />
      <input type="hidden" name="returnTo" value={returnTo} />
      <p className="text-sm text-muted">
        Enter each slice as a percent. 10.00 is 1000 basis points. The four slices must sum to 100.00 percent, which is 10000 basis points.
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        {ASSET_CLASSES.map((assetClass) => (
          <label className="label" key={assetClass}>
            {ASSET_LABEL[assetClass]} percent
            <input
              className="input"
              name={assetClass}
              inputMode="decimal"
              value={values[assetClass]}
              onChange={(event) => setValues((current) => ({ ...current, [assetClass]: event.target.value }))}
              required
            />
          </label>
        ))}
      </div>
      <p className={sum === 10000 ? "text-good" : "text-danger"} role="status">
        Sum: {(sum / 100).toFixed(2)}% ({sum} basis points). {sum === 10000 ? "Ready to save." : "Must equal 10000 basis points."}
      </p>
      <SubmitButton>Save targets</SubmitButton>
    </StatefulForm>
  );
}
