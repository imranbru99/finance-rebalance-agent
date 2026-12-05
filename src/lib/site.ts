export const SITE_NAME = "Basis Desk";

export const SITE_DESCRIPTION =
  "Basis Desk is a personal finance worksheet. Enter target mixes in basis points and holding values in cents. The rebalancer measures drift and drafts class-level trade records. It does not connect to a broker or recommend a security.";

export const DISCLAIMER =
  "Basis Desk is a worksheet. It compares the values you type with a target mix you choose, measured in basis points. It does not connect to a brokerage, does not use market data, and does not tell you which security to buy or sell. Trade lines are records you can accept or dismiss. Nothing here is personalized investment, tax, or legal advice.";

export function siteUrl() {
  const raw = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3210";
  try {
    return new URL(raw);
  } catch {
    return new URL("http://localhost:3210");
  }
}

export function safeNext(value: FormDataEntryValue | string | null | undefined, fallback = "/desk") {
  const raw = typeof value === "string" ? value : "";
  if (!raw.startsWith("/") || raw.startsWith("//") || raw.includes("\\") || raw.includes("\n") || raw.includes("\r") || raw.includes("?")) {
    return fallback;
  }
  return raw;
}

export const PAGE_SIZE = 20;

export const CONTACT_TOPICS = ["Worksheet question", "Planning desk", "Press", "Privacy"] as const;

export const RUN_STATUS_LABEL: Record<string, string> = {
  proposed: "Proposed",
  accepted: "Accepted",
  dismissed: "Dismissed",
};

export const JOB_STATUS_LABEL: Record<string, string> = {
  pending: "Pending",
  running: "Running",
  completed: "Completed",
  failed: "Failed",
};
