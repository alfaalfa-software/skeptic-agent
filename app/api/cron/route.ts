// Autonomous mode: scan trending pools, write verdicts, stamp them on Solana.
// Call from Vercel Cron or `npm run scan`. Protected by CRON_SECRET when set.
import { stampMint } from "@/lib/stamping.ts";
import { trendingWithVerdicts } from "@/lib/trending.ts";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (secret && req.headers.get("authorization") !== `Bearer ${secret}`) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  const limit = Math.min(10, Number(new URL(req.url).searchParams.get("limit") ?? 5));
  const { rows } = await trendingWithVerdicts(limit);
  const results = [];
  for (const row of rows) {
    if (!row.report) {
      results.push({ mint: row.mint, error: row.error });
      continue;
    }
    try {
      const { report: _r, ...res } = await stampMint(row.mint, 6 * 60);
      results.push({ symbol: row.report.symbol, ...res });
    } catch (e) {
      results.push({ mint: row.mint, error: (e as Error).message });
    }
  }
  return Response.json({ ranAt: new Date().toISOString(), results });
}
