import { analyzeToken } from "@/lib/analyze.ts";
import { MINT_RE } from "@/lib/stamping.ts";

export const dynamic = "force-dynamic";

export async function GET(req: Request, ctx: { params: Promise<{ mint: string }> }) {
  const { mint } = await ctx.params;
  if (!MINT_RE.test(mint)) return Response.json({ error: "Not a Solana mint address" }, { status: 400 });
  const tamper = new URL(req.url).searchParams.get("tamper") === "1";
  try {
    return Response.json(await analyzeToken(mint, { tamper }));
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 502 });
  }
}
