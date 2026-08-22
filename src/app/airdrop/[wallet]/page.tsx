import Link from "next/link";
import { checkWallet } from "@/lib/airdrop/check";
import { getCatalog } from "@/lib/airdrop/catalog";
import { addrUrl } from "@/lib/explorer";
import { fmtToken, fmtUsd, fmtInt, shortAddr } from "@/lib/format";
import WalletSearch from "@/components/airdrop/WalletSearch";
import AllocationTable from "@/components/airdrop/AllocationTable";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export default async function AirdropWalletPage({
  params,
}: {
  params: Promise<{ wallet: string }>;
}) {
  const { wallet } = await params;
  const [res, catalog] = await Promise.all([checkWallet(wallet), getCatalog()]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3">
        <Link href="/" className="text-sm text-[var(--muted-2)] hover:text-[var(--muted)]">
          ← Checker &amp; stats
        </Link>
        <WalletSearch initial={wallet} />
      </div>

      {!res.valid ? (
        <Panel>
          <p className="text-sm text-[var(--muted)]">
            <span className="mono break-all text-white">{wallet}</span> is not a valid
            Solana address.
          </p>
        </Panel>
      ) : !res.rpcOk ? (
        <Panel>
          <p className="text-sm text-[var(--muted)]">
            Could not reach a Solana RPC to read this wallet. Set{" "}
            <code className="text-[var(--muted)]">HELIUS_API_KEY</code> for a reliable endpoint and
            try again.
          </p>
        </Panel>
      ) : (
        <>
          {/* Wallet header */}
          <Panel>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="label">Wallet</div>
                <a
                  href={addrUrl(wallet)}
                  target="_blank"
                  rel="noreferrer"
                  className="mono mt-0.5 block break-all text-sm text-[var(--gold)] hover:opacity-80"
                >
                  {wallet}
                </a>
              </div>
              <div className="text-right">
                <div className="label">
                  $ANSEM held now
                </div>
                <div className="num mt-1 text-xl font-semibold text-white">
                  {fmtToken(res.ansemNow)}
                </div>
              </div>
            </div>
          </Panel>

          {!res.hasAnsemAccount && res.summary.claimed === 0 ? (
            <Panel>
              <p className="text-sm text-[var(--muted)]">
                This wallet has never held $ANSEM, so it was not in any launch snapshot and has no
                airdrop allocations.
              </p>
            </Panel>
          ) : (
            <>
              {/* Headline: total claimable value */}
              <div className="card-accent p-6">
                <div className="label">
                  Claimable right now
                </div>
                <div className="num mt-2 text-[2.4rem] font-semibold leading-none text-[var(--gold)]">
                  {fmtUsd(res.summary.claimableUsd)}
                </div>
                <div className="mt-1 text-sm text-[var(--muted)]">
                  across {fmtInt(res.summary.claimable)} airdrop
                  {res.summary.claimable === 1 ? "" : "s"}
                  {res.summary.pending > 0 && (
                    <>
                      {" · "}
                      {fmtUsd(res.summary.pendingUsd)} more pending across {fmtInt(res.summary.pending)}{" "}
                      not-yet-open (est)
                    </>
                  )}
                </div>
              </div>

              {/* Summary tiles */}
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                <Tile
                  label="Claimable now"
                  value={fmtInt(res.summary.claimable)}
                  sub={`${fmtUsd(res.summary.claimableUsd)} at current prices`}
                  accent="gold"
                />
                <Tile
                  label="Already claimed"
                  value={fmtInt(res.summary.claimed)}
                  sub={res.summary.claimed ? `${fmtUsd(res.summary.claimedUsd)} value now` : "None yet"}
                />
                <Tile
                  label="Pending (not open)"
                  value={fmtInt(res.summary.pending)}
                  sub="Eligible, claims not open yet"
                />
                <Tile
                  label="Eligible in total"
                  value={fmtInt(res.summary.eligible)}
                  sub={`of ${fmtInt(catalog.count)} launches`}
                />
              </div>

              <AllocationTable rows={res.rows} />

              <p className="text-xs leading-relaxed text-[var(--muted-2)]">
                Read live from Solana: the merkle distributor program and this wallet&apos;s
                $ANSEM balance at each launch&apos;s snapshot. Nothing here touches ansem.io.
                Amounts on claimable/claimed drops are exact (calibrated against on-chain claims);
                rows marked <span className="text-[var(--muted-2)]">~est</span> are pending launches
                estimated pro-rata and firm up once their claims open.
                {res.timelineTruncated &&
                  " This wallet has a long $ANSEM history; only its most recent transactions were read, so very old snapshots may be approximate."}
              </p>
            </>
          )}
        </>
      )}
    </div>
  );
}

function Panel({ children }: { children: React.ReactNode }) {
  return (
    <div className="card p-6">{children}</div>
  );
}

function Tile({
  label,
  value,
  sub,
  accent = "default",
}: {
  label: string;
  value: string;
  sub?: string;
  accent?: "default" | "gold";
}) {
  return (
    <div className="card p-5">
      <div className="label">{label}</div>
      <div
        className={`num mt-2 text-[1.7rem] font-semibold leading-none ${
          accent === "gold" ? "text-[var(--gold)]" : "text-white"
        }`}
      >
        {value}
      </div>
      {sub && <div className="mt-0.5 text-xs text-[var(--muted-2)]">{sub}</div>}
    </div>
  );
}

export function generateMetadata({ params }: { params: Promise<{ wallet: string }> }) {
  return params.then(({ wallet }) => ({
    title: `${shortAddr(wallet)} · ANSEM airdrop check`,
  }));
}
