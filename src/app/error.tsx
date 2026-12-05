"use client";

import Link from "next/link";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="mx-auto max-w-xl px-4 py-24">
      <p className="text-sm font-semibold uppercase tracking-wide text-gold">Something failed</p>
      <h1 className="mt-2 text-4xl">This page could not be completed.</h1>
      <p className="mt-3 text-muted">
        The worksheet hit a server error before it could finish. Retry the last action, or read what that failure means.
      </p>
      {error.digest ? <p className="mt-2 text-sm text-muted">Reference {error.digest}</p> : null}
      <div className="mt-6 flex flex-wrap gap-3">
        <button className="btn" type="button" onClick={() => reset()}>Try again</button>
        <Link className="btn-ghost" href="/server-error">About this error</Link>
        <Link className="btn-ghost" href="/">Home</Link>
      </div>
    </div>
  );
}
