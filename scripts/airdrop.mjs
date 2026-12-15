// Requests free devnet SOL for the agent wallet (devnet only).
import { Connection, Keypair, LAMPORTS_PER_SOL } from "@solana/web3.js";
import bs58 from "bs58";
import fs from "node:fs";

const env = Object.fromEntries(
  fs.readFileSync(".env", "utf8").split(/\r?\n/).filter((l) => l.includes("=") && !l.startsWith("#"))
    .map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1)])
);
const kp = Keypair.fromSecretKey(bs58.decode(env.SKEPTIC_KEYPAIR));
const conn = new Connection(env.SOLANA_RPC_URL || "https://api.devnet.solana.com", "confirmed");
console.log("Wallet:", kp.publicKey.toBase58());
try {
  const sig = await conn.requestAirdrop(kp.publicKey, 1 * LAMPORTS_PER_SOL);
  await conn.confirmTransaction(sig, "confirmed");
  console.log("Airdrop confirmed:", sig);
} catch (e) {
  console.log("Airdrop failed (devnet faucet is often rate-limited):", e.message);
  console.log("Use https://faucet.solana.com with the wallet address above instead.");
}
console.log("Balance:", (await conn.getBalance(kp.publicKey)) / LAMPORTS_PER_SOL, "SOL");
