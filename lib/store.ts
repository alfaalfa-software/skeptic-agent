// Keeps the exact report behind every stamp so anyone can re-hash it and compare
// with the sha256 written onchain. Saved to receipts/<hash>.json when the disk is
// writable (local runs, committed to the repo) and kept in memory otherwise.
import fs from "node:fs";
import path from "node:path";
import type { Report } from "./types.ts";

const mem = new Map<string, Report>();
const DIR = path.join(process.cwd(), "receipts");

export function saveReport(r: Report) {
  mem.set(r.hash, r);
  try {
    fs.mkdirSync(DIR, { recursive: true });
    const { hash, ...body } = r;
    fs.writeFileSync(path.join(DIR, `${hash}.json`), JSON.stringify(body));
  } catch {
    // read-only filesystem (e.g. serverless): memory only
  }
}

export function loadReport(hash: string): Omit<Report, "hash"> | null {
  if (!/^[0-9a-f]{64}$/.test(hash)) return null;
  const m = mem.get(hash);
  if (m) {
    const { hash: _h, ...body } = m;
    return body;
  }
  try {
    return JSON.parse(fs.readFileSync(path.join(DIR, `${hash}.json`), "utf8"));
  } catch {
    return null;
  }
}
