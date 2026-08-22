"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function WalletSearch({ initial = "" }: { initial?: string }) {
  const router = useRouter();
  const [value, setValue] = useState(initial);
  const [busy, setBusy] = useState(false);

  const go = (e: React.FormEvent) => {
    e.preventDefault();
    const addr = value.trim();
    if (!addr) return;
    setBusy(true);
    router.push(`/airdrop/${addr}`);
  };

  return (
    <form onSubmit={go} className="flex flex-col gap-2.5 sm:flex-row">
      <input
        value={value}
        onChange={(e) => setValue(e.target.value)}
        spellCheck={false}
        autoComplete="off"
        placeholder="Paste a Solana wallet address"
        className="mono w-full flex-1 rounded-2xl bg-black/25 px-4 py-3 text-sm text-white ring-1 ring-inset ring-[var(--border)] transition placeholder:text-[var(--muted-2)] focus:outline-none focus:ring-2 focus:ring-[var(--gold)]/50"
      />
      <button
        type="submit"
        disabled={busy}
        className="rounded-2xl bg-[var(--gold)] px-6 py-3 text-sm font-semibold text-black shadow-[0_6px_20px_-8px_rgba(246,199,87,0.6)] transition hover:brightness-105 active:scale-[0.99] disabled:opacity-50"
      >
        {busy ? "Checking…" : "Check airdrops"}
      </button>
    </form>
  );
}
