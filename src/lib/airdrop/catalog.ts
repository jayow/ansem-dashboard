// The airdrop catalog: one entry per on-chain merkle distributor. Produced by
// the indexer (scripts/index-airdrops.mjs) from chain + Jupiter, written to
// src/data/airdrops.json. Read at runtime here so re-running the indexer updates
// the app without a rebuild; the bundled copy is the fallback.
import { unstable_cache } from "next/cache";
import { readFile } from "node:fs/promises";
import path from "node:path";
import seed from "@/data/airdrops.json";

export type AirdropEntry = {
  mint: string;
  distributor: string;
  ticker: string | null;
  name: string | null;
  image: string | null;
  snapshotTs: number | null; // unix seconds; when $ANSEM holders were snapshotted
  claimsOpen: boolean;
  status: string;
  reserveRaw: string; // total airdrop reserve, raw units
  claimedRaw: string; // amount claimed so far, raw units
  decimals: number;
  numLeaves: number; // eligible wallets in the merkle tree
  claimedCount: number; // wallets that have claimed (from ansem's field)
  priceUsd: number | null;
  ratePerAnsem: number; // tokens allocated per 1 $ANSEM held at snapshot
  rateKind: "calibrated" | "estimated";
  tier: "gold" | "diamond" | null; // ansem launch tier (off-chain)
};

export type Catalog = {
  program: string;
  ansemMint: string;
  totalEligibleAnsem: number;
  minHoldAnsem: number;
  decimals: number;
  generatedAt?: string;
  count: number;
  airdrops: AirdropEntry[];
};

const FILE = path.join(process.cwd(), "src", "data", "airdrops.json");

// Catalog source, in order of preference:
//   1. CATALOG_URL  — the refresh worker (e.g. Railway) serving live JSON. Used
//      in hosted/serverless deploys (Vercel) where the worker runs elsewhere.
//   2. local file   — the indexer's output on disk, for local dev.
//   3. bundled seed — the copy committed at build time, as a last resort.
// Cached ~2 min so scheduled refreshes go live without a redeploy.
export const getCatalog = unstable_cache(
  async (): Promise<Catalog> => {
    const url = process.env.CATALOG_URL;
    if (url) {
      try {
        const res = await fetch(url, { cache: "no-store" });
        if (res.ok) return (await res.json()) as Catalog;
      } catch {
        /* fall through to local/seed */
      }
    }
    try {
      return JSON.parse(await readFile(FILE, "utf8")) as Catalog;
    } catch {
      return seed as unknown as Catalog;
    }
  },
  ["airdrop-catalog"],
  { revalidate: 120 },
);
