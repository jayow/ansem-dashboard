# Airdrop indexer

`index-airdrops.mjs` builds the airdrop catalog (`src/data/airdrops.json`) that
the app reads. It is a real indexer: everything comes from Solana + Jupiter,
with **no ansem.io dependency**.

| Field | Source (on-chain unless noted) |
|-------|--------------------------------|
| distributors, reserves, claim counts | `getProgramAccounts` on the merkle program `2QtPjDPbisDjPYRJZ8sDZVA88QxZozQC9C4KrgtZjgaz` |
| claims-open status | distributor account byte 136 (`1` = graduated/open) |
| snapshot time | distributor account's init transaction blockTime |
| name / symbol / image | Metaplex token metadata (+ its IPFS uri for the image) |
| price | Jupiter price v3 (market quote; not an on-chain fact) |
| allocation rate | `airdrop-rates.json` overlay (calibrated per-coin from on-chain claims); uncalibrated coins estimated from the eligible pool of the nearest-in-time calibrated coin |

## Run

```bash
npm run index          # incremental: reuse immutable fields, refresh reserves/claims/status/prices
npm run index -- --full  # re-derive everything from chain (slower; needs a non-rate-limited RPC)
```

Uses `HELIUS_API_KEY` from `.env.local` (falls back to public mainnet RPC, which
rate-limits). The app re-reads the file every ~2 min, so a fresh run goes live
without a rebuild.

## Calibrate rates

Allocation = `$ANSEM held at snapshot × per-coin rate` (strictly linear). But the
rate differs per coin because the eligible-$ANSEM pool varies ~2× between
launches, so a single constant is wrong. `calibrate-rates.py` derives each open
coin's exact rate from its own on-chain claim receipts:

```bash
python3 scripts/calibrate-rates.py   # needs solders + certifi; writes airdrop-rates.json
```

It uses the **stable-holder method**: pick a claimer whose $ANSEM hasn't moved
since the coin's snapshot (so current balance == snapshot balance), then
`rate = receipt_amount / balance`. This matches ansem's actual payouts exactly.
Do NOT calibrate off a wallet whose balance changed around the snapshot — that
was an earlier bug that put rates ~18-100% low. Run it after `npm run index`
(so snapshot times are populated), then run `npm run index` again to merge.

## Schedule it

The catalog goes stale as new coins launch (that is what "indexing" fixes). Run
it on a timer, e.g. crontab every 10 minutes:

```
*/10 * * * * cd /Users/jakeolaso/ansem-dashboard && /usr/bin/env npm run index >> /tmp/ansem-index.log 2>&1
```

## Notes / limits

- **Snapshot time** from the init tx is a few minutes *after* the true holder
  snapshot, so eligibility can be wrong only for a wallet that moved $ANSEM
  within ~10 min of a launch's snapshot.
- **Rates**: exact for coins in `airdrop-rates.json` (calibrated from claims);
  the rest are pro-rata estimates (shown as `~est` in the UI) and are least
  accurate for the very first launches, when the eligible pool was still ramping.
- **Price** always needs a market source; Jupiter is used and is independent of
  ansem.io. Dead/illiquid coins may return no price.
