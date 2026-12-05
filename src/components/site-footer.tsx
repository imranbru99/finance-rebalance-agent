import Link from "next/link";

export function SiteFooter({ company, supportEmail }: { company: string; supportEmail: string }) {
  return (
    <footer className="mt-16 border-t">
      <div className="mx-auto grid max-w-6xl gap-6 px-4 py-10 sm:grid-cols-3">
        <div>
          <p className="font-serif text-2xl">{company}</p>
          <p className="mt-2 text-sm text-muted">
            A worksheet for target mixes in basis points and holding values in cents. Not a broker. Not investment advice.
          </p>
        </div>
        <div>
          <p className="font-semibold">Product</p>
          <ul className="mt-2 space-y-1 text-sm">
            <li><Link href="/worksheet">Public worksheet</Link></li>
            <li><Link href="/features">How drift is calculated</Link></li>
            <li><Link href="/pricing">Plan labels</Link></li>
            <li><Link href="/blog">Journal</Link></li>
          </ul>
        </div>
        <div>
          <p className="font-semibold">Policies</p>
          <ul className="mt-2 space-y-1 text-sm">
            <li><Link href="/disclaimer">Disclaimer</Link></li>
            <li><Link href="/privacy">Privacy</Link></li>
            <li><Link href="/terms">Terms</Link></li>
            <li><Link href="/about">About</Link></li>
            <li><a href={`mailto:${supportEmail}`}>{supportEmail}</a></li>
          </ul>
        </div>
      </div>
    </footer>
  );
}
