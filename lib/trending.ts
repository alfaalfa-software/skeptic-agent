// Today's hype: Solana trending pools from CoinGecko, each run through the full analysis.
import { analyzeToken } from "./analyze.ts";
import { cg, endpoints } from "./coingecko.ts";
import { num } from "./format.ts";
import type { Report } from "./types.ts";

const SKIP = new Set([
  "So11111111111111111111111111111111111111112", // wSOL
  "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v", // USDC
  "Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB", // USDT
]);

export type TrendingRow = {
  mint: string;
  poolName: string;
  priceChange24h: number | null;
  volume24h: number | null;
  report: Report | null;
  error: string | null;
};

export async function trendingWithVerdicts(limit = 10): Promise<{ rows: TrendingRow[]; fetchedAt: string; endpoint: string }> {
  const t = await cg(endpoints.trending(), 120_000);
  const seen = new Set<string>();
  const picks: { mint: string; pool: any }[] = [];
  for (const p of t.data?.data ?? []) {
    const mint = String(p.relationships?.base_token?.data?.id ?? "").replace(/^solana_/, "");
    if (!mint || SKIP.has(mint) || seen.has(mint)) continue;
    seen.add(mint);
    picks.push({ mint, pool: p });
    if (picks.length >= limit) break;
  }
  const rows = await mapLimit(picks, 4, async ({ mint, pool }) => {
    const a = pool.attributes ?? {};
    const base = {
      mint,
      poolName: a.name ?? mint,
      priceChange24h: num(a.price_change_percentage?.h24),
      volume24h: num(a.volume_usd?.h24),
    };
    try {
      return { ...base, report: await analyzeToken(mint, { useLlm: false }), error: null };
    } catch (e) {
      return { ...base, report: null, error: (e as Error).message };
    }
  });
  return { rows, fetchedAt: t.fetchedAt, endpoint: t.endpoint };
}

async function mapLimit<T, R>(items: T[], n: number, fn: (x: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let i = 0;
  await Promise.all(
    Array.from({ length: Math.min(n, items.length) }, async () => {
      while (i < items.length) {
        const idx = i++;
        out[idx] = await fn(items[idx]);
      }
    })
  );
  return out;
}
