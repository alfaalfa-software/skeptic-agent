import { test } from "node:test";
import assert from "node:assert/strict";
import { scoreFacts, bandFor } from "../lib/score.ts";
import type { Evidence, Facts } from "../lib/types.ts";

const base: Facts = {
  isHoneypot: "no", mintAuthority: "no", freezeAuthority: "no", top10Pct: 18, devPct: 0.03,
  reserveUsd: 500_000, fdvUsd: 3_000_000, priceChange24hPct: 40, buys1h: 100, sells1h: 90,
  buys6h: 1000, sells6h: 900, poolAgeHours: 200, gtScore: 80, tradersRealizedTop10Usd: null, paperRichWhalesPct: null,
};
const ev = (k: string): Evidence => ({ id: `E_${k}`, key: k, label: k, value: 1, display: "1", endpoint: "/x", fetched_at: "t" });

test("clean token scores 0 and is mild doubts", () => {
  const r = scoreFacts(base, ev);
  assert.equal(r.score, 0);
  assert.equal(r.band, "Mild doubts");
});

test("rug-shaped token is capped at 100 and says stay away", () => {
  const r = scoreFacts({ ...base, isHoneypot: "yes", mintAuthority: "yes", freezeAuthority: "yes", top10Pct: 70, devPct: 12,
    reserveUsd: 20_000, priceChange24hPct: 900, poolAgeHours: 5, gtScore: 10 }, ev);
  assert.equal(r.score, 100);
  assert.equal(r.band, "Stay away");
  assert.equal(r.flags[0].key, "honeypot");
  for (const f of r.flags) assert.ok(f.evidence.length > 0, `${f.key} cites evidence`);
});

test("concentration tiers and thin exit by ratio", () => {
  assert.equal(scoreFacts({ ...base, top10Pct: 35 }, ev).score, 15);
  assert.equal(scoreFacts({ ...base, top10Pct: 55 }, ev).score, 25);
  assert.equal(scoreFacts({ ...base, reserveUsd: 200_000, fdvUsd: 50_000_000 }, ev).score, 15);
});

test("sellers winning needs both windows; exit liquidity uses realized PnL vs liquidity", () => {
  assert.equal(scoreFacts({ ...base, sells1h: 200 }, ev).score, 0);
  assert.equal(scoreFacts({ ...base, sells1h: 200, sells6h: 2000 }, ev).score, 10);
  assert.equal(scoreFacts({ ...base, tradersRealizedTop10Usd: 300_000 }, ev).score, 20);
});

test("bands", () => {
  assert.equal(bandFor(29), "Mild doubts");
  assert.equal(bandFor(30), "Serious doubts");
  assert.equal(bandFor(60), "Stay away");
});
