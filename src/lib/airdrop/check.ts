// Live, on-chain airdrop check for any wallet. No ansem.io API involved.
//
// For each launched coin's merkle distributor we:
//   1. reconstruct the wallet's $ANSEM balance timeline (its token-account tx
//      history) so we know what it held at each coin's snapshot instant, and
//   2. derive the per-distributor "receipt" PDA to see what it already claimed.
// Eligibility = held >= MIN_HOLD $ANSEM at the snapshot. Allocation is the
// catalog's calibrated tokens-per-$ANSEM rate times the snapshot balance.
import { PublicKey } from "@solana/web3.js";
import { unstable_cache } from "next/cache";
import { ANSEM_MINT } from "@/lib/constants";
import { getCatalog, type AirdropEntry } from "./catalog";
import { rpc, getMultipleAccounts } from "./rpc";

const RECEIPT_SEED = Buffer.from("receipt");
// Cap on $ANSEM token-account transactions we read to rebuild the timeline.
const TX_CAP = 400;

export type AllocationRow = {
  entry: AirdropEntry;
  balanceAtSnapshot: number;
  eligible: boolean;
  allocation: number;
  allocationUsd: number | null;
  claimed: boolean;
  claimedAmount: number | null;
  claimedAt: number | null;
  state: "claimed" | "claimable" | "pending" | "ineligible";
};

export type WalletCheck = {
  address: string;
  valid: boolean;
  ansemNow: number;
  hasAnsemAccount: boolean;
  timelinePoints: number;
  timelineTruncated: boolean;
  rpcOk: boolean;
  rows: AllocationRow[];
  summary: {
    eligible: number;
    claimed: number;
    claimable: number;
    pending: number;
    claimableUsd: number;
    claimedUsd: number;
    pendingUsd: number;
  };
};

function isValidAddress(a: string): boolean {
  try {
    new PublicKey(a);
    return true;
  } catch {
    return false;
  }
}

// Finalized transactions are immutable: cache their $ANSEM balance effect.
const cachedTxBalances = unstable_cache(
  async (sig: string, owner: string): Promise<{ ts: number; bal: number } | null> => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const tx: any = await rpc("getTransaction", [
      sig,
      { maxSupportedTransactionVersion: 0, encoding: "jsonParsed" },
    ]).catch(() => null);
    if (!tx?.meta || !tx.blockTime) return null;
    const post = (tx.meta.postTokenBalances ?? []).find(
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (b: any) => b?.mint === ANSEM_MINT && b?.owner === owner,
    );
    if (!post) return null;
    const bal = Number(post.uiTokenAmount?.uiAmount ?? 0);
    return { ts: tx.blockTime, bal };
  },
  ["airdrop-tx-ansem-balance"],
  { revalidate: false },
);

type TimelinePoint = { ts: number; bal: number };

async function ansemTimeline(owner: string): Promise<{
  now: number;
  hasAccount: boolean;
  points: TimelinePoint[];
  truncated: boolean;
}> {
  const accts = await rpc("getTokenAccountsByOwner", [
    owner,
    { mint: ANSEM_MINT },
    { encoding: "jsonParsed" },
  ]);
  const value = accts?.value ?? [];
  let now = 0;
  const atas: string[] = [];
  for (const a of value) {
    now += Number(a?.account?.data?.parsed?.info?.tokenAmount?.uiAmount ?? 0);
    atas.push(a.pubkey);
  }
  if (atas.length === 0) return { now: 0, hasAccount: false, points: [], truncated: false };

  // Collect signatures across all $ANSEM token accounts (newest first).
  let sigs: { signature: string; blockTime: number | null }[] = [];
  for (const ata of atas) {
    let before: string | undefined;
    for (let page = 0; page < 5; page++) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const chunk: any[] = await rpc("getSignaturesForAddress", [
        ata,
        before ? { limit: 1000, before } : { limit: 1000 },
      ]);
      if (!chunk?.length) break;
      sigs.push(...chunk.map((s) => ({ signature: s.signature, blockTime: s.blockTime })));
      if (chunk.length < 1000) break;
      before = chunk[chunk.length - 1].signature;
    }
  }
  sigs = sigs.filter((s) => s.blockTime);
  const truncated = sigs.length > TX_CAP;
  // Keep the most recent TX_CAP.
  sigs.sort((a, b) => (b.blockTime ?? 0) - (a.blockTime ?? 0));
  sigs = sigs.slice(0, TX_CAP);

  const results = await Promise.all(
    sigs.map((s) => cachedTxBalances(s.signature, owner)),
  );
  const points = results
    .filter((r): r is TimelinePoint => r !== null)
    .sort((a, b) => a.ts - b.ts);
  return { now, hasAccount: true, points, truncated };
}

function balanceAt(points: TimelinePoint[], ts: number | null): number {
  if (ts === null || points.length === 0) return 0;
  let bal = 0;
  for (const p of points) {
    if (p.ts <= ts) bal = p.bal;
    else break;
  }
  return bal;
}

// Derive every distributor's receipt PDA for this wallet and read claim state.
async function readClaims(
  owner: string,
  airdrops: AirdropEntry[],
  program: PublicKey,
): Promise<Map<string, { amount: number; at: number }>> {
  const ownerKey = new PublicKey(owner);
  const pdas: string[] = [];
  const order: string[] = [];
  for (const e of airdrops) {
    const [pda] = PublicKey.findProgramAddressSync(
      [RECEIPT_SEED, new PublicKey(e.distributor).toBuffer(), ownerKey.toBuffer()],
      program,
    );
    pdas.push(pda.toBase58());
    order.push(e.mint);
  }
  const infos = await getMultipleAccounts(pdas);
  const out = new Map<string, { amount: number; at: number }>();
  infos.forEach((info, i) => {
    if (!info?.data?.[0]) return;
    const raw = Buffer.from(info.data[0], "base64");
    if (raw.length < 56) return;
    const amount = Number(raw.readBigUInt64LE(40)) / 1e6;
    const at = Number(raw.readBigUInt64LE(48));
    out.set(order[i], { amount, at });
  });
  return out;
}

export async function checkWallet(address: string): Promise<WalletCheck> {
  if (!isValidAddress(address)) {
    return emptyResult(address, false, false);
  }
  const catalog = await getCatalog();
  const program = new PublicKey(catalog.program);
  const minHold = catalog.minHoldAnsem;
  let timeline: Awaited<ReturnType<typeof ansemTimeline>>;
  let claims: Map<string, { amount: number; at: number }>;
  try {
    [timeline, claims] = await Promise.all([
      ansemTimeline(address),
      readClaims(address, catalog.airdrops, program),
    ]);
  } catch {
    return emptyResult(address, true, false);
  }

  const rows: AllocationRow[] = catalog.airdrops.map((entry) => {
    const bal = balanceAt(timeline.points, entry.snapshotTs);
    const eligible = bal >= minHold;
    const claim = claims.get(entry.mint);
    const claimed = Boolean(claim);
    const allocation = claimed ? claim!.amount : eligible ? bal * entry.ratePerAnsem : 0;
    const price = entry.priceUsd ?? null;
    const allocationUsd = price !== null ? allocation * price : null;
    let state: AllocationRow["state"];
    if (claimed) state = "claimed";
    else if (eligible) state = entry.claimsOpen ? "claimable" : "pending";
    else state = "ineligible";
    return {
      entry,
      balanceAtSnapshot: bal,
      eligible,
      allocation,
      allocationUsd,
      claimed,
      claimedAmount: claimed ? claim!.amount : null,
      claimedAt: claimed ? claim!.at : null,
      state,
    };
  });

  const summary = {
    eligible: rows.filter((r) => r.eligible || r.claimed).length,
    claimed: rows.filter((r) => r.state === "claimed").length,
    claimable: rows.filter((r) => r.state === "claimable").length,
    pending: rows.filter((r) => r.state === "pending").length,
    claimableUsd: sum(rows.filter((r) => r.state === "claimable").map((r) => r.allocationUsd)),
    claimedUsd: sum(rows.filter((r) => r.state === "claimed").map((r) => r.allocationUsd)),
    pendingUsd: sum(rows.filter((r) => r.state === "pending").map((r) => r.allocationUsd)),
  };

  return {
    address,
    valid: true,
    ansemNow: timeline.now,
    hasAnsemAccount: timeline.hasAccount,
    timelinePoints: timeline.points.length,
    timelineTruncated: timeline.truncated,
    rpcOk: true,
    rows,
    summary,
  };
}

function sum(xs: (number | null)[]): number {
  return xs.reduce<number>((a, x) => a + (x ?? 0), 0);
}

function emptyResult(address: string, valid: boolean, rpcOk: boolean): WalletCheck {
  return {
    address,
    valid,
    ansemNow: 0,
    hasAnsemAccount: false,
    timelinePoints: 0,
    timelineTruncated: false,
    rpcOk,
    rows: [],
    summary: { eligible: 0, claimed: 0, claimable: 0, pending: 0, claimableUsd: 0, claimedUsd: 0, pendingUsd: 0 },
  };
}
