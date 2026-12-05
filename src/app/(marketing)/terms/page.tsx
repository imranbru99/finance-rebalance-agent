import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Terms" };

export default function TermsPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-12">
      <h1 className="text-4xl">Terms</h1>
      <div className="mt-4 space-y-4 text-muted">
        <p>
          Basis Desk is a worksheet. You enter targets and values. The software computes drift and a class-level list. You are responsible for the numbers you type and for any decision you make outside this app.
        </p>
        <p>
          The service does not provide investment, tax, or legal advice. It does not execute trades. Accepting a proposal is a record in this database. Read the <Link href="/disclaimer">disclaimer</Link> before you rely on a figure.
        </p>
        <p>
          Plan prices on the public site are labels. They are not an invoice and they are not a subscription charge. An administrator can change labels in the pricing screen.
        </p>
        <p>
          Do not upload another person’s private documents unless you have a right to store them here. Do not use the worksheet as a substitute for a custodian statement.
        </p>
      </div>
    </div>
  );
}
