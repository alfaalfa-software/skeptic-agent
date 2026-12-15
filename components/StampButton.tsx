"use client";
import { useState } from "react";

type Res = { signature: string; explorer: string; hash: string; score: number; reused: boolean };

export default function StampButton({ mint, cluster }: { mint: string; cluster: string }) {
  const [state, setState] = useState<"idle" | "busy" | "done" | "error">("idle");
  const [res, setRes] = useState<Res | null>(null);
  const [err, setErr] = useState("");

  async function go() {
    setState("busy");
    try {
      const r = await fetch("/api/stamp", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ mint }) });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || "Stamp failed");
      setRes(j);
      setState("done");
    } catch (e) {
      setErr((e as Error).message);
      setState("error");
    }
  }

  if (state === "done" && res)
    return (
      <div className="note">
        <span className="ok">{res.reused ? "Already stamped in the last 30 minutes." : "Stamped on Solana " + cluster + "."}</span>{" "}
        Score {res.score}, report sha256 <code>{res.hash.slice(0, 16)}…</code>{" "}
        <a href={res.explorer} target="_blank" rel="noreferrer">View the memo on Solana Explorer</a>
        {" · "}
        <a href={`/api/report/${res.hash}`} target="_blank" rel="noreferrer">exact report JSON</a>
      </div>
    );
  return (
    <div>
      <button onClick={go} disabled={state === "busy"}>
        {state === "busy" ? "Stamping on Solana…" : "Stamp this verdict onchain"}
      </button>
      {state === "error" && <div className="note bad" style={{ marginTop: 8 }}>{err}</div>}
    </div>
  );
}
