import type { UserTx, UserTxKind } from "@/lib/types";
import { fmtToken, fmtUsd, fmtAbsTime, fmtRelTime, shortAddr } from "@/lib/format";
import { txUrl, addrUrl } from "@/lib/explorer";
import { TOKEN } from "@/lib/constants";

const KIND: Record<
  UserTxKind,
  { label: string; cls: string; dot: string; sign: string }
> = {
  received: {
    label: "Received airdrop",
    cls: "text-emerald-400",
    dot: "bg-emerald-500",
    sign: "+",
  },
  buy: { label: "Bought", cls: "text-violet-300", dot: "bg-violet-500", sign: "+" },
  sell: { label: "Sold", cls: "text-rose-400", dot: "bg-rose-500", sign: "-" },
  transfer_in: {
    label: "Transfer in",
    cls: "text-sky-400",
    dot: "bg-sky-500",
    sign: "+",
  },
  transfer_out: {
    label: "Transfer out",
    cls: "text-amber-400",
    dot: "bg-amber-500",
    sign: "-",
  },
};

export default function TxTimeline({ txs }: { txs: UserTx[] }) {
  if (txs.length === 0) {
    return (
      <p className="rounded-xl border border-[var(--border)] bg-[var(--panel)] p-6 text-center text-sm text-neutral-500">
        No {TOKEN.symbol} transactions found for this wallet.
      </p>
    );
  }

  return (
    <ol className="relative space-y-1">
      {txs.map((t, i) => {
        const meta = KIND[t.kind];
        const aggregated = t.signature.startsWith("aggregate:");
        return (
          <li
            key={`${t.signature}-${i}`}
            className="flex items-start gap-3 rounded-lg px-2 py-2.5 hover:bg-white/[0.02]"
          >
            <span className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${meta.dot}`} />
            <div className="flex w-full flex-col gap-0.5 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <span className={`text-sm font-medium ${meta.cls}`}>
                  {meta.label}
                </span>
                <span className="ml-2 text-xs text-neutral-500">
                  {fmtRelTime(t.time)} · {fmtAbsTime(t.time)}
                </span>
                {t.counterparty && (
                  <a
                    href={addrUrl(t.counterparty)}
                    target="_blank"
                    rel="noreferrer"
                    className="ml-2 font-mono text-xs text-neutral-500 hover:text-neutral-300"
                  >
                    {shortAddr(t.counterparty)}
                  </a>
                )}
              </div>
              <div className="flex items-center gap-3 font-mono text-sm tabular-nums">
                <span className={meta.cls}>
                  {meta.sign}
                  {fmtToken(t.amount)} {TOKEN.symbol}
                </span>
                <span className="w-24 text-right text-neutral-400">
                  {t.sol != null
                    ? `${t.sol.toFixed(2)} SOL`
                    : t.usd !== null
                      ? fmtUsd(t.usd)
                      : ""}
                </span>
                {aggregated ? (
                  <span className="w-16 text-right text-[10px] uppercase text-neutral-600">
                    rollup
                  </span>
                ) : (
                  <a
                    href={txUrl(t.signature)}
                    target="_blank"
                    rel="noreferrer"
                    className="w-16 text-right text-xs text-sky-500 hover:text-sky-300"
                  >
                    tx ↗
                  </a>
                )}
              </div>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
