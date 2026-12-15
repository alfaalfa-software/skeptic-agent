// CoinGecko API client (server only). The key is read from the environment and
// sent as a header; it never reaches the browser.
const PLAN = (process.env.COINGECKO_PLAN || "pro").toLowerCase() === "demo" ? "demo" : "pro";
const BASE = PLAN === "pro" ? "https://pro-api.coingecko.com/api/v3" : "https://api.coingecko.com/api/v3";
const HEADER = PLAN === "pro" ? "x-cg-pro-api-key" : "x-cg-demo-api-key";

export type Fetched<T = any> = { data: T; endpoint: string; fetchedAt: string };

const cache = new Map<string, { at: number; value: Fetched }>();
const inflight = new Map<string, Promise<Fetched>>();

export class CoinGeckoError extends Error {
  constructor(public status: number, public endpoint: string, message: string) {
    super(message);
  }
}

export function coingeckoPlan() {
  return PLAN;
}

export async function cg<T = any>(path: string, ttlMs = 120_000): Promise<Fetched<T>> {
  const key = process.env.COINGECKO_API_KEY;
  if (!key || key.startsWith("CG-your-key")) {
    throw new CoinGeckoError(0, path, "COINGECKO_API_KEY is not set. Add it to .env (see .env.example).");
  }
  const hit = cache.get(path);
  if (hit && Date.now() - hit.at < ttlMs) return hit.value as Fetched<T>;
  const pending = inflight.get(path);
  if (pending) return pending as Promise<Fetched<T>>;

  const p = (async () => {
    let lastErr: unknown;
    for (let attempt = 0; attempt < 3; attempt++) {
      const res = await fetch(BASE + path, {
        headers: { accept: "application/json", [HEADER]: key },
        cache: "no-store",
      });
      if (res.status === 429 || res.status >= 500) {
        lastErr = new CoinGeckoError(res.status, path, `CoinGecko ${res.status} on ${path}`);
        await new Promise((r) => setTimeout(r, 800 * (attempt + 1)));
        continue;
      }
      if (!res.ok) {
        const body = await res.text().catch(() => "");
        throw new CoinGeckoError(res.status, path, `CoinGecko ${res.status} on ${path}: ${body.slice(0, 200)}`);
      }
      const value: Fetched<T> = { data: await res.json(), endpoint: path, fetchedAt: new Date().toISOString() };
      cache.set(path, { at: Date.now(), value });
      return value;
    }
    throw lastErr;
  })();
  inflight.set(path, p);
  try {
    return await p;
  } finally {
    inflight.delete(path);
  }
}

export const endpoints = {
  trending: () => `/onchain/networks/solana/trending_pools?include=base_token&duration=24h`,
  tokenInfo: (mint: string) => `/onchain/networks/solana/tokens/${mint}/info`,
  tokenPools: (mint: string) => `/onchain/networks/solana/tokens/${mint}/pools`,
  topHolders: (mint: string) => `/onchain/networks/solana/tokens/${mint}/top_holders?holders=40&include_pnl_details=true`,
  topTraders: (mint: string) => `/onchain/networks/solana/tokens/${mint}/top_traders?traders=10&sort=realized_pnl_usd_desc`,
  prices: (mints: string[]) => `/onchain/simple/networks/solana/token_price/${mints.join(",")}`,
};
