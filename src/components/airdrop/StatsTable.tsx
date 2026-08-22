"use client";

import { useMemo, useState } from "react";
import { fmtToken, fmtUsd, fmtInt, fmtPct, shortAddr } from "@/lib/format";
import { tokenUrl } from "@/lib/explorer";
import { imgSrc } from "@/lib/airdrop/img";
import TierBadge from "./TierBadge";
import type { CoinStat } from "@/lib/airdrop/stats";

type SortKey = "unclaimedUsd" | "reserveUsd" | "claimedUsd" | "pctClaimed" | "claimers";

export default function StatsTable({ rows }: { rows: CoinStat[] }) {
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<SortKey>("unclaimedUsd");
  const [openOnly, setOpenOnly] = useState(false);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    let r = rows;
    if (openOnly) r = r.filter((x) => x.entry.claimsOpen);
    if (q)
      r = r.filter(
        (x) =>
          (x.entry.ticker ?? "").toLowerCase().includes(q) ||
          (x.entry.name ?? "").toLowerCase().includes(q) ||
          x.entry.mint.toLowerCase().includes(q),
      );
    const key = (x: CoinStat) =>
      sort === "claimers" ? x.entry.claimedCount : x[sort];
    return [...r].sort((a, b) => key(b) - key(a));
  }, [rows, query, sort, openOnly]);

  const th = (key: SortKey, label: string) => (
    <button
      onClick={() => setSort(key)}
      className={`tabular-nums transition ${sort === key ? "text-neutral-100" : "text-neutral-500 hover:text-neutral-300"}`}
    >
      {label}
      {sort === key ? " ↓" : ""}
    </button>
  );

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          spellCheck={false}
          placeholder="Search a coin…"
          className="min-w-[220px] flex-1 rounded-lg border border-[var(--border)] bg-[var(--panel)] px-3 py-2 text-sm text-neutral-200 placeholder:text-neutral-600 focus:border-[var(--gold)]/40 focus:outline-none"
        />
        <button
          onClick={() => setOpenOnly((v) => !v)}
          className={`rounded-full px-3 py-1.5 text-xs font-medium transition ${
            openOnly ? "bg-[var(--gold)]/15 text-[var(--gold)]" : "bg-[var(--panel)] text-neutral-400 hover:text-neutral-200"
          }`}
        >
          Claims open only
        </button>
      </div>

      <div className="overflow-x-auto rounded-xl border border-[var(--border)]">
        <table className="w-full min-w-[820px] text-sm">
          <thead>
            <tr className="border-b border-[var(--border)] text-left text-[11px] uppercase tracking-wide text-neutral-500">
              <th className="px-4 py-2.5 font-medium">Coin</th>
              <th className="px-4 py-2.5 text-right font-medium">{th("reserveUsd", "Airdropped")}</th>
              <th className="px-4 py-2.5 text-right font-medium">{th("claimedUsd", "Claimed")}</th>
              <th className="px-4 py-2.5 text-right font-medium">{th("unclaimedUsd", "Unclaimed")}</th>
              <th className="px-4 py-2.5 text-right font-medium">{th("pctClaimed", "% claimed")}</th>
              <th className="px-4 py-2.5 text-right font-medium">{th("claimers", "Claimers")}</th>
            </tr>
          </thead>
          <tbody>
            {shown.slice(0, 400).map((r) => (
              <tr key={r.entry.mint} className="border-b border-[var(--hair)] last:border-0 hover:bg-white/[0.015]">
                <td className="px-4 py-2.5">
                  <a href={tokenUrl(r.entry.mint)} target="_blank" rel="noreferrer" className="flex items-center gap-2.5 hover:opacity-80">
                    {r.entry.image ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={imgSrc(r.entry.image) ?? undefined} alt="" width={22} height={22} loading="lazy" decoding="async" className="h-[22px] w-[22px] flex-none rounded-full bg-neutral-800 object-cover" />
                    ) : (
                      <span className="h-[22px] w-[22px] flex-none rounded-full bg-neutral-800" />
                    )}
                    <span className="min-w-0">
                      <span className="block font-medium text-neutral-100">
                        ${r.entry.ticker ?? shortAddr(r.entry.mint)}
                        <TierBadge tier={r.entry.tier} />
                        {r.entry.claimsOpen && <span className="ml-1.5 text-[10px] uppercase text-[var(--gold)]">open</span>}
                      </span>
                      <span className="block truncate text-xs text-neutral-500">{r.entry.name ?? ""}</span>
                    </span>
                  </a>
                </td>
                <td className="px-4 py-2.5 text-right tabular-nums">
                  <span className="block text-neutral-200">{r.reserveUsd ? fmtUsd(r.reserveUsd) : "-"}</span>
                  <span className="block text-xs text-neutral-600">{fmtToken(r.reserve)}</span>
                </td>
                <td className="px-4 py-2.5 text-right tabular-nums">
                  <span className="block text-neutral-200">{r.claimedUsd ? fmtUsd(r.claimedUsd) : "-"}</span>
                  <span className="block text-xs text-neutral-600">{fmtToken(r.claimed)}</span>
                </td>
                <td className="px-4 py-2.5 text-right tabular-nums">
                  <span className="block text-neutral-200">{r.unclaimedUsd ? fmtUsd(r.unclaimedUsd) : "-"}</span>
                  <span className="block text-xs text-neutral-600">{fmtToken(r.unclaimed)}</span>
                </td>
                <td className="px-4 py-2.5 text-right tabular-nums text-neutral-300">
                  {r.entry.claimsOpen ? fmtPct(r.pctClaimed) : <span className="text-neutral-600">—</span>}
                </td>
                <td className="px-4 py-2.5 text-right tabular-nums text-neutral-300">
                  {r.entry.claimedCount ? fmtInt(r.entry.claimedCount) : <span className="text-neutral-600">0</span>}
                  <span className="block text-xs text-neutral-600">of {fmtInt(r.entry.numLeaves)}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {shown.length > 400 && (
        <p className="text-center text-xs text-neutral-600">Showing top 400 of {fmtInt(shown.length)} — search to narrow.</p>
      )}
    </div>
  );
}
