import type { Band } from "@/lib/types.ts";

export function bandClass(band: Band) {
  return band === "Stay away" ? "s-red" : band === "Serious doubts" ? "s-amber" : "s-gray";
}

export function GtAttribution() {
  return (
    <span className="attr">
      On-chain data provided by{" "}
      <a href="https://www.geckoterminal.com/?utm_source=skeptic&utm_medium=referral">GeckoTerminal</a> via the{" "}
      <a href="https://www.coingecko.com/en/api/?utm_source=skeptic&utm_medium=referral">CoinGecko API</a>
    </span>
  );
}

/** Renders text with [E3] citations turned into links to the evidence table. */
export function Cited({ text }: { text: string }) {
  const parts = text.split(/(\[E\d+\])/g);
  return (
    <>
      {parts.map((p, i) => {
        const m = p.match(/^\[(E\d+)\]$/);
        return m ? (
          <a key={i} className="cite" href={`#${m[1]}`}>
            {m[1]}
          </a>
        ) : (
          <span key={i}>{p}</span>
        );
      })}
    </>
  );
}

export function TokenImg({ src }: { src: string | null }) {
  // eslint-disable-next-line @next/next/no-img-element
  return src ? <img src={src} alt="" /> : <div className="ph" />;
}
