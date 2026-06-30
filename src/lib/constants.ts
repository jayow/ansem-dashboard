// Core on-chain identifiers for the Ansem airdrop dashboard.

// The token Ansem airdrops: "The Black Bull" (symbol ANSEM), a pump.fun launch.
export const ANSEM_MINT = "9cRCn9rGT8V2imeM2BaKs13yhMEais3ruM3rPvTGpump";

// Ansem's sender wallet that distributes the airdrops.
export const ANSEM_SENDER = "GV6UUmNxz2RpKxmNAPadYKb7uQpszwqQAu3qLJxVdC52";

// Wrapped SOL, the quote asset for ANSEM DEX pools.
export const SOL_MINT = "So11111111111111111111111111111111111111112";

export const TOKEN = {
  name: "The Black Bull",
  symbol: "ANSEM",
  decimals: 6,
  mint: ANSEM_MINT,
} as const;

// When the bundled seed snapshot (balances + trades) was pulled from Dune.
// Live mode (Helius/Birdeye keys present) refreshes balances past this point.
export const SEED_SNAPSHOT_ISO = "2026-06-30T00:00:00Z";

// Used only when no live price source is reachable.
export const FALLBACK_PRICE_USD = 0.1489;

// Treat balances within this fraction of the airdrop as "untouched".
export const HOLD_EPSILON = 0.05;
