import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { formatMoney } from "@/lib/money";

export const metadata: Metadata = { title: "Pricing" };

export default async function PricingPage() {
  const plans = await prisma.pricingPlan.findMany({ orderBy: { sortOrder: "asc" } });
  return (
    <div className="mx-auto max-w-6xl px-4 py-12">
      <h1 className="text-4xl">Plan labels</h1>
      <p className="mt-3 max-w-2xl text-muted">
        These prices are labels on an account. Basis Desk does not connect to a payment processor. A planning desk login is still a worksheet login.
      </p>
      <div className="mt-8 grid gap-4 md:grid-cols-3">
        {plans.map((plan) => (
          <article className="card" key={plan.id}>
            <h2 className="text-2xl">{plan.name}</h2>
            <p className="metric mt-2">{formatMoney(plan.priceCents)}<span className="text-base text-muted"> / month</span></p>
            <p className="mt-2">{plan.description}</p>
            <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-muted">
              {plan.features.split("\n").map((feature) => (
                <li key={feature}>{feature}</li>
              ))}
            </ul>
          </article>
        ))}
      </div>
    </div>
  );
}
