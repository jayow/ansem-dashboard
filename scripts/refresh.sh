#!/usr/bin/env bash
# Full data refresh: ansem overlays (browser) + on-chain catalog + rate calibration.
# The ansem pull needs a headed browser (Cloudflare); if it can't run, the rest
# still refreshes the on-chain data so the catalog never goes fully stale.
set -uo pipefail
cd "$(dirname "$0")/.."

# Python with playwright/solders/certifi (Homebrew/system python3 usually lacks them).
PY="/Library/Frameworks/Python.framework/Versions/3.13/bin/python3"
[ -x "$PY" ] || PY="python3"

# node --env-file only when a local .env.local exists (Railway/Vercel inject env directly).
ENVFLAG=""
[ -f .env.local ] && ENVFLAG="--env-file=.env.local"

echo "[refresh $(date '+%Y-%m-%d %H:%M:%S')] start"

# 1. ansem API overlays (tiers, claim counts, root-set times) — headed browser.
"$PY" scripts/pull-ansem.py || echo "[refresh] pull-ansem failed; keeping existing overlays"

# 2. build catalog from chain + Jupiter, merging overlays.
node $ENVFLAG scripts/index-airdrops.mjs

# 3. calibrate per-coin rates from on-chain claims (incremental), then re-merge.
"$PY" scripts/calibrate-rates.py || echo "[refresh] calibrate failed; keeping existing rates"
node $ENVFLAG scripts/index-airdrops.mjs

echo "[refresh $(date '+%Y-%m-%d %H:%M:%S')] done"
