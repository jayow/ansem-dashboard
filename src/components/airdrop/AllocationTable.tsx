"use client";

import { useMemo, useState } from "react";
import { fmtToken, fmtUsd, fmtInt, shortAddr } from "@/lib/format";
import { tokenUrl } from "@/lib/explorer";
import { imgSrc } from "@/lib/airdrop/img";
import TierBadge from "./TierBadge";
import type { AllocationRow } from "@/lib/airdrop/check";

type Filter = "claimable" | "claimed" | "pending" | "all";

const STATE_ORDER: Record<AllocationRow["state"], number> = {
  claimable: 0,
  claimed: 1,
  pending: 2,
  ineligible: 3,
};

const BADGE: Record<AllocationRow["state"], { label: string; cls: string }> = {
  claimable: { label: "Claimable", cls: "bg-[var(--gold)]/15 text-[var(--gold)]" },
  claimed: { label: "Claimed", cls: "bg-white/[0.06] text-[var(--muted)]" },
  pending: { label: "Pending", cls: "bg-amber-400/10 text-amber-300/90" },
  ineligible: { label: "Not eligible", cls: "bg-white/[0.03] text-[var(--muted-2)]" },
};

function fmtSnap(ts: number | null): string {
  if (!ts) return "-";
  return new Date(ts * 1000).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "UTC",
  });
}

const PAGE = 25;

export default function AllocationTable({ rows }: { rows: AllocationRow[] }) {
  const [filter, setFilter] = useState<Filter>("claimable");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);

  const counts = useMemo(() => {
    return {
      claimable: rows.filter((r) => r.state === "claimable").length,
      claimed: rows.filter((r) => r.state === "claimed").length,
      pending: rows.filter((r) => r.state === "pending").length,
      all: rows.length,
    };
  }, [rows]);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    // A search matches across every eligible drop, not just the active tab, so a
    // coin in the long Pending list is findable without hunting.
    const base = q ? rows.filter((r) => r.state !== "ineligible") : rows;
    const f =
      q
        ? base.filter(
            (r) =>
              (r.entry.ticker ?? "").toLowerCase().includes(q) ||
              (r.entry.name ?? "").toLowerCase().includes(q) ||
              r.entry.mint.toLowerCase().includes(q),
          )
        : filter === "all"
          ? base.filter((r) => r.state !== "ineligible")
          : base.filter((r) => r.state === filter);
    return [...f].sort((a, b) => {
      if (a.state !== b.state) return STATE_ORDER[a.state] - STATE_ORDER[b.state];
      return (b.allocationUsd ?? 0) - (a.allocationUsd ?? 0) || b.allocation - a.allocation;
    });
  }, [rows, filter, query]);

  const pageCount = Math.max(1, Math.ceil(shown.length / PAGE));
  const clamped = Math.min(page, pageCount - 1);
  const start = clamped * PAGE;
  const pageRows = shown.slice(start, start + PAGE);

  const tabs: { key: Filter; label: string; n: number }[] = [
    { key: "claimable", label: "Claimable now", n: counts.claimable },
    { key: "claimed", label: "Claimed", n: counts.claimed },
    { key: "pending", label: "Pending", n: counts.pending },
    { key: "all", label: "All eligible", n: counts.all },
  ];

  return (
    <div className="space-y-3">
      <input
        value={query}
        onChange={(e) => { setQuery(e.target.value); setPage(0); }}
        spellCheck={false}
        placeholder="Search a coin by name or ticker (across all your eligible drops)…"
        className="w-full rounded-xl bg-[var(--panel-2)] px-4 py-2.5 text-sm text-[var(--text)] ring-1 ring-inset ring-[var(--border)] transition placeholder:text-[var(--muted-2)] focus:outline-none focus:ring-2 focus:ring-[var(--gold)]/45"
      />
      <div className={`flex flex-wrap gap-2 ${query ? "opacity-40" : ""}`}>
        {tabs.map((t) => (
          <button
            key={t.key}
            onClick={() => { setFilter(t.key); setPage(0); }}
            className={`rounded-full px-3.5 py-1.5 text-[13px] font-medium transition ${
              filter === t.key
                ? "bg-white text-black"
                : "bg-[var(--panel-2)] text-[var(--muted)] ring-1 ring-inset ring-[var(--border)] hover:text-white"
            }`}
          >
            {t.label} <span className="num opacity-60">{t.n}</span>
          </button>
        ))}
      </div>

      <div className="card overflow-x-auto">
        <table className="w-full min-w-[640px] text-sm">
          <thead>
            <tr className="border-b border-[var(--hair)] text-left text-[12px] font-medium text-[var(--muted-2)]">
              <th className="px-5 py-3.5 font-medium">Coin</th>
              <th className="px-5 py-3.5 font-medium">Snapshot (UTC)</th>
              <th className="px-5 py-3.5 text-right font-medium">$ANSEM held then</th>
              <th className="px-5 py-3.5 text-right font-medium">Allocation</th>
              <th className="px-5 py-3.5 text-right font-medium">~USD</th>
              <th className="px-5 py-3.5 text-right font-medium">State</th>
            </tr>
          </thead>
          <tbody>
            {shown.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-sm text-[var(--muted-2)]">
                  Nothing in this bucket.
                </td>
              </tr>
            )}
            {pageRows.map((r, i) => {
              const b = BADGE[r.state];
              return (
                <tr
                  key={`${r.entry.mint}-${i}`}
                  className="border-b border-[var(--hair)] last:border-0 hover:bg-white/[0.025]"
                >
                  <td className="px-5 py-3.5">
                    <a
                      href={tokenUrl(r.entry.mint)}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center gap-2.5 hover:opacity-80"
                    >
                      {r.entry.image ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={imgSrc(r.entry.image) ?? undefined}
                          alt=""
                          width={22}
                          height={22}
                          loading="lazy"
                          decoding="async"
                          className="h-[22px] w-[22px] flex-none rounded-full bg-neutral-800 object-cover"
                        />
                      ) : (
                        <span className="h-[22px] w-[22px] flex-none rounded-full bg-neutral-800" />
                      )}
                      <span className="min-w-0">
                        <span className="block font-medium text-white">
                          ${r.entry.ticker ?? shortAddr(r.entry.mint)}
                          <TierBadge tier={r.entry.tier} />
                        </span>
                        <span className="block truncate text-xs text-[var(--muted-2)]">
                          {r.entry.name ?? ""}
                        </span>
                      </span>
                    </a>
                  </td>
                  <td className="px-5 py-3.5 text-[var(--muted)]">{fmtSnap(r.entry.snapshotTs)}</td>
                  <td className="px-5 py-3.5 text-right num text-[var(--muted)]">
                    {fmtToken(r.balanceAtSnapshot)}
                  </td>
                  <td className="px-5 py-3.5 text-right num text-white">
                    {fmtToken(r.allocation)}{" "}
                    <span className="text-[var(--muted-2)]">${r.entry.ticker ?? ""}</span>
                    {r.entry.rateKind === "estimated" && r.state !== "claimed" && (
                      <span className="ml-1 text-[var(--muted-2)]" title="Estimated (claims not open, no on-chain claims to calibrate against)">
                        ~est
                      </span>
                    )}
                  </td>
                  <td className="px-5 py-3.5 text-right num text-[var(--muted)]">
                    {r.allocationUsd === null ? "-" : fmtUsd(r.allocationUsd)}
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    <span className={`inline-block rounded-full px-2 py-0.5 text-[11px] font-medium ${b.cls}`}>
                      {b.label}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {shown.length > PAGE && (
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
            <span className="num px-1.5">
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
