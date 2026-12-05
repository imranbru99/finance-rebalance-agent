import type { Metadata } from "next";
import { Disclaimer } from "@/components/disclaimer";
import { DISCLAIMER } from "@/lib/site";

export const metadata: Metadata = { title: "Disclaimer" };

export default function DisclaimerPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-12">
      <h1 className="text-4xl">Disclaimer</h1>
      <div className="mt-6"><Disclaimer /></div>
      <div className="mt-6 space-y-4 text-muted">
        <p>{DISCLAIMER}</p>
        <p>
          Basis points are how the target is stored. 10000 basis points is the full mix. Holding values are cents you enter. Drift is current basis points minus target basis points. A proposal amount is the integer cents that would close that class gap on this worksheet.
        </p>
        <p>
          Classes whose absolute drift is less than or equal to the tolerance setting are skipped. The default tolerance is 100 basis points. An administrator can change that number, and can turn new proposals off with the rebalanceEnabled setting.
        </p>
        <p>
          Accepting a proposal stores the decision. It does not edit holding values, place an order, or choose a fund, share, bond, or cash vehicle. Dismissing a proposal stores the opposite decision and also leaves the numbers alone.
        </p>
        <p>
          People, planners, and administrators use the same worksheet with different permissions. A planner cannot edit roles or delete users. None of those roles receives regulated investment advice from this software.
        </p>
      </div>
    </div>
  );
}
