// Writes the bear case. The LLM (optional) only sees the evidence and flags, and its
// draft is accepted only if the validator finds no unfetched numbers. Otherwise a
// template built from the same flags is used.
import Anthropic from "@anthropic-ai/sdk";
import type { Band, Evidence, Flag, Narrative } from "./types.ts";
import { validateNarrative } from "./validate.ts";

export function allowedExtras(flags: Flag[], score: number): string[] {
  return [String(score), "100", ...flags.flatMap((f) => [f.threshold, f.title, f.detail])];
}

export function templateNarrative(flags: Flag[], evidence: Evidence[]): string {
  if (flags.length === 0) {
    const cite = evidence.slice(0, 3).map((e) => `[${e.id}]`).join("");
    return `None of my bear-case rules fired on the data I fetched ${cite}. That is not a buy signal: it only means the obvious traps are not visible in this data.`;
  }
  return flags.map((f) => citeDetail(f.detail, f.evidence)).join(" ");
}

/** Puts the citations at the end of the first sentence (the one that carries the numbers). */
export function citeDetail(detail: string, ids: string[]): string {
  const cites = ids.map((id) => `[${id}]`).join("");
  const m = detail.match(/^(.*?)\.(\s+.*)?$/s);
  if (!m) return `${detail} ${cites}`;
  return `${m[1]} ${cites}.${m[2] ?? ""}`;
}

export function headlineFor(band: Band, symbol: string, flags: Flag[]): string {
  if (band === "Stay away") return `Stay away from ${symbol}: ${flags[0]?.title.toLowerCase() ?? "too many red flags"}.`;
  if (band === "Serious doubts") return `Serious doubts about ${symbol}: ${flags[0]?.title.toLowerCase() ?? "several red flags"}.`;
  return `I couldn't build a strong bear case for ${symbol}, which is not a buy signal.`;
}

const SYSTEM = `You are Skeptic, a crypto agent that never recommends buying anything.
You argue the bear case for a Solana token using ONLY the evidence provided.
Rules:
- Write 3 to 5 sentences of plain prose. No headings, no lists, no markdown.
- Every sentence must end with one or more citations like [E3] pointing to the evidence ids you used.
- Only use numbers exactly as written in the "display" fields of the evidence. Never compute, round, convert or invent numbers. Do not write any other digits.
- Never recommend buying, never predict a price, never say a token is safe.
- Be direct and specific, like a sharp friend talking someone out of FOMO.`;

// Cost controls for the optional LLM: identical inputs are cached, and there is a
// daily cap on calls per server instance. Beyond the cap the template is used.
const llmCache = new Map<string, { at: number; text: string }>();
const LLM_CACHE_MS = 30 * 60_000;
const DAILY_CAP = Number(process.env.LLM_DAILY_CAP ?? 300);
let capDay = "";
let callsToday = 0;

function underCap(): boolean {
  const day = new Date().toISOString().slice(0, 10);
  if (day !== capDay) {
    capDay = day;
    callsToday = 0;
  }
  return callsToday < DAILY_CAP;
}

export async function writeNarrative(input: {
  mint?: string;
  useLlm?: boolean;
  symbol: string;
  score: number;
  band: Band;
  flags: Flag[];
  evidence: Evidence[];
  tamper?: boolean; // demo only: plant a fabricated number to show the validator rejecting it
}): Promise<Narrative> {
  const { flags, evidence, score } = input;
  const extras = allowedExtras(flags, score);
  const template = templateNarrative(flags, evidence);

  let draft: string | null = null;
  const key = process.env.ANTHROPIC_API_KEY;
  if (key && input.useLlm !== false && flags.length > 0) {
    const prompt = JSON.stringify({
      token: input.symbol,
      skeptic_score: score,
      band: input.band,
      flags: flags.map((f) => ({ title: f.title, detail: f.detail, evidence: f.evidence })),
      evidence: evidence.map((e) => ({ id: e.id, label: e.label, display: e.display })),
    });
    const hit = llmCache.get(prompt);
    if (hit && Date.now() - hit.at < LLM_CACHE_MS) {
      draft = hit.text;
    } else if (underCap()) {
      try {
        callsToday++;
        const client = new Anthropic({ apiKey: key });
        const msg = await client.messages.create({
          model: process.env.ANTHROPIC_MODEL || "claude-haiku-5-5",
          max_tokens: 400,
          system: SYSTEM,
          messages: [{ role: "user", content: prompt }],
        });
        draft = msg.content
          .map((b) => (b.type === "text" ? b.text : ""))
          .join("")
          .trim();
        llmCache.set(prompt, { at: Date.now(), text: draft });
      } catch (e) {
        console.error("LLM narrative failed, using template:", (e as Error).message);
      }
    }
  }

  if (input.tamper) {
    const base = draft ?? template;
    const cite = flags[0]?.evidence[0] ?? evidence[0]?.id ?? "E1";
    draft = `${base} Insiders quietly hold 87.3% of the supply [${cite}].`;
  }

  if (draft) {
    const validation = validateNarrative(draft, evidence, extras);
    if (validation.ok) return { source: "llm", text: draft, validation };
    // Draft rejected: keep it (and why) for transparency, show the template instead.
    return { source: "template", text: template, validation: { ok: false, problems: validation.problems }, rejectedLlmText: draft };
  }
  return { source: "template", text: template, validation: validateNarrative(template, evidence, extras) };
}
