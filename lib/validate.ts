// Grounding validator: the narrative may only contain numbers that were fetched
// (as written in evidence display strings) or that are part of the scoring rules.
import type { Evidence } from "./types.ts";

const CITATION = /\[(E\d+)\]/g;
const NUMBER = /\d+(?:[.,]\d+)*/g;
const BUY_TALK = /\b(buy (it|now|the dip|more)|good entry|strong buy|undervalued|to the moon|bullish)\b/i;

function numbersIn(s: string): string[] {
  return (s.match(NUMBER) ?? []).map((n) => n.replace(/,/g, ""));
}

export function allowedNumbers(evidence: Evidence[], extra: string[]): Set<string> {
  const set = new Set<string>();
  for (const e of evidence) {
    for (const n of numbersIn(e.display)) set.add(n);
    for (const n of numbersIn(e.label)) set.add(n);
  }
  for (const s of extra) for (const n of numbersIn(s)) set.add(n);
  return set;
}

export function validateNarrative(
  text: string,
  evidence: Evidence[],
  extraAllowed: string[] = []
): { ok: boolean; problems: string[] } {
  const problems: string[] = [];
  const ids = new Set(evidence.map((e) => e.id));

  for (const m of text.matchAll(CITATION)) {
    if (!ids.has(m[1])) problems.push(`Cites ${m[1]}, which does not exist in the evidence.`);
  }

  const allowed = allowedNumbers(evidence, extraAllowed);
  const withoutCitations = text.replace(CITATION, "");
  for (const n of numbersIn(withoutCitations)) {
    if (!allowed.has(n)) problems.push(`The number ${n} does not appear in any fetched evidence.`);
  }

  const sentences = text.split(/(?<=[.!?])\s+/).map((s) => s.trim()).filter(Boolean);
  for (const s of sentences) {
    const hasNumber = /\d/.test(s.replace(CITATION, ""));
    const cited = /\[E\d+\]/.test(s);
    if (hasNumber && !cited) problems.push(`Sentence states a number without a citation: "${s.slice(0, 80)}"`);
  }

  if (BUY_TALK.test(text)) problems.push("Contains buy-side language. Skeptic never says buy.");
  if (!/\[E\d+\]/.test(text)) problems.push("No citations at all.");

  return { ok: problems.length === 0, problems: [...new Set(problems)] };
}
