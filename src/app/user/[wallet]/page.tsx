import Link from "next/link";
import { getUserDetail } from "@/lib/user";
import { TOKEN } from "@/lib/constants";
import { addrUrl } from "@/lib/explorer";
import { fmtToken, fmtUsd, fmtAbsTime, fmtAge, fmtDate } from "@/lib/format";
import { statusLabel } from "@/lib/enrich";
import StatusBadge from "@/components/StatusBadge";
import TxTimeline from "@/components/TxTimeline";

export default async function UserPage({
  params,
}: {
  params: Promise<{ wallet: string }>;
}) {
  const { wallet } = await params;
  const detail = await getUserDetail(wallet);

  return (
    <div className="space-y-6">
      <Link
        href="/"
        className="inline-flex items-center gap-1 text-sm text-neutral-400 hover:text-neutral-200"
      >
        ← All recipients
      </Link>

      {/* Header */}
      <div className="rounded-xl border border-[var(--border)] bg-[var(--panel)] p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-xs uppercase tracking-wide text-neutral-500">
              Recipient
            </div>
            <a
              href={addrUrl(wallet)}
              target="_blank"
              rel="noreferrer"
              className="mt-0.5 block break-all font-mono text-lg text-sky-400 hover:text-sky-300"
            >
              {wallet}
            </a>
          </div>
          {detail.found && detail.enriched && (
            <StatusBadge status={detail.enriched.status} />
          )}
        </div>
      </div>

      {!detail.found || !detail.enriched ? (
        <div className="rounded-xl border border-[var(--border)] bg-[var(--panel)] p-8 text-center">
          <p className="text-sm text-neutral-400">
            This wallet is not in the {TOKEN.symbol} airdrop set from Ansem.
          </p>
          <Link
            href="/"
            className="mt-3 inline-block text-sm text-sky-400 hover:text-sky-300"
          >
            Back to the dashboard
          </Link>
        </div>
      ) : (
        <UserBody detail={detail} />
      )}
    </div>
  );
}

function UserBody({
  detail,
}: {
  detail: Awaited<ReturnType<typeof getUserDetail>>;
}) {
  const e = detail.enriched!;
  const seed = detail.seed!;
  const price = detail.price.usdPrice;

  const balance = detail.liveBalance ?? seed.current_balance;
  const balanceValue = balance * price;
  const captured = (seed.sold_usd || 0) + balanceValue;

  return (
    <>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        <Card
          label="Airdrop received"
          value={`${fmtToken(seed.airdrop_amount)} ${TOKEN.symbol}`}
          sub={`${fmtUsd(e.airdropUsd)} at current price`}
          accent="emerald"
        />
        <Card
          label="Holds now"
          value={`${fmtToken(balance)} ${TOKEN.symbol}`}
          sub={`${fmtUsd(balanceValue)} · ${
            detail.balanceSource === "helius" ? "live" : "snapshot"
          }`}
        />
        <Card
          label="Status"
          value={statusLabel(e.status)}
          sub={
            detail.balanceSource === "helius"
              ? `Snapshot status · airdropped ${fmtAbsTime(seed.airdrop_time)}`
              : `Airdropped ${fmtAbsTime(seed.airdrop_time)}`
          }
        />
        <Card
          label="Sold on DEX"
          value={fmtUsd(seed.sold_usd)}
          sub={
            seed.sells_count > 0
              ? `${fmtToken(seed.sold_tokens)} ${TOKEN.symbol} · ${seed.sells_count} trade${
                  seed.sells_count > 1 ? "s" : ""
                }`
              : "No DEX sells"
          }
          accent={seed.sells_count > 0 ? "rose" : "default"}
        />
        <Card
          label="Bought before airdrop"
          value={seed.buys_before_count > 0 ? fmtUsd(seed.bought_before_usd) : "None"}
          sub={
            seed.buys_before_count > 0
              ? `${fmtToken(seed.bought_before_tokens)} ${TOKEN.symbol} · ${seed.buys_before_count} buy${
                  seed.buys_before_count > 1 ? "s" : ""
                }`
              : "No prior purchases"
          }
          accent={seed.buys_before_count > 0 ? "violet" : "default"}
        />
        <Card
          label="Total ANSEM value"
          value={fmtUsd(captured)}
          sub="DEX sells + current holdings (all ANSEM)"
          accent="emerald"
        />
        <Card
          label="Wallet age"
          value={seed.wallet_age_days !== null ? fmtAge(seed.wallet_age_days) : "Unknown"}
          sub={
            seed.first_seen
              ? `Created ${fmtDate(seed.first_seen)}${seed.wallet_age_capped ? " or earlier" : ""}`
              : "Creation date unknown"
          }
          accent={
            seed.wallet_age_days !== null && seed.wallet_age_days <= 7
              ? "amber"
              : "default"
          }
        />
        <Card
          label="Pump tokens traded"
          value={seed.pump_tokens > 0 ? fmtToken(seed.pump_tokens) : "0"}
          sub={
            seed.pump_trades > 0
              ? `${fmtToken(seed.pump_trades)} pump trades · ${fmtToken(seed.total_trades)} total`
              : "No pump.fun history"
          }
        />
        <Card
          label="Pump trader before airdrop"
          value={
            seed.pump_before_airdrop
              ? "Yes"
              : seed.pump_tokens > 0
                ? "After only"
                : "No"
          }
          sub={
            seed.first_pump_trade
              ? `First pump trade ${fmtAbsTime(seed.first_pump_trade)}`
              : "No pump.fun trades"
          }
          accent={seed.pump_before_airdrop ? "violet" : "default"}
        />
      </div>

      {/* Timeline */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold tracking-tight text-neutral-200">
            {TOKEN.symbol} transactions
          </h2>
          <span className="text-xs text-neutral-600">
            {detail.txSource === "helius"
              ? detail.txTruncated
                ? "Live from Helius · most recent 200"
                : "Live from Helius"
              : "Seed rollup (add HELIUS_API_KEY for full per-tx history)"}
          </span>
        </div>
        <div className="rounded-xl border border-[var(--border)] bg-[var(--panel)] p-2">
          <TxTimeline txs={detail.txs} />
        </div>
      </div>
    </>
  );
}

const ACCENT: Record<string, string> = {
  emerald: "text-emerald-400",
  rose: "text-rose-400",
  violet: "text-violet-300",
  amber: "text-amber-400",
  default: "text-neutral-100",
};

function Card({
  label,
  value,
  sub,
  accent = "default",
}: {
  label: string;
  value: string;
  sub?: string;
  accent?: string;
}) {
  return (
    <div className="rounded-xl border border-[var(--border)] bg-[var(--panel)] p-4">
      <div className="text-xs font-medium uppercase tracking-wide text-neutral-500">
        {label}
      </div>
      <div
        className={`mt-1 font-mono text-xl font-semibold tabular-nums ${
          ACCENT[accent] ?? ACCENT.default
        }`}
      >
        {value}
      </div>
      {sub && <div className="mt-0.5 text-xs text-neutral-500">{sub}</div>}
    </div>
  );
}
