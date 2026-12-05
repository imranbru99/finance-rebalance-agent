import type { Metadata } from "next";
import { Disclaimer } from "@/components/disclaimer";

export const metadata: Metadata = { title: "Features" };

const steps = [
  {
    title: "Enter the target",
    body: "Cash, bonds, equities, and other are stored as basis points. The server rejects a mix that does not sum to 10000.",
  },
  {
    title: "Enter holdings in cents",
    body: "You type dollars. The database stores cents. Several holdings can share a class. The class total is what drift uses.",
  },
  {
    title: "Measure drift",
    body: "Current basis points come from an integer split of 10000 across the class totals. Drift equals current basis points minus target basis points.",
  },
  {
    title: "Draft lines outside tolerance",
    body: "The default band is 100 basis points. A class inside that band is skipped. Each remaining line is a buy or sell of the cents needed to reach the target slice.",
  },
  {
    title: "Accept or dismiss",
    body: "The status becomes accepted or dismissed. Holding rows stay as you typed them. Nothing is sent to a broker.",
  },
  {
    title: "Queue the same work",
    body: "An administrator can enqueue REBALANCE for one worksheet or for every worksheet. npm run jobs runs the same processor.",
  },
];

export default function FeaturesPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-12">
      <h1 className="text-4xl">How the worksheet works</h1>
      <p className="mt-3 text-muted">Every figure below is computed on the server with integers. There is no paid data feed behind it.</p>
      <div className="mt-6"><Disclaimer /></div>
      <ol className="mt-6 space-y-4">
        {steps.map((step, index) => (
          <li className="card" key={step.title}>
            <p className="text-sm font-semibold text-gold">Step {index + 1}</p>
            <h2 className="text-2xl">{step.title}</h2>
            <p className="mt-2 text-muted">{step.body}</p>
          </li>
        ))}
      </ol>
    </div>
  );
}
