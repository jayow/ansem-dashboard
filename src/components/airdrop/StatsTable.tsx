"use client";

import { useMemo, useState } from "react";
import { fmtToken, fmtUsd, fmtInt, fmtPct, shortAddr } from "@/lib/format";
import { tokenUrl } from "@/lib/explorer";
import { imgSrc } from "@/lib/airdrop/img";
import TierBadge from "./TierBadge";
import type { CoinStat } from "@/lib/airdrop/stats";

type SortKey = "unclaimedUsd" | "reserveUsd" | "claimedUsd" | "pctClaimed" | "claimers";

const PAGE = 25;

export default function StatsTable({ rows }: { rows: CoinStat[] }) {
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<SortKey>("unclaimedUsd");
  const [openOnly, setOpenOnly] = useState(false);
  const [page, setPage] = useState(0);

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

  const pageCount = Math.max(1, Math.ceil(shown.length / PAGE));
  const clamped = Math.min(page, pageCount - 1);
  const start = clamped * PAGE;
  const pageRows = shown.slice(start, start + PAGE);

  const th = (key: SortKey, label: string) => (
    <button
      onClick={() => { setSort(key); setPage(0); }}
      className={`num transition ${sort === key ? "text-white" : "text-[var(--muted-2)] hover:text-[var(--muted)]"}`}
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
          onChange={(e) => { setQuery(e.target.value); setPage(0); }}
          spellCheck={false}
          placeholder="Search a coin…"
          className="min-w-[220px] flex-1 rounded-xl bg-[var(--panel-2)] px-5 py-3.5 text-sm text-[var(--text)] ring-1 ring-inset ring-[var(--border)] transition placeholder:text-[var(--muted-2)] focus:outline-none focus:ring-2 focus:ring-[var(--gold)]/45"
        />
        <button
          onClick={() => { setOpenOnly((v) => !v); setPage(0); }}
          className={`rounded-full px-3.5 py-2 text-[13px] font-medium transition ${
            openOnly
              ? "bg-[var(--gold)]/15 text-[var(--gold)] ring-1 ring-[var(--gold)]/30"
              : "bg-[var(--panel-2)] text-[var(--muted)] ring-1 ring-inset ring-[var(--border)] hover:text-white"
          }`}
        >
          Claims open only
        </button>
      </div>

      <div className="card overflow-x-auto">
        <table className="w-full min-w-[820px] text-sm">
          <thead>
            <tr className="border-b border-[var(--hair)] text-left text-[12px] font-medium text-[var(--muted-2)]">
              <th className="px-5 py-3.5 font-medium">Coin</th>
              <th className="px-5 py-3.5 text-right font-medium">{th("reserveUsd", "Airdropped")}</th>
              <th className="px-5 py-3.5 text-right font-medium">{th("claimedUsd", "Claimed")}</th>
              <th className="px-5 py-3.5 text-right font-medium">{th("unclaimedUsd", "Unclaimed")}</th>
              <th className="px-5 py-3.5 text-right font-medium">{th("pctClaimed", "% claimed")}</th>
              <th className="px-5 py-3.5 text-right font-medium">{th("claimers", "Claimers")}</th>
            </tr>
          </thead>
          <tbody>
            {pageRows.map((r) => (
              <tr key={r.entry.mint} className="border-b border-[var(--hair)] last:border-0 hover:bg-white/[0.025]">
                <td className="px-5 py-3.5">
                  <a href={tokenUrl(r.entry.mint)} target="_blank" rel="noreferrer" className="flex items-center gap-2.5 hover:opacity-80">
                    {r.entry.image ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={imgSrc(r.entry.image) ?? undefined} alt="" width={22} height={22} loading="lazy" decoding="async" className="h-[22px] w-[22px] flex-none rounded-full bg-neutral-800 object-cover" />
                    ) : (
                      <span className="h-[22px] w-[22px] flex-none rounded-full bg-neutral-800" />
                    )}
                    <span className="min-w-0">
                      <span className="block font-medium text-white">
                        ${r.entry.ticker ?? shortAddr(r.entry.mint)}
                        <TierBadge tier={r.entry.tier} />
                        {r.entry.claimsOpen && <span className="chip ml-1.5 bg-[var(--gold)]/12 text-[var(--gold)]">open</span>}
                      </span>
                      <span className="block truncate text-xs text-[var(--muted-2)]">{r.entry.name ?? ""}</span>
                    </span>
                  </a>
                </td>
                <td className="px-5 py-3.5 text-right num">
                  <span className="block text-white">{r.reserveUsd ? fmtUsd(r.reserveUsd) : "-"}</span>
                  <span className="block text-xs text-[var(--muted-2)]">{fmtToken(r.reserve)}</span>
                </td>
                <td className="px-5 py-3.5 text-right num">
                  <span className="block text-white">{r.claimedUsd ? fmtUsd(r.claimedUsd) : "-"}</span>
                  <span className="block text-xs text-[var(--muted-2)]">{fmtToken(r.claimed)}</span>
                </td>
                <td className="px-5 py-3.5 text-right num">
                  <span className="block text-white">{r.unclaimedUsd ? fmtUsd(r.unclaimedUsd) : "-"}</span>
                  <span className="block text-xs text-[var(--muted-2)]">{fmtToken(r.unclaimed)}</span>
                </td>
                <td className="px-5 py-3.5 text-right num text-[var(--muted)]">
                  {r.entry.claimsOpen ? fmtPct(r.pctClaimed) : <span className="text-[var(--muted-2)]">-</span>}
                </td>
                <td className="px-5 py-3.5 text-right num text-[var(--muted)]">
                  {r.entry.claimedCount ? fmtInt(r.entry.claimedCount) : <span className="text-[var(--muted-2)]">0</span>}
                  <span className="block text-xs text-[var(--muted-2)]">of {fmtInt(r.entry.numLeaves)}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {shown.length > 0 && (
        <div className="flex items-center justify-between gap-3 pt-1 text-xs text-[var(--muted-2)]">
          <span className="num">
            {fmtInt(start + 1)}–{fmtInt(Math.min(start + PAGE, shown.length))} of {fmtInt(shown.length)}
          </span>
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setPage((p) => Math.max(0, p - 1))}
              disabled={clamped === 0}
              className="rounded-lg bg-[var(--panel-2)] px-3.5 py-1.5 ring-1 ring-inset ring-[var(--border)] transition enabled:hover:text-white disabled:opacity-35"
            >
              ← Prev
            </button>
            <span className="num px-1.5 tabular-nums">
              {clamped + 1} / {pageCount}
            </span>
            <button
              onClick={() => setPage((p) => Math.min(pageCount - 1, p + 1))}
              disabled={clamped >= pageCount - 1}
              className="rounded-lg bg-[var(--panel-2)] px-3.5 py-1.5 ring-1 ring-inset ring-[var(--border)] transition enabled:hover:text-white disabled:opacity-35"
            >
              Next →
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
