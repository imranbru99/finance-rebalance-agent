import type { Metadata } from "next";

export const metadata: Metadata = { title: "About" };

export default function AboutPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-12">
      <h1 className="text-4xl">About Basis Desk</h1>
      <div className="mt-4 space-y-4 text-muted">
        <p>
          Basis Desk is a worksheet for people who already know the dollar value of their sleeves and want to see the gap against a target mix. A household owner keeps one worksheet. A planner on the staff role can review worksheets. An administrator manages users, roles, the audit log, the job queue, and the rebalance flag.
        </p>
        <p>
          The rebalancer is deterministic. It does not call a model vendor, a quote vendor, or a broker. The “agent” is the job named REBALANCE: it reads stored cents, compares them with stored basis points, and writes a proposal when a class sits outside tolerance.
        </p>
        <p>
          The product is intentionally narrow. It will not tell you what to buy. It will tell you, in cents, how far each of four classes sits from the mix you typed.
        </p>
      </div>
    </div>
  );
}
