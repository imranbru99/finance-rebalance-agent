import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Forbidden", robots: { index: false, follow: false } };

export default function ForbiddenPage() {
  return (
    <div className="mx-auto max-w-xl px-4 py-20">
      <p className="text-sm font-semibold uppercase tracking-wide text-gold">403</p>
      <h1 className="mt-2 text-4xl">That desk is closed to this login.</h1>
      <p className="mt-3 text-muted">
        Household users stay on their own worksheet. Staff cannot edit roles or delete users. If you need a different permission, ask an administrator.
      </p>
      <div className="mt-6 flex gap-3">
        <Link className="btn" href="/desk">Portfolio desk</Link>
        <Link className="btn-ghost" href="/">Home</Link>
      </div>
    </div>
  );
}
