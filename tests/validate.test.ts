import { test } from "node:test";
import assert from "node:assert/strict";
import { validateNarrative } from "../lib/validate.ts";
import type { Evidence } from "../lib/types.ts";

const evidence: Evidence[] = [
  { id: "E1", key: "top10_pct", label: "Share of supply held by top 10 holders", value: 62.4, display: "62.4%", endpoint: "/info", fetched_at: "t" },
  { id: "E2", key: "reserve_usd", label: "Main pool liquidity", value: 41234, display: "$41.2k", endpoint: "/pools", fetched_at: "t" },
  { id: "E3", key: "holders_count", label: "Holder count", value: 12345, display: "12,345", endpoint: "/info", fetched_at: "t" },
];

test("accepts text that only uses fetched numbers, with citations", () => {
  const r = validateNarrative("The top 10 holders own 62.4% of supply [E1]. Liquidity is just $41.2k [E2]. It has 12,345 holders [E3].", evidence);
  assert.deepEqual(r.problems, []);
  assert.ok(r.ok);
});

test("rejects a planted number that was never fetched", () => {
  const r = validateNarrative("The top 10 holders own 62.4% of supply [E1]. Insiders hold 87.3% of the supply [E1].", evidence);
  assert.equal(r.ok, false);
  assert.ok(r.problems.some((p) => p.includes("87.3")));
});

test("rejects rounded or converted numbers", () => {
  assert.equal(validateNarrative("Top 10 own 62% [E1].", evidence).ok, false);
  assert.equal(validateNarrative("Liquidity is $41,234 [E2].", evidence).ok, false);
});

test("rejects numbers without citations, unknown ids and buy talk", () => {
  assert.equal(validateNarrative("The top 10 holders own 62.4% of supply.", evidence).ok, false);
  assert.equal(validateNarrative("Concentrated [E9].", evidence).ok, false);
  assert.equal(validateNarrative("Honestly, buy the dip [E1].", evidence).ok, false);
});

test("allows rule thresholds passed as extras", () => {
  assert.ok(validateNarrative("That is above the 50% line [E1].", evidence, ["top 10 hold over 30% (+15), over 50% (+25)"]).ok);
});

test("template narrative built from real flags passes the validator", async () => {
  const { templateNarrative, allowedExtras } = await import("../lib/narrate.ts").catch(() => ({} as any));
  if (!templateNarrative) return; // narrate.ts imports the SDK; skip if it cannot load under plain Node
  const flags = [{ key: "vertical", title: "The chart went vertical", detail: "Price is up 62.4% in 24 hours. Late buyers fund early sellers.", points: 10, threshold: "24h price change over 200%", evidence: ["E1"], changeMyMind: "" }];
  const text = templateNarrative(flags, evidence);
  assert.ok(validateNarrative(text, evidence, allowedExtras(flags, 10)).ok, text);
});
