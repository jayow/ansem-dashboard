# Deployment: Vercel (app) + Railway (refresh worker)

The catalog data can't be refreshed inside Vercel — serverless functions can't
write files at runtime and **can't run the headed browser** ansem.io's Cloudflare
requires. So the work is split:

```
Railway worker  ──serves /catalog──►  Vercel app  ──live per request──►  Helius RPC
(refresh loop:                        (Next.js:                          (wallet
 on-chain + Jupiter +                  reads CATALOG_URL,                 eligibility,
 ansem browser pull)                   wallet checks live)                claims, balance)
```

- **Wallet checks** run on Vercel as-is (they call Helius at request time).
- **The catalog** (airdrops, stats, tiers, rates) is produced by the Railway
  worker and fetched by the app via `CATALOG_URL`.

## Vercel (the app)

1. Import the repo. It builds as a normal Next.js app.
2. Env vars:
   - `HELIUS_API_KEY` — for live wallet checks.
   - `CATALOG_URL` — the Railway worker's catalog endpoint, e.g.
     `https://<your-worker>.up.railway.app/catalog`.
   If `CATALOG_URL` is unset, the app serves the `src/data/airdrops.json`
   committed at build time (so it still works, just not auto-fresh).

## Railway (the refresh worker)

1. New service from the same repo. **Settings → Build → Dockerfile Path:**
   `worker/Dockerfile`.
2. Env vars:
   - `HELIUS_API_KEY` (required)
   - `REFRESH_MINUTES` (optional, default 15)
3. It exposes an HTTP server:
   - `GET /catalog` — the full catalog JSON (point `CATALOG_URL` here)
   - `GET /rates` — the rate overlay
   - `GET /health` — status + last refresh
4. On start and every `REFRESH_MINUTES` it runs `scripts/refresh.sh` under Xvfb:
   ansem browser pull (tiers, claim counts, root-set times) → on-chain indexer
   (distributors, reserves, claims, prices, Metaplex) → rate calibration.

Commit the current `src/data/*.json` so a fresh container starts warm (otherwise
the first run re-derives root-set times for every coin).

### ⚠️ Verify Cloudflare first

Headless browsers do **not** pass ansem's Cloudflare; the worker runs headed
Chromium under Xvfb, which usually does. Confirm on Railway early:

```
railway run bash -c 'xvfb-run -a python3 scripts/pull-ansem.py'
```

It should print `pull-ansem: 1107 coins, 10 tiered, ...`. If Cloudflare blocks
it (`Cloudflare not cleared`), options are a residential-proxy/scraping browser
service, or run the pull on a machine with a real display and push data to the
worker's volume.

## Local alternative (no Railway)

`npm run refresh` runs the whole pipeline locally (macOS uses real Chrome). A
LaunchAgent template is at `scripts/com.hanyon.ansem-airdrop-refresh.plist` if
you'd rather cron it on your own machine and commit `src/data/*.json` to git.
