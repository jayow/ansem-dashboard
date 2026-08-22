import type { Metadata } from "next";
import { getStats } from "@/lib/airdrop/stats";
import { getCatalog } from "@/lib/airdrop/catalog";
import { fmtUsd, fmtInt, fmtPct, fmtRelTime } from "@/lib/format";
import WalletSearch from "@/components/airdrop/WalletSearch";
import StatsTable from "@/components/airdrop/StatsTable";

export const metadata: Metadata = {
  title: "ANSEM Airdrops · Checker & Stats",
  description:
    "Check any wallet's ANSEM launch airdrops and browse network-wide airdrop stats — read straight from the Solana chain.",
};

export default async function Home() {
  const [s, catalog] = await Promise.all([getStats(), getCatalog()]);

  return (
    <div className="space-y-10">
      {/* Airdrop checker */}
      <section className="rounded-2xl border border-[var(--gold)]/25 bg-[var(--gold)]/[0.04] p-6 sm:p-7">
        <h1 className="display text-2xl text-neutral-50 sm:text-3xl">Check your ANSEM airdrops</h1>
        <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-neutral-400">
          Paste any Solana wallet to see what it&apos;s owed, already claimed, and can still claim
          across every ansem.io launch — computed live from the chain, no login.
        </p>
        <div className="mt-4">
          <WalletSearch />
        </div>
      </section>

      {/* Global stats */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="display text-2xl text-neutral-50 sm:text-3xl">Airdrop stats</h2>
          <span className="text-xs text-neutral-500">
            {fmtInt(s.coins)} launches · {fmtInt(s.openCoins)} claimable
            {catalog.generatedAt && <> · indexed {fmtRelTime(catalog.generatedAt)}</>}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Tile label="Airdropped" value={fmtUsd(s.airdroppedUsd)} sub={`across ${fmtInt(s.coins)} launches`} />
          <Tile label="Claimed" value={fmtUsd(s.claimedUsd)} sub={`${fmtPct(s.pctClaimedUsd)} of value · ${fmtInt(s.totalClaims)} claims`} accent="gold" />
          <Tile label="Unclaimed" value={fmtUsd(s.unclaimedUsd)} sub={`${fmtPct(1 - s.pctClaimedUsd)} still out`} />
          <Tile label="Eligible wallets" value={`~${fmtInt(s.maxHolders)}`} sub="Holders in a typical snapshot" />
        </div>

        <div className="space-y-2 pt-2">
          <h3 className="text-sm font-semibold tracking-tight text-neutral-200">Per token</h3>
          <StatsTable rows={s.rows} />
        </div>

        <p className="text-xs leading-relaxed text-neutral-600">
          Reserve, claimed amount, and eligible count come from each distributor on-chain; prices
          from Jupiter; claimer counts from ansem&apos;s field. Unclaimed = reserve − claimed.
          &quot;% claimed&quot; is by token amount and only shown once a coin&apos;s claims open.
        </p>
      </section>
    </div>
  );
}

function Tile({ label, value, sub, accent = "default" }: { label: string; value: string; sub?: string; accent?: "default" | "gold" }) {
  return (
    <div className="rounded-xl border border-[var(--border)] bg-[var(--panel)] p-4">
      <div className="text-xs font-medium uppercase tracking-wide text-neutral-500">{label}</div>
      <div className={`mono mt-1 text-2xl font-semibold tabular-nums ${accent === "gold" ? "text-[var(--gold)]" : "text-neutral-100"}`}>{value}</div>
      {sub && <div className="mt-0.5 text-xs text-neutral-500">{sub}</div>}
    </div>
  );
}
