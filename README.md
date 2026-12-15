# Skeptic: the crypto agent that never says buy

> Every crypto agent tells you what to buy. This one only tells you why not.

Skeptic watches what is trending on Solana and argues the **bear case** for each token, using only numbers it fetched from the CoinGecko API. The score is computed by code, the text may only quote fetched numbers (a validator enforces it), and every verdict is **stamped on Solana** as a Memo transaction, so its track record is public and can't be edited after the fact.

Built for the CoinGecko x Superteam "Long Tail" hackathon, **AI Agents track**. Everything in this repo was written from 1 December 2026 onward.

**Live app:** https://skeptic-agent.vercel.app

**Target user:** a retail Solana trader about to FOMO into a trending token who wants the counter-argument in 30 seconds.

| Today's hype, argued against | A bear case with cited evidence |
|---|---|
| ![Home: trending Solana tokens with Skeptic scores](docs/home.jpg) | ![Token page: verdict, score and red flags with evidence citations](docs/token.jpg) |
| **Who's selling to you, and the validator rejecting a planted number** | **Receipts read back from Solana devnet** |
| ![Top traders and holders, and the grounding check rejecting a fake 87.3% figure](docs/grounding.jpg) | ![Receipts: stamped calls with price at call vs now](docs/receipts.jpg) |

Example stamp on Solana devnet: [memo transaction](https://explorer.solana.com/tx/23t8jwTBKhkeTDiCkvTX5TdTGj3FD66zjEmvqa3EETqTshmQ4hr798PCRfuhKyDsWMCGGB945FKcYnZgYzMtD2oa?cluster=devnet) from the agent wallet [`8RX2ohwvPiWESdS46ZxDuyzCe3yqwAwNLZ1PYenzSA2v`](https://explorer.solana.com/address/8RX2ohwvPiWESdS46ZxDuyzCe3yqwAwNLZ1PYenzSA2v?cluster=devnet). Its report is [`receipts/d37420c8….json`](receipts/d37420c8d904d84c6a68773b5acee0ab75f75d28aefaec0b310545ec647804aa.json); `sha256sum` of that file equals the hash in the memo.

## What it does

1. **Today's hype (home).** The top trending Solana pools, each with a Skeptic score (0 to 100, higher means more reasons to worry) and its single worst finding.
2. **Bear case (token page).** Click a token or paste any mint address:
   - a verdict headline and score band (*Mild doubts*, *Serious doubts*, *Stay away*)
   - red flags, each with the exact number, the rule it crossed, and citations like `[E9]` that link to the evidence row and its source endpoint
   - **Who's selling to you:** top traders by realized PnL (who already took profit) and top holders by unrealized gain (who your buy is exit liquidity for)
   - **What would change my mind:** falsifiable conditions, one per flag
   - **Weakest part of this bear case:** one honest line against itself
   - **Grounding check:** shows whether the text passed the validator, and a demo link that plants a fake number so you can watch it get rejected
3. **Receipts.** Every verdict is hashed (sha256 of the full report) and written to Solana devnet in a Memo transaction from the agent's own wallet: `skeptic:v1|<mint>|<score>|<price at call>|<sha256>`. The receipts page reads those memos straight back from chain (no database) and compares the price at the call with the price now.
4. **Autonomous mode.** `/api/cron` scans trending pools, writes verdicts and stamps them without being asked. It runs daily on Vercel Cron, or on demand with `npm run scan`.

Its lowest verdict is "I couldn't build a strong bear case, which is not a buy signal." It never recommends buying.

## How the CoinGecko API is used

All data comes from the CoinGecko API (onchain / GeckoTerminal endpoints, network `solana`). Calls run only on the server, so the key never reaches the browser. Responses are cached for 1 to 2 minutes.

| Endpoint | Used for | Plan |
|---|---|---|
| `/onchain/networks/solana/trending_pools` | The hype list the agent argues against | Demo+ |
| `/onchain/networks/solana/tokens/{mint}/info` | Holder count, top-10 share, mint and freeze authority, honeypot flag, developer holding, GT Score | Demo+ |
| `/onchain/networks/solana/tokens/{mint}/pools` | Main pool: liquidity, FDV, price, 24h change, buys and sells (1h, 6h), pool age | Demo+ |
| `/onchain/networks/solana/tokens/{mint}/top_traders?sort=realized_pnl_usd_desc` | Who already took profit (exit-liquidity flag) | Analyst |
| `/onchain/networks/solana/tokens/{mint}/top_holders?holders=40&include_pnl_details=true` | Whales sitting on large unrealized gains | Analyst |
| `/onchain/simple/networks/solana/token_price/{mints}` | Current price for every stamped call on the receipts page | Analyst |

Each fetched value becomes an **evidence** item (`id`, label, value, display string, endpoint, fetch time). Flags, score, narrative and receipts all point back to these ids.

### Scoring (computed by code, never by the LLM)

| Flag | Condition | Points |
|---|---|---|
| Honeypot | `is_honeypot = yes` | +40 |
| Can print more | mint authority not revoked | +15 |
| Can freeze your tokens | freeze authority not revoked | +15 |
| Concentrated | top 10 hold over 30% (+15), over 50% (+25) | up to +25 |
| Dev bag | developer holds over 5% | +10 |
| Thin exit | liquidity under 2% of FDV, or under $100k | +15 |
| Vertical | 24h price change over 200% | +10 |
| Sellers winning | sells exceed buys over both 1h and 6h | +10 |
| Brand new | main pool under 72 hours old | +10 |
| Low trust | GT Score under 40 | +10 |
| Exit liquidity (Analyst) | top 10 traders' realized PnL over 50% of pool liquidity | +20 |
| Paper-rich whales (Analyst) | top-40 holders up over 5x hold over 20% of supply | +10 |

Capped at 100. 0 to 29 *Mild doubts*, 30 to 59 *Serious doubts*, 60+ *Stay away*. The thresholds are heuristics and are shown in the UI as such.

### Grounding: no fabricated numbers

The optional LLM (Claude, via `ANTHROPIC_API_KEY`) only receives the evidence list and the flags. Its draft is accepted only if `lib/validate.ts` finds that:

- every number in the text appears in a fetched evidence display string (or a scoring rule),
- every sentence with a number cites an evidence id, and every cited id exists,
- there is no buy-side language.

Otherwise the page falls back to a template built from the same flags, and shows the rejected draft with the reasons. Without an Anthropic key the template is used directly.

Cost controls: the LLM is only called on token pages and stamps (never for the hype list), identical inputs are cached for 30 minutes, there is a daily call cap (`LLM_DAILY_CAP`, default 300), and the default model is the small `claude-haiku-5-5`. Any API error falls back to the template. `npm test` covers the scorer and the validator, including a planted fake number.

## How Solana is used

- **Onchain data on Solana:** every token, pool, holder and trader number is Solana onchain data from CoinGecko's `solana` network.
- **Memo stamps:** the agent has its own keypair and signs one Memo-program transaction per verdict on **devnet**. The memo holds the mint, score, price at the call and the sha256 of the exact report.
- **Receipts read from chain:** the receipts page calls `getSignaturesForAddress` on the agent wallet and parses the memos. The chain is the database.
- **Verifiable reports:** stamped reports are saved as `receipts/<sha256>.json` (and served at `/api/report/<sha256>`). `sha256sum receipts/<hash>.json` reproduces the hash in the memo. Reports stamped by the hosted app are kept in that server instance's memory (serverless disks are read-only), so the committed `receipts/` folder is the durable archive for scans run locally.

## Setup

Requirements: Node.js 20 or newer.

```bash
git clone https://github.com/alfaalfa-software/skeptic-agent.git
cd skeptic-agent
npm install
cp .env.example .env        # then put your CoinGecko key in .env
npm run keygen              # creates the agent's devnet wallet in .env and prints its address
```

Fund the printed address with free devnet SOL at https://faucet.solana.com (choose Devnet). Then:

```bash
npm run dev                 # http://localhost:3000
npm test                    # scorer and validator tests
npm run scan                # one autonomous pass: analyze trending tokens and stamp them (dev server must be running)
```

### Environment variables

| Variable | Required | Notes |
|---|---|---|
| `COINGECKO_API_KEY` | yes | Demo key works for the core score; Analyst adds "who's selling to you" and receipts prices |
| `COINGECKO_PLAN` | yes | `pro` for paid plans (pro-api.coingecko.com), `demo` for a Demo key |
| `SKEPTIC_KEYPAIR` | for stamping | Base58 secret key, created by `npm run keygen` |
| `SOLANA_RPC_URL`, `SOLANA_CLUSTER` | no | Default to devnet |
| `ANTHROPIC_API_KEY` | no | Enables the LLM-written bear case (validated); template otherwise |
| `ANTHROPIC_MODEL`, `LLM_DAILY_CAP` | no | Default `claude-haiku-5-5` and 300 calls a day |
| `CRON_SECRET` | no | Protects `/api/cron` |

`.env` is gitignored. No keys are in this repository or its history.

### Deploy to Vercel

Import the repo in Vercel, add the variables above, and deploy. `vercel.json` schedules the autonomous scan daily.

## Project layout

```
lib/coingecko.ts   CoinGecko client (plan switch, cache, retries)
lib/analyze.ts     fetch -> evidence -> score -> narrative -> sha256
lib/score.ts       the scoring rules (pure, unit-tested)
lib/validate.ts    the grounding validator (pure, unit-tested)
lib/narrate.ts     LLM draft + validator + template fallback
lib/solana.ts      Memo stamps and receipts read from chain
app/               home (hype list), token page, receipts page, API routes
```

## Attribution

Data provided by [CoinGecko API](https://www.coingecko.com/en/api/?utm_source=skeptic&utm_medium=referral). On-chain data provided by [GeckoTerminal](https://www.geckoterminal.com/?utm_source=skeptic&utm_medium=referral).

Not financial advice. Skeptic argues one side on purpose.
