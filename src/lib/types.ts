// Shape of one row in src/data/seed.json (pulled + verified from Dune).
export type RecipientSeed = {
  recipient: string;
  airdrop_time: string; // e.g. "2026-06-29 18:53:13.000 UTC"
  airdrop_amount: number;
  airdrop_tx: string;
  current_balance: number;
  buys_before_count: number;
  bought_before_tokens: number;
  bought_before_usd: number;
  sells_count: number;
  sold_tokens: number;
  sold_usd: number;
  // Wallet creation (first on-chain tx, via Helius RPC) + pump.fun trading history.
  first_seen: string | null; // first on-chain transaction (creation/funding)
  wallet_age_days: number | null; // days since first_seen
  wallet_age_capped: boolean; // creation predates the RPC page cap, so age is a floor
  first_dex_trade: string | null; // earliest DEX trade (since 2024)
  total_trades: number; // all DEX trades since 2024
  pump_trades: number; // trades of pump.fun tokens, excluding ANSEM
  pump_tokens: number; // distinct pump.fun tokens traded, excluding ANSEM
  first_pump_trade: string | null;
  pump_before_airdrop: boolean; // traded a pump token before being airdropped
};

// What the recipient did with the airdrop.
//  holding  - still holds ~all of it, no DEX sells
//  sold     - sold some/all on a DEX
//  moved    - balance gone but never DEX-sold (transferred to CEX/another wallet)
//  partial  - reduced but still holds a meaningful chunk, no DEX sells
export type HolderStatus = "holding" | "sold" | "moved" | "partial";

// Seed row + values derived against the live price.
export type EnrichedRecipient = RecipientSeed & {
  status: HolderStatus;
  boughtBefore: boolean;
  airdropUsd: number; // airdrop_amount * price (value of the gift at current price)
  currentValueUsd: number; // current_balance * price (what they still hold)
  capturedUsd: number; // all DEX sell proceeds + current holdings (all ANSEM, not just the airdropped lot)
};

export type Kpis = {
  recipients: number;
  totalAirdropTokens: number;
  totalAirdropUsd: number;
  holding: number;
  sold: number;
  moved: number;
  partial: number;
  boughtBefore: number;
  boughtBeforeUsd: number;
  soldUsd: number;
  currentHeldTokens: number;
  currentHeldUsd: number;
  firstAirdrop: string;
  lastAirdrop: string;
};

export type PriceInfo = {
  usdPrice: number;
  source: string;
  fetchedAt: string;
};

// One row in a recipient's ANSEM transaction timeline (per-user page).
export type UserTxKind = "received" | "buy" | "sell" | "transfer_in" | "transfer_out";

export type UserTx = {
  signature: string;
  time: string; // ISO
  kind: UserTxKind;
  amount: number; // ANSEM tokens
  usd: number | null; // USD value when known
  sol?: number | null; // SOL leg of a buy/sell (from RPC balance delta)
  counterparty: string | null;
  source: "seed" | "helius" | "birdeye";
};

export type UserDetail = {
  recipient: string;
  found: boolean;
  seed: RecipientSeed | null;
  enriched: EnrichedRecipient | null;
  liveBalance: number | null; // from Helius when available
  balanceSource: "seed" | "helius";
  txs: UserTx[];
  txSource: "seed" | "helius";
  txTruncated: boolean; // true when the wallet has more ANSEM txs than the cap
  price: PriceInfo;
};
