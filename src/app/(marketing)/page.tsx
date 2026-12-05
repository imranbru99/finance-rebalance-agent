import Link from "next/link";
import { Disclaimer } from "@/components/disclaimer";
import { JsonLd } from "@/components/json-ld";
import { prisma } from "@/lib/prisma";
import { formatMoney } from "@/lib/money";
import { HOUSEHOLD_EXAMPLE, proposeTrades } from "@/lib/rebalance";

export default async function HomePage() {
  const [testimonials, plans] = await Promise.all([
    prisma.testimonial.findMany({ where: { published: true }, orderBy: { sortOrder: "asc" }, take: 3 }),
    prisma.pricingPlan.findMany({ orderBy: { sortOrder: "asc" } }),
  ]);
  const sample = proposeTrades(HOUSEHOLD_EXAMPLE.holdings, HOUSEHOLD_EXAMPLE.targets, 100);
  return (
    <div>
      <JsonLd />
      <section className="mx-auto max-w-6xl px-4 py-14">
        <p className="text-sm font-semibold uppercase tracking-wide text-gold">AI personal finance rebalancing agent</p>
        <h1 className="mt-2 max-w-3xl text-5xl">See how far a household mix has drifted, in basis points.</h1>
        <p className="mt-4 max-w-2xl text-lg text-muted">
          Type a target for cash, bonds, equities, and other. Type the value of each holding in dollars. Basis Desk drafts a class-level trade list that would close the gap. It never names a security.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link className="btn" href="/worksheet">Open the public worksheet</Link>
          <Link className="btn-ghost" href="/register">Start a household worksheet</Link>
        </div>
        <div className="mt-8">
          <Disclaimer />
        </div>
      </section>
      <section className="mx-auto grid max-w-6xl gap-4 px-4 pb-12 md:grid-cols-3">
        <article className="card">
          <h2 className="text-2xl">Targets in basis points</h2>
          <p className="mt-2 text-muted">Four slices must sum to 10000. 100 basis points is one percentage point. The check happens on the server.</p>
        </article>
        <article className="card">
          <h2 className="text-2xl">Values in cents</h2>
          <p className="mt-2 text-muted">Holdings are integers. Drift is current basis points minus target basis points. The proposal amount is the cents needed to close that gap.</p>
        </article>
        <article className="card">
          <h2 className="text-2xl">A record, not an order</h2>
          <p className="mt-2 text-muted">You can accept or dismiss a proposal. Accepting does not change holdings and does not reach a broker. There is no market data API.</p>
        </article>
      </section>
      <section className="mx-auto max-w-6xl px-4 pb-12">
        <div className="card">
          <h2 className="text-3xl">A household already off target</h2>
          <p className="mt-2 text-muted">
            The public sample totals {formatMoney(sample.totalCents)}. At a 100 basis point tolerance it proposes {sample.trades.length} class-level lines.
          </p>
          <Link className="btn mt-4" href="/worksheet">Read the worked example</Link>
        </div>
      </section>
      <section className="mx-auto grid max-w-6xl gap-4 px-4 pb-12 md:grid-cols-3">
        {testimonials.map((item) => (
          <blockquote className="card" key={item.id}>
            <p>“{item.quote}”</p>
            <footer className="mt-3 text-sm text-muted">{item.author}, {item.role}, {item.company}</footer>
          </blockquote>
        ))}
      </section>
      <section className="mx-auto max-w-6xl px-4 pb-16">
        <h2 className="text-3xl">Plan labels</h2>
        <p className="mt-2 max-w-2xl text-muted">Prices are catalog labels. Basis Desk does not charge a card.</p>
        <div className="mt-4 grid gap-4 md:grid-cols-3">
          {plans.map((plan) => (
            <article className="card" key={plan.id}>
              <h3 className="text-2xl">{plan.name}</h3>
              <p className="metric mt-2">{formatMoney(plan.priceCents)}<span className="text-base text-muted"> / month</span></p>
              <p className="mt-2 text-muted">{plan.description}</p>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
