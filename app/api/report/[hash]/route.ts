import { loadReport } from "@/lib/store.ts";

export async function GET(_req: Request, ctx: { params: Promise<{ hash: string }> }) {
  const { hash } = await ctx.params;
  const r = loadReport(hash);
  if (!r) return Response.json({ error: "Report not stored on this server. Stamps from the autonomous scan are in the repo's receipts/ folder." }, { status: 404 });
  // Served byte-for-byte as hashed: sha256 of this body equals the hash in the onchain memo.
  return new Response(JSON.stringify(r), { headers: { "content-type": "application/json" } });
}
