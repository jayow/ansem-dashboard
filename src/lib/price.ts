// Live ANSEM price. Tries Jupiter, then DexScreener, then Birdeye (if keyed),
// then a static fallback. Server-side only.
import { ANSEM_MINT, FALLBACK_PRICE_USD } from "./constants";
import type { PriceInfo } from "./types";

const REVALIDATE = 60; // seconds

async function fromJupiter(): Promise<number | null> {
  try {
    const res = await fetch(`https://lite-api.jup.ag/price/v3?ids=${ANSEM_MINT}`, {
      next: { revalidate: REVALIDATE },
    });
    if (!res.ok) return null;
    const data = await res.json();
    const p = data?.[ANSEM_MINT]?.usdPrice;
    return typeof p === "number" && p > 0 ? p : null;
  } catch {
    return null;
  }
}

async function fromDexScreener(): Promise<number | null> {
  try {
    const res = await fetch(
      `https://api.dexscreener.com/latest/dex/tokens/${ANSEM_MINT}`,
      { next: { revalidate: REVALIDATE } },
    );
    if (!res.ok) return null;
    const data = await res.json();
    const pairs: Array<{ priceUsd?: string; liquidity?: { usd?: number } }> =
      data?.pairs ?? [];
    if (!pairs.length) return null;
    // Most liquid pair is the most reliable mark.
    const best = pairs
      .filter((p) => p.priceUsd)
      .sort((a, b) => (b.liquidity?.usd ?? 0) - (a.liquidity?.usd ?? 0))[0];
    const p = best ? parseFloat(best.priceUsd as string) : NaN;
    return Number.isFinite(p) && p > 0 ? p : null;
  } catch {
    return null;
  }
}

async function fromBirdeye(): Promise<number | null> {
  const key = process.env.BIRDEYE_API_KEY;
  if (!key) return null;
  try {
    const res = await fetch(
      `https://public-api.birdeye.so/defi/price?address=${ANSEM_MINT}`,
      {
        headers: { "X-API-KEY": key, "x-chain": "solana" },
        next: { revalidate: REVALIDATE },
      },
    );
    if (!res.ok) return null;
    const data = await res.json();
    const p = data?.data?.value;
    return typeof p === "number" && p > 0 ? p : null;
  } catch {
    return null;
  }
}

export async function getPrice(): Promise<PriceInfo> {
  const jup = await fromJupiter();
  if (jup) return { usdPrice: jup, source: "jupiter", fetchedAt: new Date().toISOString() };

  const dex = await fromDexScreener();
  if (dex) return { usdPrice: dex, source: "dexscreener", fetchedAt: new Date().toISOString() };

  const be = await fromBirdeye();
  if (be) return { usdPrice: be, source: "birdeye", fetchedAt: new Date().toISOString() };

  return {
    usdPrice: FALLBACK_PRICE_USD,
    source: "fallback",
    fetchedAt: new Date().toISOString(),
  };
}
