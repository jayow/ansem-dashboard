"use client";

import Link from "next/link";
import { useMemo, useState, useSyncExternalStore } from "react";
import type { EnrichedRecipient } from "@/lib/types";
import {
  fmtToken,
  fmtUsd,
  fmtAge,
  fmtAbsTime,
  fmtDate,
  fmtRelTime,
  shortAddr,
  parseTime,
} from "@/lib/format";

type SortKey =
  | "time"
  | "amount"
  | "hold"
  | "bought"
  | "sold"
  | "age"
  | "pump";
type Dir = "asc" | "desc";

const PAGE = 50;

function sortVal(r: EnrichedRecipient, key: SortKey): number {
  switch (key) {
    case "time":
      return parseTime(r.airdrop_time).getTime();
    case "amount":
      return r.airdrop_amount;
    case "hold":
      return r.current_balance;
    case "bought":
      return r.bought_before_usd;
    case "sold":
      return r.sold_usd;
    case "age":
      return r.wallet_age_days ?? -1;
    case "pump":
      return r.pump_tokens;
  }
}

export default function RecipientTable({ rows }: { rows: EnrichedRecipient[] }) {
  const [search, setSearch] = useState("");
  const [boughtOnly, setBoughtOnly] = useState(false);
  const [sortKey, setSortKey] = useState<SortKey>("time");
  const [dir, setDir] = useState<Dir>("desc");
  const [visible, setVisible] = useState(PAGE);
  // Relative time depends on the clock, so only render it after hydration.
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = rows.filter((r) => {
      if (boughtOnly && !r.boughtBefore) return false;
      if (q && !r.recipient.toLowerCase().includes(q)) return false;
      return true;
    });
    list.sort((a, b) => {
      const cmp = sortVal(a, sortKey) - sortVal(b, sortKey);
      return dir === "asc" ? cmp : -cmp;
    });
    return list;
  }, [rows, search, boughtOnly, sortKey, dir]);

  const shown = filtered.slice(0, visible);

  function toggleSort(key: SortKey) {
    if (key === sortKey) {
      setDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setDir("desc");
    }
    setVisible(PAGE);
  }

  const arrow = (key: SortKey) =>
    sortKey === key ? (dir === "asc" ? " ↑" : " ↓") : "";

  return (
    <section className="rounded-xl border border-[var(--border)] bg-[var(--panel)]">
      {/* Controls */}
      <div className="flex flex-col gap-3 border-b border-[var(--border)] p-3 sm:flex-row sm:items-center sm:justify-between">
        <input
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setVisible(PAGE);
          }}
          placeholder="Search recipient address…"
          className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-1.5 text-sm outline-none placeholder:text-neutral-600 focus:border-neutral-600 sm:max-w-xs"
        />
        <button
          onClick={() => {
            setBoughtOnly((v) => !v);
            setVisible(PAGE);
          }}
          className={`self-start rounded-full px-2.5 py-1 text-xs font-medium transition sm:self-auto ${
            boughtOnly
              ? "bg-[var(--gold)]/15 text-[var(--gold)] ring-1 ring-inset ring-[var(--gold)]/30"
              : "bg-[var(--bg)] text-neutral-400 hover:text-neutral-200"
          }`}
        >
          Bought before only
        </button>
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full min-w-[1000px] text-left text-sm">
          <thead className="text-xs uppercase tracking-wide text-neutral-500">
            <tr className="border-b border-[var(--border)]">
              <th className="px-4 py-2.5 font-medium">Recipient</th>
              <Th onClick={() => toggleSort("time")}>Airdropped{arrow("time")}</Th>
              <Th onClick={() => toggleSort("amount")} right>
                Amount{arrow("amount")}
              </Th>
              <Th onClick={() => toggleSort("hold")} right>
                Hold{arrow("hold")}
              </Th>
              <Th onClick={() => toggleSort("bought")} right>
                Bought{arrow("bought")}
              </Th>
              <Th onClick={() => toggleSort("sold")} right>
                Sold{arrow("sold")}
              </Th>
              <Th onClick={() => toggleSort("age")} right>
                Wallet age{arrow("age")}
              </Th>
              <Th onClick={() => toggleSort("pump")} right>
                Pump tokens{arrow("pump")}
              </Th>
            </tr>
          </thead>
          <tbody>
            {shown.map((r) => {
              const fresh = r.wallet_age_days !== null && r.wallet_age_days <= 7;
              return (
                <tr
                  key={r.recipient}
                  className="border-b border-[var(--border)]/60 hover:bg-white/[0.02]"
                >
                  <td className="px-4 py-2.5">
                    <Link
                      href={`/user/${r.recipient}`}
                      className="font-mono text-sm text-neutral-200 hover:text-[var(--gold)]"
                    >
                      {shortAddr(r.recipient, 5, 5)}
                    </Link>
                  </td>
                  <td className="px-4 py-2.5 text-neutral-300">
                    <div>
                      {mounted
                        ? fmtRelTime(r.airdrop_time)
                        : fmtAbsTime(r.airdrop_time)}
                    </div>
                    <div className="text-[11px] text-neutral-600">
                      {fmtAbsTime(r.airdrop_time)}
                    </div>
                  </td>
                  <TokenUsd tokens={r.airdrop_amount} usd={r.airdropUsd} />
                  <TokenUsd tokens={r.current_balance} usd={r.currentValueUsd} />
                  <TokenUsd
                    tokens={r.boughtBefore ? r.bought_before_tokens : null}
                    usd={r.bought_before_usd}
                    accent="text-[var(--gold)]"
                  />
                  <TokenUsd
                    tokens={r.sells_count > 0 ? r.sold_tokens : null}
                    usd={r.sold_usd}
                    accent="text-rose-400"
                  />
                  <td
                    className="px-4 py-2.5 text-right tabular-nums"
                    title={
                      r.first_seen
                        ? `Created ${fmtDate(r.first_seen)}`
                        : "Creation date unknown"
                    }
                  >
                    <span className={fresh ? "text-amber-400" : "text-neutral-300"}>
                      {fmtAge(r.wallet_age_days)}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 text-right tabular-nums">
                    {r.pump_tokens > 0 ? (
                      <span className="text-neutral-300">
                        {fmtToken(r.pump_tokens)}
                      </span>
                    ) : (
                      <span className="text-neutral-700">-</span>
                    )}
                  </td>
                </tr>
              );
            })}
            {shown.length === 0 && (
              <tr>
                <td colSpan={8} className="px-4 py-10 text-center text-neutral-500">
                  No recipients match these filters.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Footer */}
      <div className="flex items-center justify-between gap-3 p-3 text-xs text-neutral-500">
        <span>
          Showing {Math.min(visible, filtered.length)} of {filtered.length}
          {filtered.length !== rows.length ? ` (filtered from ${rows.length})` : ""}
        </span>
        {visible < filtered.length && (
          <button
            onClick={() => setVisible((v) => v + PAGE)}
            className="rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-1.5 font-medium text-neutral-300 hover:text-white"
          >
            Load more
          </button>
        )}
      </div>
    </section>
  );
}

// Token amount on top, USD underneath. tokens=null renders a muted dash.
function TokenUsd({
  tokens,
  usd,
  accent = "text-neutral-200",
}: {
  tokens: number | null;
  usd: number;
  accent?: string;
}) {
  if (tokens === null || tokens === 0) {
    return (
      <td className="px-4 py-2.5 text-right tabular-nums">
        <span className="text-neutral-700">-</span>
      </td>
    );
  }
  return (
    <td className="px-4 py-2.5 text-right tabular-nums">
      <div className={accent}>{fmtToken(tokens)}</div>
      <div className="text-[11px] text-neutral-600">{fmtUsd(usd)}</div>
    </td>
  );
}

function Th({
  children,
  onClick,
  right,
}: {
  children: React.ReactNode;
  onClick?: () => void;
  right?: boolean;
}) {
  return (
    <th
      onClick={onClick}
      role={onClick ? "button" : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={
        onClick
          ? (e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onClick();
              }
            }
          : undefined
      }
      className={`px-4 py-2.5 font-medium ${right ? "text-right" : "text-left"} ${
        onClick ? "cursor-pointer select-none hover:text-neutral-300" : ""
      }`}
    >
      {children}
    </th>
  );
}
