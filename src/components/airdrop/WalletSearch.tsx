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
    <form onSubmit={go} className="flex flex-col gap-2 sm:flex-row">
      <input
        value={value}
        onChange={(e) => setValue(e.target.value)}
        spellCheck={false}
        autoComplete="off"
        placeholder="Paste a Solana wallet address"
        className="mono w-full flex-1 rounded-lg border border-[var(--border)] bg-[var(--panel)] px-3.5 py-2.5 text-sm text-neutral-100 placeholder:text-neutral-600 focus:border-[var(--gold)]/50 focus:outline-none"
      />
      <button
        type="submit"
        disabled={busy}
        className="rounded-lg bg-[var(--gold)] px-5 py-2.5 text-sm font-semibold text-black transition hover:opacity-90 disabled:opacity-50"
      >
        {busy ? "Checking…" : "Check airdrops"}
      </button>
    </form>
  );
}
