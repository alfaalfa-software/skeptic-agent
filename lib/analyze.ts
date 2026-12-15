// Pipeline: fetch from CoinGecko -> normalize into Evidence[] -> score -> narrate -> hash.
import crypto from "node:crypto";
import { cg, CoinGeckoError, endpoints, type Fetched } from "./coingecko.ts";
import { hours, int, num, pct, price, usd } from "./format.ts";
import { headlineFor, writeNarrative } from "./narrate.ts";
import { scoreFacts } from "./score.ts";
import type { Evidence, Facts, Holder, Report, Trader } from "./types.ts";

export async function analyzeToken(
  mint: string,
  opts: { tamper?: boolean; useLlm?: boolean } = {}
): Promise<Report> {
  const [info, pools, holders, traders] = await Promise.all([
    cg(endpoints.tokenInfo(mint)),
    cg(endpoints.tokenPools(mint)),
    optional(cg(endpoints.topHolders(mint))),
    optional(cg(endpoints.topTraders(mint))),
  ]);

  const a = info.data?.data?.attributes ?? {};
  const poolList: any[] = pools.data?.data ?? [];
  const pool = [...poolList].sort(
    (x, y) => (num(y.attributes?.reserve_in_usd) ?? 0) - (num(x.attributes?.reserve_in_usd) ?? 0)
  )[0];
  const pa = pool?.attributes ?? {};
  const isBase = pool?.relationships?.base_token?.data?.id === `solana_${mint}`;
  const priceUsd = num(isBase ? pa.base_token_price_usd : pa.quote_token_price_usd);

  const evidence: Evidence[] = [];
  const byKey = new Map<string, Evidence>();
  const add = (
    key: string,
    label: string,
    value: Evidence["value"],
    display: string,
    src: Fetched | { endpoint: string; fetchedAt: string },
    unit?: string
  ) => {
    if (value === null || value === undefined || display === "n/a") return;
    const e: Evidence = {
      id: `E${evidence.length + 1}`,
      key,
      label,
      value,
      display,
      unit,
      endpoint: src.endpoint,
      fetched_at: src.fetchedAt,
    };
    evidence.push(e);
    byKey.set(key, e);
  };

  // Token info (security + distribution)
  const top10 = num(a.holders?.distribution_percentage?.top_10);
  const devPct = num(a.developer_holding_percentage);
  const gtScore = num(a.gt_score);
  add("holders_count", "Holder count", num(a.holders?.count), int(num(a.holders?.count)), info);
  add("top10_pct", "Share of supply held by top 10 holders", top10, pct(top10), info, "%");
  add("mint_authority", "Mint authority active", a.mint_authority ?? null, String(a.mint_authority ?? "n/a"), info);
  add("freeze_authority", "Freeze authority active", a.freeze_authority ?? null, String(a.freeze_authority ?? "n/a"), info);
  add("is_honeypot", "Honeypot flag", a.is_honeypot ?? null, String(a.is_honeypot ?? "n/a"), info);
  add("dev_pct", "Developer holding", devPct, pct(devPct, 2), info, "%");
  add("gt_score", "GeckoTerminal trust score (GT Score)", gtScore, gtScore === null ? "n/a" : gtScore.toFixed(1), info);

  // Main pool (liquidity, flows, age)
  const reserve = num(pa.reserve_in_usd);
  const fdv = num(pa.fdv_usd);
  const ch24 = num(pa.price_change_percentage?.h24);
  const tx = pa.transactions ?? {};
  const created = pa.pool_created_at ? Date.parse(pa.pool_created_at) : NaN;
  const ageH = Number.isFinite(created) ? (Date.now() - created) / 3_600_000 : null;
  add("price_usd", "Price (USD)", priceUsd, price(priceUsd), pools, "USD");
  add("reserve_usd", "Main pool liquidity", reserve, usd(reserve), pools, "USD");
  add("fdv_usd", "Fully diluted valuation", fdv, usd(fdv), pools, "USD");
  if (reserve !== null && fdv) {
    const ratio = (reserve / fdv) * 100;
    add("liq_fdv_pct", "Liquidity as a share of FDV", ratio, pct(ratio, 2), {
      endpoint: `computed from ${byKey.get("reserve_usd")?.id} and ${byKey.get("fdv_usd")?.id}`,
      fetchedAt: pools.fetchedAt,
    }, "%");
  }
  add("price_change_24h", "Price change, 24h", ch24, pct(ch24), pools, "%");
  add("buys_1h", "Buys in the last 1h", num(tx.h1?.buys), int(num(tx.h1?.buys)), pools);
  add("sells_1h", "Sells in the last 1h", num(tx.h1?.sells), int(num(tx.h1?.sells)), pools);
  add("buys_6h", "Buys in the last 6h", num(tx.h6?.buys), int(num(tx.h6?.buys)), pools);
  add("sells_6h", "Sells in the last 6h", num(tx.h6?.sells), int(num(tx.h6?.sells)), pools);
  add("pool_age_hours", "Age of the main pool", ageH, hours(ageH), pools);

  // Analyst endpoints: who is selling to you
  let tradersOut: Trader[] = [];
  let holdersOut: Holder[] = [];
  let realizedTop10: number | null = null;
  let paperRich: number | null = null;
  const notes: string[] = [];

  if (traders.ok) {
    const list: any[] = traders.value.data?.data?.attributes?.traders ?? [];
    tradersOut = list.slice(0, 10).map((t) => ({
      address: t.address,
      label: t.label ?? t.name ?? null,
      realizedPnlUsd: num(t.realized_pnl_usd),
      totalSellUsd: num(t.total_sell_usd),
      explorerUrl: t.explorer_url,
    }));
    realizedTop10 = tradersOut.reduce((s, t) => s + Math.max(0, t.realizedPnlUsd ?? 0), 0);
    add("traders_realized_top10", "Realized profit of the top 10 traders", realizedTop10, usd(realizedTop10), traders.value, "USD");
  } else notes.push(`Top traders unavailable: ${traders.error}`);

  if (holders.ok) {
    const list: any[] = holders.value.data?.data?.attributes?.holders ?? [];
    holdersOut = list.map((h) => ({
      address: h.address,
      label: h.label ?? null,
      percentage: num(h.percentage),
      valueUsd: num(h.value),
      unrealizedPnlUsd: num(h.unrealized_pnl_usd),
      unrealizedPnlPct: num(h.unrealized_pnl_percentage),
      explorerUrl: h.explorer_url,
    }));
    paperRich = holdersOut
      .filter((h) => (h.unrealizedPnlPct ?? 0) > 400)
      .reduce((s, h) => s + (h.percentage ?? 0), 0);
    add("paper_rich_whales_pct", "Supply held by top-40 holders up more than 5x on paper", paperRich, pct(paperRich), holders.value, "%");
    const largest = holdersOut[0];
    if (largest) add("largest_holder_pct", "Largest single holder", largest.percentage, pct(largest.percentage, 2), holders.value, "%");
  } else notes.push(`Top holders unavailable: ${holders.error}`);

  const facts: Facts = {
    isHoneypot: a.is_honeypot ?? null,
    mintAuthority: a.mint_authority ?? null,
    freezeAuthority: a.freeze_authority ?? null,
    top10Pct: top10,
    devPct,
    reserveUsd: reserve,
    fdvUsd: fdv,
    priceChange24hPct: ch24,
    buys1h: num(tx.h1?.buys),
    sells1h: num(tx.h1?.sells),
    buys6h: num(tx.h6?.buys),
    sells6h: num(tx.h6?.sells),
    poolAgeHours: ageH,
    gtScore,
    tradersRealizedTop10Usd: realizedTop10,
    paperRichWhalesPct: paperRich,
  };

  const { flags, score, band } = scoreFacts(facts, (k) => byKey.get(k));
  const symbol = a.symbol ?? "this token";
  const narrative = await writeNarrative({ mint, symbol, score, band, flags, evidence, tamper: opts.tamper, useLlm: opts.useLlm ?? true });

  const report: Omit<Report, "hash"> = {
    version: "skeptic:v1",
    mint,
    name: a.name ?? mint,
    symbol,
    imageUrl: a.image?.small ?? a.image_url ?? null,
    poolAddress: pa.address ?? null,
    priceUsd,
    generatedAt: new Date().toISOString(),
    score,
    band,
    headline: headlineFor(band, symbol, flags),
    flags,
    evidence,
    narrative,
    changeMyMind: flags.map((f) => f.changeMyMind),
    weakestPoint: weakestPoint(facts, byKey),
    whoIsSelling: {
      available: traders.ok || holders.ok,
      note: notes.length ? notes.join(" ") : null,
      traders: tradersOut,
      holders: holdersOut.slice(0, 10),
    },
  };
  return { ...report, hash: hashReport(report) };
}

export function hashReport(report: Omit<Report, "hash">): string {
  return crypto.createHash("sha256").update(JSON.stringify(report)).digest("hex");
}

function weakestPoint(f: Facts, ev: Map<string, Evidence>): string {
  const c = (k: string) => (ev.get(k) ? `[${ev.get(k)!.id}]` : "");
  const d = (k: string) => ev.get(k)?.display ?? "";
  if (f.mintAuthority === "no" && f.freezeAuthority === "no")
    return `Mint and freeze authority are both revoked ${c("mint_authority")}${c("freeze_authority")}, so the two classic rug levers are off the table.`;
  if (f.top10Pct !== null && f.top10Pct <= 30)
    return `Supply is fairly spread out: the top 10 holders own ${d("top10_pct")} ${c("top10_pct")}.`;
  if (f.reserveUsd !== null && f.reserveUsd >= 1_000_000)
    return `Liquidity is real at ${d("reserve_usd")} ${c("reserve_usd")}, so exiting is not the main problem.`;
  if (f.gtScore !== null && f.gtScore >= 70)
    return `GeckoTerminal's own trust score is fairly high at ${d("gt_score")} ${c("gt_score")}.`;
  return "Every flag here is a heuristic about risk, not proof of bad intent. A token can trip all of them and still go up.";
}

type Optional<T> = { ok: true; value: T } | { ok: false; error: string };
async function optional<T>(p: Promise<T>): Promise<Optional<T>> {
  try {
    return { ok: true, value: await p };
  } catch (e) {
    const err = e as CoinGeckoError;
    const why =
      err.status === 401 || err.status === 403
        ? "needs a CoinGecko Analyst key"
        : err.status === 404 || err.status === 422
        ? "not supported for this token (only tokens created after 1 Sep 2023, no stablecoins or wSOL)"
        : err.message;
    return { ok: false, error: why };
  }
}
