// Number formatting used by evidence display strings, flags, the narrative and the UI.
// The validator only accepts numbers that appear in these display strings.

export function num(v: unknown): number | null {
  if (v === null || v === undefined || v === "") return null;
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : null;
}

export function usd(n: number | null): string {
  if (n === null) return "n/a";
  const abs = Math.abs(n);
  const sign = n < 0 ? "-" : "";
  if (abs >= 1e9) return `${sign}$${(abs / 1e9).toFixed(2)}B`;
  if (abs >= 1e6) return `${sign}$${(abs / 1e6).toFixed(2)}M`;
  if (abs >= 1e3) return `${sign}$${(abs / 1e3).toFixed(1)}k`;
  return `${sign}$${abs.toFixed(0)}`;
}

export function price(n: number | null): string {
  if (n === null) return "n/a";
  if (n >= 1) return `$${n.toFixed(4)}`;
  return `$${n.toPrecision(4)}`;
}

export function pct(n: number | null, digits = 1): string {
  if (n === null) return "n/a";
  return `${n.toFixed(digits)}%`;
}

export function int(n: number | null): string {
  if (n === null) return "n/a";
  return Math.round(n).toLocaleString("en-US");
}

export function hours(n: number | null): string {
  if (n === null) return "n/a";
  if (n < 48) return `${n.toFixed(1)} hours`;
  return `${(n / 24).toFixed(1)} days`;
}

export function shortAddr(a: string): string {
  return a.length > 10 ? `${a.slice(0, 4)}…${a.slice(-4)}` : a;
}
