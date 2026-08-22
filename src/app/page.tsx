import type { Metadata } from "next";
import { getStats } from "@/lib/airdrop/stats";
import { getCatalog } from "@/lib/airdrop/catalog";
import { fmtUsd, fmtInt, fmtPct, fmtRelTime } from "@/lib/format";
import WalletSearch from "@/components/airdrop/WalletSearch";
import StatsTable from "@/components/airdrop/StatsTable";

export const metadata: Metadata = {
  title: "ANSEM Airdrops · Checker & Stats",
  description:
    "Check any wallet's ANSEM launch airdrops and browse network-wide airdrop stats, read straight from the Solana chain.",
};

export default async function Home() {
  const [s, catalog] = await Promise.all([getStats(), getCatalog()]);

  return (
    <div className="space-y-12">
      {/* Airdrop checker */}
      <section className="card-accent p-7 sm:p-9">
        <h1 className="display text-3xl text-white sm:text-[2.5rem]">Check your ANSEM airdrops</h1>
        <p className="mt-2.5 max-w-2xl text-[15px] leading-relaxed text-[var(--muted)]">
          Paste any Solana wallet to see what it&apos;s owed, already claimed, and can still claim
          across every ansem.io launch. Computed live from the chain, no login.
        </p>
        <div className="mt-5">
          <WalletSearch />
        </div>
      </section>

      {/* Global stats */}
      <section className="space-y-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="display text-2xl text-white sm:text-3xl">Airdrop stats</h2>
          <span className="text-[13px] text-[var(--muted-2)]">
            {fmtInt(s.coins)} launches · {fmtInt(s.openCoins)} claimable
            {catalog.generatedAt && <> · indexed {fmtRelTime(catalog.generatedAt)}</>}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <Tile label="Airdropped" value={fmtUsd(s.airdroppedUsd)} sub={`across ${fmtInt(s.coins)} launches`} />
          <Tile label="Claimed" value={fmtUsd(s.claimedUsd)} sub={`${fmtPct(s.pctClaimedUsd)} of value · ${fmtInt(s.totalClaims)} claims`} accent="gold" />
          <Tile label="Unclaimed" value={fmtUsd(s.unclaimedUsd)} sub={`${fmtPct(1 - s.pctClaimedUsd)} still out`} />
          <Tile label="Eligible wallets" value={`~${fmtInt(s.maxHolders)}`} sub="Holders in a typical snapshot" />
        </div>

        <div className="space-y-3 pt-3">
          <h3 className="text-[15px] font-semibold tracking-tight text-white">Per token</h3>
          <StatsTable rows={s.rows} />
        </div>

        <p className="max-w-3xl text-[13px] leading-relaxed text-[var(--muted-2)]">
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
    <div className="card p-5">
      <div className="label">{label}</div>
      <div className={`num mt-2 text-[1.7rem] font-semibold leading-none ${accent === "gold" ? "text-[var(--gold)]" : "text-white"}`}>{value}</div>
      {sub && <div className="mt-2 text-[13px] text-[var(--muted-2)]">{sub}</div>}
    </div>
  );
}
