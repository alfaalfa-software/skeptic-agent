// Shared by the "Stamp" button and the autonomous scan.
import { analyzeToken } from "./analyze.ts";
import { explorerTx, readReceipts, stampVerdict } from "./solana.ts";
import { saveReport } from "./store.ts";
import type { Report } from "./types.ts";

export const MINT_RE = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

export type StampResult = {
  mint: string;
  score: number;
  hash: string;
  signature: string;
  explorer: string;
  reused: boolean;
  report?: Report;
};

/** Stamps a fresh verdict unless the same mint was stamped within `minGapMinutes`. */
export async function stampMint(mint: string, minGapMinutes = 30): Promise<StampResult> {
  const recent = (await readReceipts(100)).find(
    (r) => r.mint === mint && r.time && Date.now() - Date.parse(r.time) < minGapMinutes * 60_000
  );
  if (recent) {
    return { mint, score: recent.score, hash: recent.hash, signature: recent.signature, explorer: explorerTx(recent.signature), reused: true };
  }
  const report = await analyzeToken(mint);
  saveReport(report);
  const signature = await stampVerdict({ mint, score: report.score, priceUsd: report.priceUsd, hash: report.hash });
  return { mint, score: report.score, hash: report.hash, signature, explorer: explorerTx(signature), reused: false, report };
}
