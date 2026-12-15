"use client";
import { useState } from "react";

type Result = { draft: string; problems: string[]; shown: string };
const FAKE = "87.3%";

/** Demo: the server adds a made-up figure to the draft and runs the real validator on it. */
export default function PlantFake({ mint }: { mint: string }) {
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<Result | null>(null);
  const [err, setErr] = useState("");

  async function go() {
    setBusy(true);
    setErr("");
    try {
      const r = await fetch(`/api/token/${mint}?tamper=1`);
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || "Request failed");
      if (!j.narrative?.rejectedLlmText) throw new Error("The validator did not reject the draft.");
      setRes({ draft: j.narrative.rejectedLlmText, problems: j.narrative.validation?.problems ?? [], shown: j.narrative.text });
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  if (!res)
    return (
      <div style={{ margin: "14px 0" }}>
        <button type="button" onClick={go} disabled={busy}>
          {busy ? "Checking the draft…" : `Plant a fake number (${FAKE})`}
        </button>
        <p className="note" style={{ margin: "8px 0 0" }}>
          Adds a made-up claim to the draft, then runs the validator on it. Nothing is stamped.
        </p>
        {err && <div className="note bad">{err}</div>}
      </div>
    );

  return (
    <div style={{ margin: "14px 0" }} role="status">
      <b className="bad">REJECTED by the validator</b>
      <div className="rejected">
        {res.draft.split(FAKE).map((part, i) => (
          <span key={i}>
            {i > 0 && <mark style={{ background: "var(--red)", color: "var(--bg)", padding: "0 4px", fontWeight: 700 }}>{FAKE}</mark>}
            {part}
          </span>
        ))}
      </div>
      <ul className="plain">
        {res.problems.map((p) => (
          <li key={p}>{p}</li>
        ))}
      </ul>
      <p className="ok" style={{ margin: "12px 0 4px" }}>What readers see instead, with only fetched numbers:</p>
      <p style={{ margin: "0 0 12px" }}>{res.shown}</p>
      <button type="button" className="btn ghost" onClick={() => setRes(null)}>
        Reset
      </button>
    </div>
  );
}
