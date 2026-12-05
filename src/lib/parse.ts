import { MAX_CENTS } from "./money";

export function parseDollarsToCents(input: string) {
  const cleaned = input.trim().replace(/\$/g, "").replace(/,/g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null;
  const [dollars, fraction = ""] = cleaned.split(".");
  if (dollars.length > 8) return null;
  const cents = Number(dollars) * 100 + Number(fraction.padEnd(2, "0"));
  if (!Number.isSafeInteger(cents) || cents > MAX_CENTS) return null;
  return cents;
}

export function parsePercentToBps(input: string) {
  const cleaned = input.trim().replace(/%$/, "");
  if (cleaned === "") return 0;
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null;
  const [whole, fraction = ""] = cleaned.split(".");
  const bps = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  if (!Number.isInteger(bps) || bps < 0 || bps > 10_000) return null;
  return bps;
}

export function parseBpsInteger(input: string) {
  const cleaned = input.trim();
  if (!/^\d+$/.test(cleaned)) return null;
  const value = Number(cleaned);
  if (!Number.isInteger(value) || value < 0 || value > 10_000) return null;
  return value;
}

export function parsePage(value: string | undefined) {
  const page = Number(value || "1");
  if (!Number.isInteger(page) || page < 1 || page > 10000) return 1;
  return page;
}

export function slugify(input: string) {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

export function validatePassword(password: string) {
  if (password.length < 8 || password.length > 72) return "Use 8 to 72 characters.";
  if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
    return "Include at least one letter and one number.";
  }
  return null;
}
