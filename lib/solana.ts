// Solana: stamp each verdict as a Memo transaction from the agent's own wallet,
// and read the track record back from chain (the chain is the database).
import {
  Connection,
  Keypair,
  PublicKey,
  Transaction,
  TransactionInstruction,
  sendAndConfirmTransaction,
} from "@solana/web3.js";
import bs58 from "bs58";

export const MEMO_PROGRAM_ID = new PublicKey("MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr");
export const CLUSTER = process.env.SOLANA_CLUSTER || "devnet";
const RPC = process.env.SOLANA_RPC_URL || "https://api.devnet.solana.com";

export function connection() {
  return new Connection(RPC, "confirmed");
}

function agentKeypair(): Keypair | null {
  const s = process.env.SKEPTIC_KEYPAIR;
  if (!s) return null;
  try {
    return Keypair.fromSecretKey(bs58.decode(s.trim()));
  } catch {
    return null;
  }
}

export function agentAddress(): string | null {
  if (process.env.SKEPTIC_ADDRESS) return process.env.SKEPTIC_ADDRESS;
  return agentKeypair()?.publicKey.toBase58() ?? null;
}

export function explorerTx(sig: string) {
  return `https://explorer.solana.com/tx/${sig}${CLUSTER === "mainnet-beta" ? "" : `?cluster=${CLUSTER}`}`;
}
export function explorerAddress(addr: string) {
  return `https://explorer.solana.com/address/${addr}${CLUSTER === "mainnet-beta" ? "" : `?cluster=${CLUSTER}`}`;
}

export type Stamp = { mint: string; score: number; priceUsd: number | null; hash: string };

export function memoFor(s: Stamp): string {
  const p = s.priceUsd === null ? "na" : s.priceUsd.toPrecision(6);
  return `skeptic:v1|${s.mint}|${s.score}|${p}|${s.hash}`;
}

export function parseMemo(memo: string | null | undefined): Stamp | null {
  if (!memo) return null;
  const i = memo.indexOf("skeptic:v1|");
  if (i < 0) return null;
  const [, mint, score, p, hash] = memo.slice(i).trim().split("|");
  if (!mint || !score || !hash) return null;
  return { mint, score: Number(score), priceUsd: p === "na" ? null : Number(p), hash: hash.trim() };
}

export async function stampVerdict(s: Stamp): Promise<string> {
  const kp = agentKeypair();
  if (!kp) throw new Error("SKEPTIC_KEYPAIR is not set. Run npm run keygen.");
  const conn = connection();
  const ix = new TransactionInstruction({
    programId: MEMO_PROGRAM_ID,
    keys: [{ pubkey: kp.publicKey, isSigner: true, isWritable: false }],
    data: Buffer.from(memoFor(s), "utf8"),
  });
  return sendAndConfirmTransaction(conn, new Transaction().add(ix), [kp], { commitment: "confirmed" });
}

export type Receipt = Stamp & { signature: string; time: string | null };

export async function readReceipts(limit = 100): Promise<Receipt[]> {
  const addr = agentAddress();
  if (!addr) return [];
  const sigs = await connection().getSignaturesForAddress(new PublicKey(addr), { limit });
  const out: Receipt[] = [];
  for (const s of sigs) {
    if (s.err) continue;
    const parsed = parseMemo(s.memo);
    if (!parsed) continue;
    out.push({ ...parsed, signature: s.signature, time: s.blockTime ? new Date(s.blockTime * 1000).toISOString() : null });
  }
  return out;
}

export async function agentBalanceSol(): Promise<number | null> {
  const addr = agentAddress();
  if (!addr) return null;
  try {
    return (await connection().getBalance(new PublicKey(addr))) / 1e9;
  } catch {
    return null;
  }
}
