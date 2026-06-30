// Assembles the per-recipient detail view. Server-side only.
import { getOne } from "./recipients";
import { enrich } from "./enrich";
import { getPrice } from "./price";
import { getAnsemBalance, getAnsemTxs, heliusConfigured } from "./helius";
import { parseTime } from "./format";
import type { RecipientSeed, UserDetail, UserTx } from "./types";

// When Helius isn't available, synthesize a timeline from the seed aggregates.
// The airdrop "received" event carries the real tx signature; buys/sells are
// rolled-up aggregates (Dune does not expose per-trade signatures here).
function seedTimeline(seed: RecipientSeed, price: number): UserTx[] {
  const txs: UserTx[] = [];

  txs.push({
    signature: seed.airdrop_tx,
    time: parseTime(seed.airdrop_time).toISOString(),
    kind: "received",
    amount: seed.airdrop_amount,
    usd: seed.airdrop_amount * price,
    counterparty: null,
    source: "seed",
  });

  if (seed.buys_before_count > 0) {
    txs.push({
      signature: `aggregate:buys:${seed.recipient}`,
      time: new Date(parseTime(seed.airdrop_time).getTime() - 1000).toISOString(),
      kind: "buy",
      amount: seed.bought_before_tokens,
      usd: seed.bought_before_usd,
      counterparty: null,
      source: "seed",
    });
  }

  if (seed.sells_count > 0) {
    txs.push({
      signature: `aggregate:sells:${seed.recipient}`,
      time: new Date(parseTime(seed.airdrop_time).getTime() + 1000).toISOString(),
      kind: "sell",
      amount: seed.sold_tokens,
      usd: seed.sold_usd,
      counterparty: null,
      source: "seed",
    });
  }

  txs.sort((a, b) => Date.parse(b.time) - Date.parse(a.time));
  return txs;
}

export async function getUserDetail(wallet: string): Promise<UserDetail> {
  const price = await getPrice();
  const seed = getOne(wallet);

  if (!seed) {
    return {
      recipient: wallet,
      found: false,
      seed: null,
      enriched: null,
      liveBalance: null,
      balanceSource: "seed",
      txs: [],
      txSource: "seed",
      txTruncated: false,
      price,
    };
  }

  const enriched = enrich(seed, price.usdPrice);

  // Overlay a live balance when Helius is configured.
  let liveBalance: number | null = null;
  let balanceSource: "seed" | "helius" = "seed";
  if (heliusConfigured()) {
    const b = await getAnsemBalance(wallet);
    if (b !== null) {
      liveBalance = b;
      balanceSource = "helius";
    }
  }

  // Prefer real parsed history; fall back to the seed aggregates.
  let txs: UserTx[];
  let txSource: "seed" | "helius";
  let txTruncated = false;
  const live = heliusConfigured()
    ? await getAnsemTxs(wallet, seed.airdrop_tx)
    : { txs: [], truncated: false };
  if (live.txs.length > 0) {
    // Show current USD value for received tokens and inbound transfers only.
    // Outbound transfers/trades render their SOL leg, not a current-value USD.
    txs = live.txs.map((t) =>
      t.usd === null && (t.kind === "received" || t.kind === "transfer_in")
        ? { ...t, usd: t.amount * price.usdPrice }
        : t,
    );
    txTruncated = live.truncated;
    // History is capped at TX_CAP newest ANSEM txs (see helius.ts). If the
    // airdrop receipt fell outside that window, inject it from the seed.
    if (!txs.some((t) => t.signature === seed.airdrop_tx)) {
      txs.push({
        signature: seed.airdrop_tx,
        time: parseTime(seed.airdrop_time).toISOString(),
        kind: "received",
        amount: seed.airdrop_amount,
        usd: seed.airdrop_amount * price.usdPrice,
        counterparty: null,
        source: "seed",
      });
      txs.sort((a, b) => Date.parse(b.time) - Date.parse(a.time));
    }
    txSource = "helius";
  } else {
    txs = seedTimeline(seed, price.usdPrice);
    txSource = "seed";
  }

  return {
    recipient: wallet,
    found: true,
    seed,
    enriched,
    liveBalance,
    balanceSource,
    txs,
    txSource,
    txTruncated,
    price,
  };
}
