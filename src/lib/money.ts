export const MAX_CENTS = 2_000_000_000;

export function formatMoney(cents: number) {
  const negative = cents < 0;
  const abs = Math.abs(Math.trunc(cents));
  const dollars = Math.floor(abs / 100);
  const remainder = abs % 100;
  const body = `${dollars.toLocaleString("en-US")}.${String(remainder).padStart(2, "0")}`;
  return negative ? `-$${body}` : `$${body}`;
}

export function formatMoneyPlain(cents: number) {
  const negative = cents < 0;
  const abs = Math.abs(Math.trunc(cents));
  const dollars = Math.floor(abs / 100);
  const remainder = abs % 100;
  const body = `${dollars}.${String(remainder).padStart(2, "0")}`;
  return negative ? `-${body}` : body;
}

export function dollarsToInput(cents: number) {
  return formatMoneyPlain(cents);
}

export function formatBps(bps: number) {
  const negative = bps < 0;
  const abs = Math.abs(Math.trunc(bps));
  const whole = Math.floor(abs / 100);
  const fraction = abs % 100;
  const body = fraction === 0 ? `${whole}%` : `${whole}.${String(fraction).padStart(2, "0")}%`;
  return negative ? `-${body}` : body;
}

export function formatDrift(bps: number) {
  const sign = bps > 0 ? "+" : "";
  return `${sign}${bps} bps`;
}

export function bpsToPercentInput(bps: number) {
  const negative = bps < 0;
  const abs = Math.abs(Math.trunc(bps));
  const whole = Math.floor(abs / 100);
  const fraction = abs % 100;
  const body = fraction === 0 ? String(whole) : `${whole}.${String(fraction).padStart(2, "0")}`;
  return negative ? `-${body}` : body;
}
