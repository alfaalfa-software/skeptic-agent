// Generates the agent's devnet keypair and writes it into .env (never printed).
import { Keypair } from "@solana/web3.js";
import bs58 from "bs58";
import fs from "node:fs";

const path = ".env";
let env = fs.existsSync(path) ? fs.readFileSync(path, "utf8") : fs.readFileSync(".env.example", "utf8");
if (/^SKEPTIC_KEYPAIR=\S+/m.test(env)) {
  console.log("SKEPTIC_KEYPAIR already set in .env; not overwriting.");
  process.exit(0);
}
const kp = Keypair.generate();
const line = `SKEPTIC_KEYPAIR=${bs58.encode(kp.secretKey)}`;
env = /^SKEPTIC_KEYPAIR=.*$/m.test(env) ? env.replace(/^SKEPTIC_KEYPAIR=.*$/m, line) : env + `\n${line}\n`;
fs.writeFileSync(path, env);
console.log("Agent wallet public key:", kp.publicKey.toBase58());
