import type { Metadata } from "next";
import { IBM_Plex_Mono, IBM_Plex_Sans, Instrument_Serif } from "next/font/google";
import Link from "next/link";
import "./globals.css";

const sans = IBM_Plex_Sans({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--font-sans" });
const mono = IBM_Plex_Mono({ subsets: ["latin"], weight: ["400", "600", "700"], variable: "--font-mono" });
const serif = Instrument_Serif({ subsets: ["latin"], weight: "400", style: ["normal", "italic"], variable: "--font-serif" });

export const metadata: Metadata = {
  title: "Skeptic: the crypto agent that never says buy",
  description: "Bear cases for trending Solana tokens, built only from CoinGecko onchain data and stamped on Solana.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable} ${serif.variable}`}>
      <body>
        <header className="top">
          <div className="wrap">
            <Link href="/" className="brand">
              <b>SKEPTIC</b>
              <span>never says buy</span>
            </Link>
            <nav className="nav">
              <Link href="/">Today&apos;s hype</Link>
              <Link href="/receipts">Receipts</Link>
              <a href="https://github.com/alfaalfa-software/skeptic-agent">GitHub</a>
            </nav>
          </div>
        </header>
        <main className="wrap">{children}</main>
        <footer className="foot">
          <div className="wrap">
            <div>
              Powered by{" "}
              <a href="https://www.coingecko.com/en/api/?utm_source=skeptic&utm_medium=referral">CoinGecko API</a>. On-chain
              data provided by{" "}
              <a href="https://www.geckoterminal.com/?utm_source=skeptic&utm_medium=referral">GeckoTerminal</a>.
            </div>
            <div>Not financial advice. Skeptic argues one side on purpose.</div>
          </div>
        </footer>
      </body>
    </html>
  );
}
