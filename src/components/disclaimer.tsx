import Link from "next/link";
import { DISCLAIMER } from "@/lib/site";

export function Disclaimer({ compact = false }: { compact?: boolean }) {
  if (compact) {
    return (
      <p className="text-sm text-muted">
        Worksheet only. No brokerage connection, no market data, and no security recommendation.{" "}
        <Link href="/disclaimer">Read the disclaimer</Link>.
      </p>
    );
  }
  return (
    <aside className="alert alert-warn" role="note">
      <strong>Worksheet, not advice. </strong>
      {DISCLAIMER}{" "}
      <Link href="/disclaimer">Full disclaimer</Link>.
    </aside>
  );
}
