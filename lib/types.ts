// Shared types. No runtime imports here so tests can load modules with Node's type stripping.

export type Evidence = {
  id: string; // "E1", "E2", ...
  key: string; // machine key, e.g. "top10_pct"
  label: string; // human label
  value: number | string | boolean | null;
  display: string; // exactly how the number is written in the UI and narrative
  unit?: string;
  endpoint: string; // CoinGecko endpoint it came from (or "computed from E1, E2")
  fetched_at: string;
};

export type Facts = {
  isHoneypot: string | null; // "yes" | "no" | "unknown"
  mintAuthority: string | null; // "yes" | "no"
  freezeAuthority: string | null;
  top10Pct: number | null;
  devPct: number | null;
  reserveUsd: number | null;
  fdvUsd: number | null;
  priceChange24hPct: number | null;
  buys1h: number | null;
  sells1h: number | null;
  buys6h: number | null;
  sells6h: number | null;
  poolAgeHours: number | null;
  gtScore: number | null;
  tradersRealizedTop10Usd: number | null; // null when the Analyst endpoint is unavailable
  paperRichWhalesPct: number | null; // % of supply held by top holders with >5x unrealized gain
};

export type Flag = {
  key: string;
  title: string;
  detail: string; // one line, uses evidence display strings
  points: number;
  threshold: string; // the rule, shown in the UI
  evidence: string[]; // evidence ids
  changeMyMind: string; // falsifiable condition that would remove this flag
};

export type Band = "Mild doubts" | "Serious doubts" | "Stay away";

export type Trader = {
  address: string;
  label: string | null;
  realizedPnlUsd: number | null;
  totalSellUsd: number | null;
  explorerUrl: string;
};

export type Holder = {
  address: string;
  label: string | null;
  percentage: number | null;
  valueUsd: number | null;
  unrealizedPnlUsd: number | null;
  unrealizedPnlPct: number | null;
  explorerUrl: string;
};

export type Narrative = {
  source: "llm" | "template";
  text: string;
  validation: { ok: boolean; problems: string[] } | null;
  rejectedLlmText?: string; // kept when the validator rejected the LLM draft
};

export type Report = {
  version: "skeptic:v1";
  mint: string;
  name: string;
  symbol: string;
  imageUrl: string | null;
  poolAddress: string | null;
  priceUsd: number | null;
  generatedAt: string;
  score: number;
  band: Band;
  headline: string;
  flags: Flag[];
  evidence: Evidence[];
  narrative: Narrative;
  changeMyMind: string[];
  weakestPoint: string;
  whoIsSelling: {
    available: boolean;
    note: string | null;
    traders: Trader[];
    holders: Holder[];
  };
  hash: string; // sha256 of the canonical report (without this field)
};
