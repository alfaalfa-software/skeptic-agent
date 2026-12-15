import Link from "next/link";
import { GtAttribution } from "@/components/Bits";
import { cg, endpoints } from "@/lib/coingecko.ts";
import { num, pct, price, shortAddr } from "@/lib/format.ts";
import { bandFor } from "@/lib/score.ts";
import { loadReport } from "@/lib/store.ts";
import { agentAddress, agentBalanceSol, CLUSTER, explorerAddress, explorerTx, readReceipts } from "@/lib/solana.ts";

export const dynamic = "force-dynamic";

export default async function Receipts() {
  const addr = agentAddress();
  let receipts: Awaited<ReturnType<typeof readReceipts>> = [];
  let chainErr: string | null = null;
  try {
    receipts = await readReceipts(200);
  } catch (e) {
    chainErr = (e as Error).message;
  }

  const mints = [...new Set(receipts.map((r) => r.mint))].slice(0, 100);
  let now: Record<string, string> = {};
  let priceSrc: { endpoint: string; fetchedAt: string } | null = null;
  if (mints.length) {
    try {
      const p = await cg(endpoints.prices(mints), 60_000);
      now = p.data?.data?.attributes?.token_prices ?? {};
      priceSrc = p;
    } catch {
      /* prices optional */
    }
  }
  const balance = await agentBalanceSol();

  const rows = receipts.map((r) => {
    const cur = num(now[r.mint]);
    const change = r.priceUsd && cur !== null ? ((cur - r.priceUsd) / r.priceUsd) * 100 : null;
    return { ...r, cur, change, band: bandFor(r.score), symbol: loadReport(r.hash)?.symbol ?? null };
  });
  const warned = rows.filter((r) => r.score >= 30 && r.change !== null);
  const fell = warned.filter((r) => (r.change ?? 0) < 0).length;

  return (
    <>
      <section className="hero" style={{ paddingBottom: 8 }}>
        <h1>Receipts</h1>
        <p>
          Every verdict Skeptic stamped, read straight back from Solana {CLUSTER}. Nothing here comes from a database: each row is a
          Memo transaction sent by the agent&apos;s wallet, holding the token, the score, the price at the call and the sha256 of the full
          report.
        </p>
        {addr && (
          <p className="note" style={{ marginTop: 10 }}>
            Agent wallet:{" "}
            <a href={explorerAddress(addr)} target="_blank" rel="noreferrer" className="mono">
              {addr}
            </a>
            {balance !== null && ` · balance ${balance.toFixed(4)} SOL (${CLUSTER})`}
          </p>
        )}
      </section>

      {chainErr && <div className="err">Could not read from Solana: {chainErr}</div>}

      {warned.length > 0 && (
        <div className="card" style={{ marginTop: 18 }}>
          Of {warned.length} calls with serious doubts or worse that have a current price, <b>{fell}</b> are below the price at the
          call. This is a scoreboard, not a backtest: it is small and early.
        </div>
      )}

      <div className="sec">
        <h2>Stamped calls ({rows.length})</h2>
        {priceSrc && <GtAttribution />}
      </div>
      {rows.length === 0 ? (
        <div className="card note">No stamps yet. Open a token and press “Stamp this verdict onchain”, or run the autonomous scan.</div>
      ) : (
        <div className="card" style={{ padding: 8, overflowX: "auto" }}>
          <table className="t">
            <thead>
              <tr>
                <th>When (UTC)</th>
                <th>Token</th>
                <th className="r">Score</th>
                <th className="r">Price at call</th>
                <th className="r">Now</th>
                <th className="r">Since call</th>
                <th>Proof</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.signature}>
                  <td className="mono">{r.time ? r.time.slice(0, 16).replace("T", " ") : "?"}</td>
                  <td className="mono">
                    <Link href={`/token/${r.mint}`}>{r.symbol ?? shortAddr(r.mint)}</Link>
                  </td>
                  <td className="r mono">
                    {r.score} <span className="note">{r.band}</span>
                  </td>
                  <td className="r mono">{price(r.priceUsd)}</td>
                  <td className="r mono">{price(r.cur)}</td>
                  <td className={`r mono ${r.change === null ? "" : r.change < 0 ? "ok" : "bad"}`}>
                    {r.change === null ? "n/a" : `${r.change > 0 ? "+" : ""}${pct(r.change)}`}
                  </td>
                  <td className="mono">
                    <a href={explorerTx(r.signature)} target="_blank" rel="noreferrer">
                      memo
                    </a>{" "}
                    ·{" "}
                    <a href={`/api/report/${r.hash}`} target="_blank" rel="noreferrer">
                      report
                    </a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="note">
        “Since call” is green when the price fell after a skeptical call. To verify a report, download it and compare its sha256 with
        the hash in the memo.
      </p>
    </>
  );
}
