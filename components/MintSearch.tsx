"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";

export default function MintSearch() {
  const [v, setV] = useState("");
  const router = useRouter();
  return (
    <form
      className="search"
      onSubmit={(e) => {
        e.preventDefault();
        const mint = v.trim();
        if (mint) router.push(`/token/${mint}`);
      }}
    >
      <input value={v} onChange={(e) => setV(e.target.value)} placeholder="Paste a Solana token mint address" spellCheck={false} />
      <button type="submit">Argue against it</button>
    </form>
  );
}
