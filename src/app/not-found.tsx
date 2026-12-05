import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-xl px-4 py-24">
      <p className="text-sm font-semibold uppercase tracking-wide text-gold">404</p>
      <h1 className="mt-2 text-4xl">That page is not on the worksheet.</h1>
      <p className="mt-3 text-muted">The address does not match a public page, a desk screen, or an admin screen.</p>
      <Link className="btn mt-6" href="/">Back home</Link>
    </div>
  );
}
