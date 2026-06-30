// Helius client, standard RPC only (no Enhanced API, which is rate-limited).
// Live balance + per-tx ANSEM history via getSignaturesForAddress + getTransaction.
// Server-side only. No-ops gracefully when HELIUS_API_KEY is absent.
import { unstable_cache } from "next/cache";
import { ANSEM_MINT, ANSEM_SENDER, SOL_MINT } from "./constants";
import type { UserTx, UserTxKind } from "./types";

// SOL movement above this (in SOL) marks the SOL leg of a swap vs fee/rent dust.
const SOL_EPS = 0.005;
// Cap on how many ANSEM transactions we classify per wallet (newest first).
const TX_CAP = 200;

// DEX / aggregator program IDs. Their presence in a tx means it is a swap
// (buy/sell), not a plain transfer, even when the counter-asset is not SOL.
const DEX_PROGRAMS = new Set<string>([
  "6EF8rrecthR5Dkzon8Nwu78hRvfCKubJ14M5uBEwF6P", // pump.fun
  "pAMMBay6oceH9fJKBRHGP5D4bD4sWpmSwMn52FMfXEA", // PumpSwap AMM
  "675kPX9MHTjS2zt1qfr1NYHuzeLXfQM9H24wFSUt1Mp8", // Raydium AMM v4
  "CPMMoo8L3F4NbTegBCKVNunggL7H1ZpdTHKxQB5qKP1C", // Raydium CPMM
  "CAMMCzo5YL8w4VFF8KVHrK22GGUsp5VTaW7grrKgrWqK", // Raydium CLMM
  "LBUZKhRxPF3XUpBCjp4YzTKgLccjZhTSDM9YuVaPwxo", // Meteora DLMM
  "Eo7WjKq67rjJQSZxS6z3YkapzY3eMj6Xy8X5EQVn5UaB", // Meteora Dynamic AMM
  "JUP6LkbZbjS1jKKwapdHNy74zcZ3tLUZoi5QNyVTaV4", // Jupiter v6
  "whirLbMiicVdio4qvUfM5KAg6Ct8VwpYzGff3uctyCc", // Orca Whirlpool
]);

export function heliusConfigured(): boolean {
  return Boolean(process.env.HELIUS_API_KEY);
}

function rpcUrl(): string {
  return `https://mainnet.helius-rpc.com/?api-key=${process.env.HELIUS_API_KEY}`;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function rpc(method: string, params: any[]): Promise<any> {
  const res = await fetch(rpcUrl(), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`rpc ${method} ${res.status}`);
  const j = await res.json();
  if (j.error) throw new Error(j.error.message || "rpc error");
  return j.result;
}

// Finalized transactions are immutable, so cache them across requests.
const cachedGetTx = unstable_cache(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  async (sig: string): Promise<any> => {
    try {
      return await rpc("getTransaction", [
        sig,
        { maxSupportedTransactionVersion: 0, encoding: "jsonParsed" },
      ]);
    } catch {
      return null;
    }
  },
  ["ansem-getTransaction"],
  { revalidate: false },
);

// Current ANSEM balance for an owner, summed across token accounts. null = unknown.
export async function getAnsemBalance(owner: string): Promise<number | null> {
  if (!heliusConfigured()) return null;
  try {
    const r = await rpc("getTokenAccountsByOwner", [
      owner,
      { mint: ANSEM_MINT },
      { encoding: "jsonParsed" },
    ]);
    let total = 0;
    for (const a of r?.value ?? []) {
      const ui = a?.account?.data?.parsed?.info?.tokenAmount?.uiAmount;
      if (typeof ui === "number") total += ui;
    }
    return total;
  } catch {
    return null;
  }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function keysOf(tx: any): string[] {
  return (tx?.transaction?.message?.accountKeys ?? []).map(
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (k: any) => (typeof k === "string" ? k : k.pubkey),
  );
}

// All program ids invoked (top-level + inner), used to detect swaps.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function programIds(tx: any): string[] {
  const out: string[] = [];
  for (const i of tx?.transaction?.message?.instructions ?? []) {
    if (i?.programId) out.push(i.programId);
  }
  for (const grp of tx?.meta?.innerInstructions ?? []) {
    for (const i of grp?.instructions ?? []) if (i?.programId) out.push(i.programId);
  }
  return out;
}

// Sum an owner's balance of a mint from a pre/postTokenBalances array.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function balOf(arr: any[], owner: string, mint: string): number {
  let v = 0;
  for (const b of arr ?? []) {
    if (b.mint === mint && b.owner === owner) {
      v += b.uiTokenAmount?.uiAmount ?? 0;
    }
  }
  return v;
}

// Classify one ANSEM transaction from the owner's perspective.
async function classifyTx(sig: string, owner: string): Promise<UserTx | null> {
  const tx = await cachedGetTx(sig);
  if (!tx?.meta) return null;
  const meta = tx.meta;
  const delta =
    balOf(meta.postTokenBalances, owner, ANSEM_MINT) -
    balOf(meta.preTokenBalances, owner, ANSEM_MINT);
  if (Math.abs(delta) < 1e-9) return null;

  const keys = keysOf(tx);
  const idx = keys.indexOf(owner);
  // SOL leg = native SOL change + wrapped-SOL change.
  const nativeDelta =
    idx >= 0 ? (meta.postBalances[idx] - meta.preBalances[idx]) / 1e9 : 0;
  const wsolDelta =
    balOf(meta.postTokenBalances, owner, SOL_MINT) -
    balOf(meta.preTokenBalances, owner, SOL_MINT);
  const solDelta = nativeDelta + wsolDelta;

  const isSwap = programIds(tx).some((p) => DEX_PROGRAMS.has(p));
  const fromSender = keys.includes(ANSEM_SENDER);

  let kind: UserTxKind;
  let sol: number | null = null;
  if (isSwap) {
    // A DEX program is involved: ANSEM in == buy, ANSEM out == sell, even if the
    // counter-asset is a token rather than SOL.
    kind = delta > 0 ? "buy" : "sell";
    if (Math.abs(solDelta) > SOL_EPS) sol = Math.abs(solDelta);
  } else if (delta > 0) {
    kind = fromSender ? "received" : "transfer_in";
  } else {
    kind = "transfer_out";
  }

  return {
    signature: sig,
    time: new Date((tx.blockTime ?? 0) * 1000).toISOString(),
    kind,
    amount: Math.abs(delta),
    usd: null,
    sol,
    counterparty: null,
    source: "helius",
  };
}

// All of an owner's ANSEM token accounts: live ones plus the account credited
// in the airdrop tx (covers accounts later closed). Mirrors getAnsemBalance,
// which sums across all accounts.
async function ansemTokenAccounts(
  owner: string,
  airdropTx: string,
): Promise<string[]> {
  const set = new Set<string>();
  try {
    const accs = await rpc("getTokenAccountsByOwner", [
      owner,
      { mint: ANSEM_MINT },
      { encoding: "jsonParsed" },
    ]);
    for (const a of accs?.value ?? []) if (a?.pubkey) set.add(a.pubkey);
  } catch {
    /* keep going */
  }
  try {
    const tx = await cachedGetTx(airdropTx);
    const keys = keysOf(tx);
    for (const b of tx?.meta?.postTokenBalances ?? []) {
      if (b.mint === ANSEM_MINT && b.owner === owner) {
        const k = keys[b.accountIndex];
        if (k) set.add(k);
      }
    }
  } catch {
    /* keep going */
  }
  return [...set];
}

// Full ANSEM transaction timeline for an owner via standard RPC.
// truncated = true when the wallet has more ANSEM txs than TX_CAP.
export async function getAnsemTxs(
  owner: string,
  airdropTx: string,
): Promise<{ txs: UserTx[]; truncated: boolean }> {
  if (!heliusConfigured()) return { txs: [], truncated: false };
  try {
    const accounts = await ansemTokenAccounts(owner, airdropTx);
    if (!accounts.length) return { txs: [], truncated: false };

    // Signatures across all the wallet's ANSEM token accounts, deduped, with time.
    const seen = new Set<string>();
    const items: { sig: string; bt: number }[] = [];
    for (const acc of accounts) {
      let before: string | undefined;
      for (let page = 0; page < 6; page++) {
        const r = (await rpc("getSignaturesForAddress", [
          acc,
          { limit: 1000, ...(before ? { before } : {}) },
        ])) as { signature: string; err: unknown; blockTime: number }[];
        if (!r || r.length === 0) break;
        for (const s of r) {
          if (s.err === null && !seen.has(s.signature)) {
            seen.add(s.signature);
            items.push({ sig: s.signature, bt: s.blockTime ?? 0 });
          }
        }
        if (r.length < 1000) break;
        before = r[r.length - 1].signature;
      }
    }

    items.sort((a, b) => b.bt - a.bt);
    const truncated = items.length > TX_CAP;
    const capped = items.slice(0, TX_CAP);

    const out: UserTx[] = [];
    const CONC = 8;
    for (let i = 0; i < capped.length; i += CONC) {
      const batch = await Promise.all(
        capped.slice(i, i + CONC).map((it) =>
          classifyTx(it.sig, owner).catch((e) => {
            console.warn("classifyTx failed", it.sig, e);
            return null;
          }),
        ),
      );
      for (const t of batch) if (t) out.push(t);
    }
    out.sort((a, b) => Date.parse(b.time) - Date.parse(a.time));
    return { txs: out, truncated };
  } catch {
    return { txs: [], truncated: false };
  }
}
