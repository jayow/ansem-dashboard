// On-chain airdrop indexer. Reads everything from Solana + Jupiter, writes the
// catalog store (src/data/airdrops.json). No ansem.io dependency.
//
// Sources:
//   distributors, reserves, claim counts -> getProgramAccounts (the merkle program)
//   snapshot time                        -> distributor account's init transaction
//   name / symbol / image uri            -> Metaplex token metadata
//   price                                -> Jupiter price v3
//   allocation rate                      -> reserve / eligible-$ANSEM constant
//
// Immutable fields (snapshot time, name, image) are reused from the existing
// catalog so re-runs only fetch new launches; reserves/claims/prices refresh
// for everything each run. Schedule it (cron) to keep the store fresh.
//
// Run: node --env-file=.env.local scripts/index-airdrops.mjs
import { PublicKey } from "@solana/web3.js";
import { writeFileSync, readFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const __dirname = dirname(fileURLToPath(import.meta.url));
const OUT = join(__dirname, "..", "src", "data", "airdrops.json");
const RATES = join(__dirname, "..", "src", "data", "airdrop-rates.json");
const ROOTSET = join(__dirname, "..", "src", "data", "rootset-times.json");
const CLAIMCOUNTS = join(__dirname, "..", "src", "data", "claim-counts.json");
const TIERS = join(__dirname, "..", "src", "data", "tiers.json");

const PROGRAM = new PublicKey("2QtPjDPbisDjPYRJZ8sDZVA88QxZozQC9C4KrgtZjgaz");
const ANSEM_MINT = "9cRCn9rGT8V2imeM2BaKs13yhMEais3ruM3rPvTGpump";
const METAPLEX = new PublicKey("metaqbxxUerdq28cj1RbAWkYQm3ybzjb6a8bt518x1s");
const DECIMALS = 6;
// Measured eligible-$ANSEM total (implied by on-chain claims; ~0.5% spread).
// Drives allocation estimates; recalibrated by --calibrate.
const TOTAL_ELIGIBLE = 985_000_000;
const UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/126 Safari/537.36";

function rpcUrl() {
  const key = process.env.HELIUS_API_KEY;
  return key ? `https://mainnet.helius-rpc.com/?api-key=${key}` : "https://api.mainnet-beta.solana.com";
}

async function rpc(method, params) {
  let last;
  for (let i = 0; i < 9; i++) {
    try {
      const res = await fetch(rpcUrl(), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
      });
      if (res.status === 429) throw new Error("429");
      if (!res.ok) throw new Error(`${method} ${res.status}`);
      const j = await res.json();
      if (j.error) throw new Error(j.error.message);
      return j.result;
    } catch (e) {
      last = e;
      // Exponential backoff, longer for rate limits.
      await sleep(Math.min(10000, 600 * 2 ** i));
    }
  }
  throw last;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Bounded-concurrency map.
async function pool(items, limit, fn) {
  const out = new Array(items.length);
  let i = 0;
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (i < items.length) {
        const idx = i++;
        out[idx] = await fn(items[idx], idx);
      }
    }),
  );
  return out;
}

function decodeDistributor(pubkey, b64) {
  const raw = Buffer.from(b64, "base64");
  return {
    distributor: pubkey,
    mint: new PublicKey(raw.subarray(8, 40)).toBase58(),
    totalRaw: raw.readBigUInt64LE(104).toString(), // reserve
    claimedRaw: raw.readBigUInt64LE(112).toString(), // amount claimed so far
    numLeaves: Number(raw.readBigUInt64LE(120)), // eligible wallets in the tree
    // NB: the account stores the claimed *amount* (112) but not the claimer
    // *count* — that comes from the claim-counts overlay.
    // Byte 136 flips 0 -> 1 when the airdrop graduates and claims open.
    claimsOpen: raw.readUInt8(136) === 1,
  };
}

// Oldest signature's blockTime = distributor init ≈ holder snapshot (a few min later).
async function initTime(distributor) {
  let before;
  let last = null;
  for (let page = 0; page < 4; page++) {
    const chunk = await rpc("getSignaturesForAddress", [
      distributor,
      before ? { limit: 1000, before } : { limit: 1000 },
    ]);
    if (!chunk?.length) break;
    last = chunk[chunk.length - 1];
    if (chunk.length < 1000) break;
    before = last.signature;
  }
  return last?.blockTime ?? null;
}

function metadataPda(mint) {
  const [pda] = PublicKey.findProgramAddressSync(
    [Buffer.from("metadata"), METAPLEX.toBuffer(), new PublicKey(mint).toBuffer()],
    METAPLEX,
  );
  return pda.toBase58();
}

function decodeMetadata(b64) {
  const raw = Buffer.from(b64, "base64");
  let off = 1 + 32 + 32; // key + update_auth + mint
  const rstr = () => {
    const len = raw.readUInt32LE(off);
    const s = raw.subarray(off + 4, off + 4 + len).toString("utf8").replace(/\0+$/g, "").trim();
    off += 4 + len;
    return s;
  };
  return { name: rstr(), symbol: rstr(), uri: rstr() };
}

async function resolveImage(uri) {
  if (!uri) return null;
  try {
    const res = await fetch(uri, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(12000) });
    if (!res.ok) return null;
    const j = await res.json();
    return j?.image ?? null;
  } catch {
    return null;
  }
}

async function jupiterPrices(mints) {
  const prices = {};
  for (let i = 0; i < mints.length; i += 50) {
    const batch = mints.slice(i, i + 50);
    try {
      const res = await fetch(`https://lite-api.jup.ag/price/v3?ids=${batch.join(",")}`, {
        headers: { "User-Agent": UA, Accept: "application/json" },
      });
      if (res.ok) {
        const d = await res.json();
        for (const m of batch) {
          const v = d?.[m]?.usdPrice;
          if (typeof v === "number") prices[m] = v;
        }
      }
    } catch {
      /* skip batch */
    }
    await sleep(150);
  }
  return prices;
}

async function main() {
  const t0 = Date.now();
  const full = process.argv.includes("--full");
  const prev = !full && existsSync(OUT) ? JSON.parse(readFileSync(OUT, "utf8")) : { airdrops: [] };
  const prevByMint = new Map(prev.airdrops.map((a) => [a.mint, a]));
  if (full) console.log("full rebuild: deriving all fields from chain");
  // Exact rate overlay, calibrated from on-chain claim receipts.
  const calib = existsSync(RATES) ? JSON.parse(readFileSync(RATES, "utf8")).rates ?? {} : {};
  // Eligibility snapshot = when the merkle root was set (ansem snapshots holders
  // at tree-build time, days after coin creation), keyed by mint. Coins whose
  // root isn't set yet fall back to the most recent tree-build (~now), so a
  // current $ANSEM holder shows eligible for them.
  const rootset = existsSync(ROOTSET) ? JSON.parse(readFileSync(ROOTSET, "utf8")) : {};
  const rootTimes = Object.values(rootset).filter((t) => typeof t === "number");
  const maxRoot = rootTimes.length ? Math.max(...rootTimes) : null;
  // Claimer counts aren't in the distributor account; sourced from ansem's field.
  const claimCounts = existsSync(CLAIMCOUNTS) ? JSON.parse(readFileSync(CLAIMCOUNTS, "utf8")) : {};
  // Launch tier (gold/diamond) — ansem's off-chain field, only for tiered coins.
  const tiers = existsSync(TIERS) ? JSON.parse(readFileSync(TIERS, "utf8")) : {};

  console.log("fetching distributors…");
  const accounts = await rpc("getProgramAccounts", [
    PROGRAM.toBase58(),
    { encoding: "base64", filters: [{ dataSize: 139 }] },
  ]);
  const dists = accounts.map((a) => decodeDistributor(a.pubkey, a.account.data[0]));
  console.log(`  ${dists.length} distributors`);

  // Snapshot times: reuse known, fetch only new (immutable).
  const needTime = dists.filter((d) => !prevByMint.get(d.mint)?.snapshotTs);
  console.log(`snapshot times: ${needTime.length} new to fetch…`);
  const times = new Map();
  await pool(needTime, 4, async (d) => {
    times.set(d.mint, await initTime(d.distributor));
  });

  // Metaplex metadata (batched); reuse image if known, else resolve uri.
  console.log("metadata (Metaplex)…");
  const pdas = dists.map((d) => metadataPda(d.mint));
  const metaByMint = new Map();
  for (let i = 0; i < pdas.length; i += 100) {
    const batch = pdas.slice(i, i + 100);
    const infos = await rpc("getMultipleAccounts", [batch, { encoding: "base64" }]);
    (infos?.value ?? []).forEach((info, j) => {
      if (info?.data?.[0]) metaByMint.set(dists[i + j].mint, decodeMetadata(info.data[0]));
    });
  }
  const needImg = dists.filter((d) => prevByMint.get(d.mint)?.image === undefined || prevByMint.get(d.mint)?.image === null);
  console.log(`images: resolving ${needImg.length}…`);
  const imgByMint = new Map();
  await pool(needImg, 12, async (d) => {
    const uri = metaByMint.get(d.mint)?.uri;
    imgByMint.set(d.mint, await resolveImage(uri));
  });

  console.log("prices (Jupiter)…");
  const prices = await jupiterPrices(dists.map((d) => d.mint));

  // Eligible-$ANSEM pool varies a lot per coin, so a single constant is wrong.
  // Build a time series of the pool implied by calibrated coins
  // (eligible = reserve / calibrated_rate), then estimate uncalibrated coins
  // from the nearest calibrated coin in time.
  const snapOf = (d) => rootset[d.mint] ?? maxRoot ?? times.get(d.mint) ?? prevByMint.get(d.mint)?.snapshotTs ?? null;
  const eligCurve = dists
    .filter((d) => calib[d.mint] > 0 && snapOf(d))
    .map((d) => ({ ts: snapOf(d), elig: Number(d.totalRaw) / 10 ** DECIMALS / calib[d.mint] }))
    .sort((a, b) => a.ts - b.ts);
  const eligibleAt = (ts) => {
    if (!eligCurve.length) return TOTAL_ELIGIBLE;
    if (ts == null) return eligCurve[Math.floor(eligCurve.length / 2)].elig;
    let best = eligCurve[0];
    for (const p of eligCurve) if (Math.abs(p.ts - ts) < Math.abs(best.ts - ts)) best = p;
    return best.elig;
  };

  const airdrops = dists.map((d) => {
    const old = prevByMint.get(d.mint) ?? {};
    const meta = metaByMint.get(d.mint) ?? {};
    const reserveUi = Number(d.totalRaw) / 10 ** DECIMALS;
    const snapshotTs = rootset[d.mint] ?? maxRoot ?? times.get(d.mint) ?? old.snapshotTs ?? null;
    const image = old.image ?? imgByMint.get(d.mint) ?? null;
    return {
      mint: d.mint,
      distributor: d.distributor,
      ticker: meta.symbol || old.ticker || null,
      name: meta.name || old.name || null,
      image,
      snapshotTs,
      claimsOpen: d.claimsOpen,
      status: d.claimsOpen ? "graduated" : "root_set",
      reserveRaw: d.totalRaw,
      claimedRaw: d.claimedRaw,
      decimals: DECIMALS,
      numLeaves: d.numLeaves,
      claimedCount: claimCounts[d.mint] ?? 0,
      tier: tiers[d.mint] ?? null, // "gold" | "diamond" | null
      priceUsd: prices[d.mint] ?? null,
      ratePerAnsem: calib[d.mint] ?? reserveUi / eligibleAt(snapshotTs),
      rateKind: calib[d.mint] ? "calibrated" : "estimated",
    };
  });
  airdrops.sort((a, b) => (a.snapshotTs ?? 0) - (b.snapshotTs ?? 0));

  const out = {
    program: PROGRAM.toBase58(),
    ansemMint: ANSEM_MINT,
    totalEligibleAnsem: TOTAL_ELIGIBLE,
    minHoldAnsem: 100,
    decimals: DECIMALS,
    generatedAt: new Date().toISOString(),
    count: airdrops.length,
    airdrops,
  };
  writeFileSync(OUT, JSON.stringify(out));
  console.log(
    `wrote ${airdrops.length} airdrops | ${airdrops.filter((a) => a.snapshotTs).length} timed | ` +
      `${airdrops.filter((a) => a.priceUsd).length} priced | ${airdrops.filter((a) => a.image).length} imaged | ` +
      `${airdrops.filter((a) => a.claimsOpen).length} open | ${((Date.now() - t0) / 1000).toFixed(1)}s`,
  );
}

main().catch((e) => {
  console.error("indexer failed:", e);
  process.exit(1);
});
