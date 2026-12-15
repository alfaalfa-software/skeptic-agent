import Link from "next/link";
import { Suspense } from "react";
import { bandClass, GtAttribution, TokenImg } from "@/components/Bits";
import MintSearch from "@/components/MintSearch";
import { pct, usd } from "@/lib/format.ts";
import { trendingWithVerdicts } from "@/lib/trending.ts";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export default function Home() {
  return (
    <>
      <section className="hero">
        <h1>
          Every crypto agent tells you what to buy. <em>This one only tells you why not.</em>
        </h1>
        <p>
          Skeptic reads what is trending on Solana and argues the bear case, using only numbers it fetched from CoinGecko.
          Every verdict is hashed and stamped on Solana, so its track record is public.
        </p>
        <MintSearch />
      </section>
      <div className="sec">
        <h2>Today&apos;s hype, argued against</h2>
        <GtAttribution />
      </div>
      <Suspense fallback={<div className="loading">Reading the trending pools and building bear cases…</div>}>
        <HypeList />
      </Suspense>
      <p className="note" style={{ marginTop: 14 }}>
        Skeptic score 0 to 100: higher means more reasons to worry. 0 to 29 mild doubts, 30 to 59 serious doubts, 60+ stay away.
        The thresholds are heuristics, listed on every token page.
      </p>
    </>
  );
}

async function HypeList() {
  let data;
  try {
    data = await trendingWithVerdicts(12);
  } catch (e) {
    return <div className="err">Could not load trending pools: {(e as Error).message}</div>;
  }
  const rows = [...data.rows].sort((a, b) => (b.report?.score ?? -1) - (a.report?.score ?? -1));
  return (
    <div className="list">
      {rows.map((r) => {
        const rep = r.report;
        return (
          <Link key={r.mint} href={`/token/${r.mint}`} className="row">
            <div className={`score ${rep ? bandClass(rep.band) : "s-gray"}`}>{rep ? rep.score : "–"}</div>
            <TokenImg src={rep?.imageUrl ?? null} />
            <div className="who">
              <b>{rep ? `${rep.symbol} · ${rep.band}` : r.poolName}</b>
              <small>{rep ? (rep.flags[0] ? rep.flags[0].detail : "No bear-case rule fired. That is not a buy signal.") : r.error}</small>
            </div>
            <div className="num">
              24h {pct(r.priceChange24h)}
              <br />
              vol {usd(r.volume24h)}
            </div>
            <div className="num">
              liq {usd(rep?.evidence.find((e) => e.key === "reserve_usd")?.value as number ?? null)}
              <br />
              {rep ? `${rep.flags.length} flags` : ""}
            </div>
          </Link>
        );
      })}
    </div>
  );
}
