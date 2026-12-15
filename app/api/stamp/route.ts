import { MINT_RE, stampMint } from "@/lib/stamping.ts";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const mint = String(body?.mint ?? "");
  if (!MINT_RE.test(mint)) return Response.json({ error: "Not a Solana mint address" }, { status: 400 });
  try {
    const { report: _r, ...res } = await stampMint(mint);
    return Response.json(res);
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 500 });
  }
}
