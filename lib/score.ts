// The bear-case score is computed here, by code, never by the LLM.
// Every flag points to the evidence ids it was computed from.
import type { Band, Evidence, Facts, Flag } from "./types.ts";

type Lookup = (key: string) => Evidence | undefined;

export function scoreFacts(f: Facts, ev: Lookup): { flags: Flag[]; score: number; band: Band } {
  const flags: Flag[] = [];
  const ids = (...keys: string[]) => keys.map((k) => ev(k)?.id).filter((x): x is string => !!x);
  const d = (key: string) => ev(key)?.display ?? "n/a";

  if (f.isHoneypot === "yes") {
    flags.push({
      key: "honeypot",
      title: "Flagged as a honeypot",
      detail: `GeckoTerminal marks this token as a honeypot (is_honeypot = ${d("is_honeypot")}). You may not be able to sell.`,
      points: 40,
      threshold: "is_honeypot = yes",
      evidence: ids("is_honeypot"),
      changeMyMind: "is_honeypot changes to no",
    });
  }

  if (f.mintAuthority === "yes") {
    flags.push({
      key: "mint_authority",
      title: "Someone can print more",
      detail: "The mint authority is still active, so new supply can be created and sold into you.",
      points: 15,
      threshold: "mint authority not revoked",
      evidence: ids("mint_authority"),
      changeMyMind: "mint authority revoked",
    });
  }

  if (f.freezeAuthority === "yes") {
    flags.push({
      key: "freeze_authority",
      title: "Someone can freeze your tokens",
      detail: "The freeze authority is still active, so token accounts can be frozen.",
      points: 15,
      threshold: "freeze authority not revoked",
      evidence: ids("freeze_authority"),
      changeMyMind: "freeze authority revoked",
    });
  }

  if (f.top10Pct !== null && f.top10Pct > 30) {
    const big = f.top10Pct > 50;
    flags.push({
      key: "concentration",
      title: "Supply is concentrated",
      detail: `The top 10 holders own ${d("top10_pct")} of supply.`,
      points: big ? 25 : 15,
      threshold: "top 10 hold over 30% (+15), over 50% (+25)",
      evidence: ids("top10_pct"),
      changeMyMind: "top 10 holders' share falls under 30%",
    });
  }

  if (f.devPct !== null && f.devPct > 5) {
    flags.push({
      key: "dev_bag",
      title: "The developer still holds a bag",
      detail: `The developer wallet holds ${d("dev_pct")} of supply.`,
      points: 10,
      threshold: "developer holds over 5%",
      evidence: ids("dev_pct"),
      changeMyMind: "developer holding falls under 5%",
    });
  }

  if (f.reserveUsd !== null) {
    const ratio = f.fdvUsd ? (f.reserveUsd / f.fdvUsd) * 100 : null;
    const thinAbs = f.reserveUsd < 100_000;
    const thinRel = ratio !== null && ratio < 2;
    if (thinAbs || thinRel) {
      flags.push({
        key: "thin_exit",
        title: "The exit door is narrow",
        detail: thinRel
          ? `Pool liquidity is ${d("reserve_usd")} against an FDV of ${d("fdv_usd")}, only ${d("liq_fdv_pct")} of valuation.`
          : `Pool liquidity is only ${d("reserve_usd")}.`,
        points: 15,
        threshold: "liquidity under 2% of FDV, or under $100k",
        evidence: ids("reserve_usd", "fdv_usd", "liq_fdv_pct"),
        changeMyMind: "liquidity above $100k and above 2% of FDV",
      });
    }
  }

  if (f.priceChange24hPct !== null && f.priceChange24hPct > 200) {
    flags.push({
      key: "vertical",
      title: "The chart went vertical",
      detail: `Price is up ${d("price_change_24h")} in 24 hours. Late buyers fund early sellers.`,
      points: 10,
      threshold: "24h price change over 200%",
      evidence: ids("price_change_24h"),
      changeMyMind: "24h change cools below 200% while price holds",
    });
  }

  if (
    f.buys1h !== null && f.sells1h !== null && f.buys6h !== null && f.sells6h !== null &&
    f.sells1h > f.buys1h && f.sells6h > f.buys6h
  ) {
    flags.push({
      key: "sellers_winning",
      title: "Sellers are winning",
      detail: `Sells outnumber buys in the last hour (${d("sells_1h")} vs ${d("buys_1h")}) and the last 6 hours (${d("sells_6h")} vs ${d("buys_6h")}).`,
      points: 10,
      threshold: "sells exceed buys over both 1h and 6h",
      evidence: ids("sells_1h", "buys_1h", "sells_6h", "buys_6h"),
      changeMyMind: "buys outnumber sells over 1h and 6h",
    });
  }

  if (f.poolAgeHours !== null && f.poolAgeHours < 72) {
    flags.push({
      key: "brand_new",
      title: "Brand new pool",
      detail: `The main pool is ${d("pool_age_hours")} old. There is no track record.`,
      points: 10,
      threshold: "pool under 72 hours old",
      evidence: ids("pool_age_hours"),
      changeMyMind: "pool survives past 72 hours with liquidity intact",
    });
  }

  if (f.gtScore !== null && f.gtScore < 40) {
    flags.push({
      key: "low_trust",
      title: "Low GeckoTerminal trust score",
      detail: `GT Score is ${d("gt_score")} out of 100.`,
      points: 10,
      threshold: "GT Score under 40",
      evidence: ids("gt_score"),
      changeMyMind: "GT Score rises above 40",
    });
  }

  if (f.tradersRealizedTop10Usd !== null && f.reserveUsd !== null && f.reserveUsd > 0 &&
      f.tradersRealizedTop10Usd > 0.5 * f.reserveUsd) {
    flags.push({
      key: "exit_liquidity",
      title: "You may be exit liquidity",
      detail: `The top 10 traders already realized ${d("traders_realized_top10")} in profit, against ${d("reserve_usd")} of pool liquidity.`,
      points: 20,
      threshold: "top 10 traders' realized PnL over 50% of current liquidity",
      evidence: ids("traders_realized_top10", "reserve_usd"),
      changeMyMind: "realized profits of top traders fall below half of pool liquidity",
    });
  }

  if (f.paperRichWhalesPct !== null && f.paperRichWhalesPct > 20) {
    flags.push({
      key: "paper_rich_whales",
      title: "Whales sitting on big paper gains",
      detail: `Top holders up more than 5x on paper hold ${d("paper_rich_whales_pct")} of supply.`,
      points: 10,
      threshold: "holders with over 5x unrealized gain hold over 20%",
      evidence: ids("paper_rich_whales_pct"),
      changeMyMind: "holders with over 5x gains drop below 20% of supply",
    });
  }

  flags.sort((a, b) => b.points - a.points);
  const score = Math.min(100, flags.reduce((s, fl) => s + fl.points, 0));
  return { flags, score, band: bandFor(score) };
}

export function bandFor(score: number): Band {
  if (score >= 60) return "Stay away";
  if (score >= 30) return "Serious doubts";
  return "Mild doubts";
}
