import Link from "next/link";
import { bandClass, Cited, GtAttribution, TokenImg } from "@/components/Bits";
import StampButton from "@/components/StampButton";
import { analyzeToken } from "@/lib/analyze.ts";
import { citeDetail } from "@/lib/narrate.ts";
import { pct, shortAddr, usd } from "@/lib/format.ts";
import { CLUSTER } from "@/lib/solana.ts";
import { MINT_RE } from "@/lib/stamping.ts";
import type { Report } from "@/lib/types.ts";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const RULES: [string, string, string][] = [
  ["Honeypot", "is_honeypot = yes", "+40"],
  ["Can print more", "mint authority not revoked", "+15"],
  ["Can freeze your tokens", "freeze authority not revoked", "+15"],
  ["Concentrated", "top 10 hold over 30% (+15), over 50% (+25)", "up to +25"],
  ["Dev bag", "developer holds over 5%", "+10"],
  ["Thin exit", "liquidity under 2% of FDV, or under $100k", "+15"],
  ["Vertical", "24h price change over 200%", "+10"],
  ["Sellers winning", "sells exceed buys over both 1h and 6h", "+10"],
  ["Brand new", "main pool under 72 hours old", "+10"],
  ["Low trust", "GT Score under 40", "+10"],
  ["Exit liquidity (Analyst)", "top 10 traders' realized PnL over 50% of pool liquidity", "+20"],
  ["Paper-rich whales (Analyst)", "top-40 holders up over 5x hold over 20% of supply", "+10"],
];

export default async function TokenPage({
  params,
  searchParams,
}: {
  params: Promise<{ mint: string }>;
  searchParams: Promise<{ tamper?: string }>;
}) {
  const { mint } = await params;
  const { tamper } = await searchParams;
  if (!MINT_RE.test(mint)) return <div className="err" style={{ marginTop: 40 }}>That is not a Solana mint address.</div>;

  let r: Report;
  try {
    r = await analyzeToken(mint, { tamper: tamper === "1" });
  } catch (e) {
    return <div className="err" style={{ marginTop: 40 }}>Could not analyze this token: {(e as Error).message}</div>;
  }

  return (
    <>
      <div className="tok">
        <TokenImg src={r.imageUrl} />
        <div>
          <h1>
            {r.name} <span style={{ color: "var(--muted)", fontWeight: 400 }}>{r.symbol}</span>
          </h1>
          <div className="mono">{r.mint}</div>
        </div>
      </div>

      <section className="verdict">
        <div>
          <h2>{r.headline}</h2>
          <p className="bear">
            <Cited text={r.narrative.text} />
          </p>
          <div style={{ marginTop: 20 }}>
            <StampButton mint={r.mint} cluster={CLUSTER} />
          </div>
        </div>
        <div className="dial">
          <div className={`big ${bandClass(r.band).replace("s-", "")}`} style={{ color: `var(--${bandClass(r.band).slice(2)})` }}>
            {r.score}
          </div>
          <div className="of">/ 100 skeptic score</div>
          <div className="stamp" style={{ color: `var(--${bandClass(r.band).slice(2)})` }}>
            {r.band}
          </div>
        </div>
      </section>

      <div className="sec">
        <h2>Red flags</h2>
        <GtAttribution />
      </div>
      <div className="card">
        {r.flags.length === 0 && <p className="note">No rule fired. I couldn&apos;t build a strong bear case, which is not a buy signal.</p>}
        {r.flags.map((f) => (
          <div className="flag" key={f.key}>
            <div className="pts">+{f.points}</div>
            <div>
              <b>{f.title}</b>
              <p>
                <Cited text={citeDetail(f.detail, f.evidence)} />
              </p>
              <small>Rule: {f.threshold}</small>
            </div>
          </div>
        ))}
      </div>

      <div className="grid2" style={{ marginTop: 18 }}>
        <div className="card">
          <h3>What would change my mind</h3>
          {r.changeMyMind.length ? (
            <ul className="plain">
              {r.changeMyMind.map((c) => (
                <li key={c}>{c}</li>
              ))}
            </ul>
          ) : (
            <p className="note">Nothing to change: no flag fired.</p>
          )}
        </div>
        <div className="card">
          <h3>Weakest part of this bear case</h3>
          <p style={{ margin: 0 }}>
            <Cited text={r.weakestPoint} />
          </p>
        </div>
      </div>

      <WhoIsSelling r={r} />

      <div className="sec">
        <h2>Grounding check</h2>
        <span className="attr">The score is computed by code. Text may only use numbers from the evidence below.</span>
      </div>
      <div className="card">
        <p style={{ marginTop: 0 }}>
          Bear case written by{" "}
          <b>{r.narrative.source === "llm" ? "Claude, then checked by the validator" : "the template built from the flags"}</b>.{" "}
          {r.narrative.validation?.ok ? (
            <span className="ok">Validator: every number traces to fetched evidence.</span>
          ) : r.narrative.rejectedLlmText ? (
            <span className="bad">Validator rejected the draft and fell back to the template.</span>
          ) : null}
        </p>
        {r.narrative.rejectedLlmText && (
          <>
            <div className="rejected">
              <b>Rejected draft:</b> {r.narrative.rejectedLlmText}
            </div>
            <ul className="plain note">
              {r.narrative.validation?.problems.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
          </>
        )}
        <p className="note" style={{ marginBottom: 0 }}>
          {tamper === "1" ? (
            <Link href={`/token/${r.mint}`}>Back to the normal report</Link>
          ) : (
            <>
              Demo: <Link href={`/token/${r.mint}?tamper=1`}>plant a fake number in the draft</Link> and watch the validator reject it.
            </>
          )}{" "}
          · <a href={`/api/token/${r.mint}`}>Evidence and report as JSON</a> · report sha256 <code>{r.hash.slice(0, 16)}…</code>
        </p>
      </div>

      <div className="sec">
        <h2>Evidence</h2>
        <GtAttribution />
      </div>
      <div className="card" style={{ padding: 8, overflowX: "auto" }}>
        <table className="t">
          <thead>
            <tr>
              <th>Id</th>
              <th>What</th>
              <th className="r">Value</th>
              <th>Source endpoint</th>
            </tr>
          </thead>
          <tbody>
            {r.evidence.map((e) => (
              <tr key={e.id} id={e.id}>
                <td className="mono">{e.id}</td>
                <td>{e.label}</td>
                <td className="r mono">{e.display}</td>
                <td className="ep">
                  {e.endpoint}
                  <br />
                  fetched {e.fetched_at}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="sec">
        <h2>Scoring rules (heuristics, not facts)</h2>
      </div>
      <div className="card" style={{ padding: 8 }}>
        <table className="t">
          <tbody>
            {RULES.map(([n, c, p]) => (
              <tr key={n}>
                <td>{n}</td>
                <td className="note">{c}</td>
                <td className="r mono">{p}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="note" style={{ margin: "8px 8px 4px" }}>Capped at 100. 0 to 29 mild doubts, 30 to 59 serious doubts, 60+ stay away.</p>
      </div>
    </>
  );
}

function WhoIsSelling({ r }: { r: Report }) {
  const w = r.whoIsSelling;
  return (
    <>
      <div className="sec">
        <h2>Who&apos;s selling to you</h2>
        <GtAttribution />
      </div>
      {!w.available ? (
        <div className="card note">{w.note ?? "Top holders and traders are unavailable for this token."}</div>
      ) : (
        <div className="grid2">
          <div className="card" style={{ overflowX: "auto" }}>
            <h3>Already took profit (top traders by realized PnL)</h3>
            {w.traders.length ? (
              <table className="t">
                <thead>
                  <tr>
                    <th>Wallet</th>
                    <th className="r">Realized</th>
                    <th className="r">Sold</th>
                  </tr>
                </thead>
                <tbody>
                  {w.traders.map((t) => (
                    <tr key={t.address}>
                      <td className="mono">
                        <a href={t.explorerUrl} target="_blank" rel="noreferrer">
                          {t.label ?? shortAddr(t.address)}
                        </a>
                      </td>
                      <td className="r mono">{usd(t.realizedPnlUsd)}</td>
                      <td className="r mono">{usd(t.totalSellUsd)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <p className="note">{w.note}</p>
            )}
          </div>
          <div className="card" style={{ overflowX: "auto" }}>
            <h3>Sitting on gains (top holders)</h3>
            {w.holders.length ? (
              <table className="t">
                <thead>
                  <tr>
                    <th>Wallet</th>
                    <th className="r">Supply</th>
                    <th className="r">Unrealized</th>
                  </tr>
                </thead>
                <tbody>
                  {w.holders.map((h) => (
                    <tr key={h.address}>
                      <td className="mono">
                        <a href={h.explorerUrl} target="_blank" rel="noreferrer">
                          {h.label ?? shortAddr(h.address)}
                        </a>
                      </td>
                      <td className="r mono">{pct(h.percentage, 2)}</td>
                      <td className="r mono">
                        {h.unrealizedPnlUsd === null ? "n/a" : `${usd(h.unrealizedPnlUsd)} (${pct(h.unrealizedPnlPct, 0)})`}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <p className="note">{w.note}</p>
            )}
          </div>
        </div>
      )}
    </>
  );
}
