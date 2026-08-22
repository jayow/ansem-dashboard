// Network-wide airdrop stats, computed from the catalog. All token/$ figures
// are on-chain (reserve + claimed amount + price); the claimer count comes from
// ansem's field (not stored in the distributor account).
import { getCatalog, type AirdropEntry } from "./catalog";

export type CoinStat = {
  entry: AirdropEntry;
  reserve: number;
  claimed: number;
  unclaimed: number;
  reserveUsd: number;
  claimedUsd: number;
  unclaimedUsd: number;
  pctClaimed: number; // by token amount
};

export type AirdropStats = {
  coins: number;
  openCoins: number;
  airdroppedUsd: number;
  claimedUsd: number;
  unclaimedUsd: number;
  pctClaimedUsd: number;
  totalClaims: number; // claim actions across all coins
  openSlots: number; // eligible allocations on currently-claimable coins
  maxHolders: number; // largest tree = ~ eligible $ANSEM holders
  rows: CoinStat[];
};

export async function getStats(): Promise<AirdropStats> {
  const cat = await getCatalog();
  let airdroppedUsd = 0,
    claimedUsd = 0,
    unclaimedUsd = 0,
    totalClaims = 0,
    openSlots = 0,
    openCoins = 0,
    maxHolders = 0;

  const rows: CoinStat[] = cat.airdrops.map((entry) => {
    const dec = 10 ** entry.decimals;
    const reserve = Number(entry.reserveRaw) / dec;
    const claimed = Number(entry.claimedRaw) / dec;
    const unclaimed = Math.max(0, reserve - claimed);
    const price = entry.priceUsd ?? 0;
    const reserveUsd = reserve * price;
    const claimedUsd_ = claimed * price;
    const unclaimedUsd_ = unclaimed * price;

    airdroppedUsd += reserveUsd;
    claimedUsd += claimedUsd_;
    unclaimedUsd += unclaimedUsd_;
    totalClaims += entry.claimedCount;
    if (entry.claimsOpen) {
      openCoins += 1;
      openSlots += entry.numLeaves;
    }
    if (entry.numLeaves > maxHolders) maxHolders = entry.numLeaves;

    return {
      entry,
      reserve,
      claimed,
      unclaimed,
      reserveUsd,
      claimedUsd: claimedUsd_,
      unclaimedUsd: unclaimedUsd_,
      pctClaimed: reserve > 0 ? claimed / reserve : 0,
    };
  });

  return {
    coins: cat.count,
    openCoins,
    airdroppedUsd,
    claimedUsd,
    unclaimedUsd,
    pctClaimedUsd: airdroppedUsd > 0 ? claimedUsd / airdroppedUsd : 0,
    totalClaims,
    openSlots,
    maxHolders,
    rows,
  };
}
