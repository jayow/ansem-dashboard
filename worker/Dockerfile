# Railway worker: refreshes the airdrop catalog (on-chain indexer + Jupiter +
# the Cloudflare-gated ansem pull via a real browser under Xvfb) and serves it
# to the Vercel app. Build context = repo root:
#   Railway service -> Dockerfile path: worker/Dockerfile
#
# Required env: HELIUS_API_KEY. Optional: REFRESH_MINUTES (default 15).
FROM mcr.microsoft.com/playwright/python:v1.48.0-jammy

WORKDIR /app

# Node 20 (the base image ships Python + playwright browsers + Xvfb + system libs).
RUN apt-get update \
 && apt-get install -y --no-install-recommends curl xvfb \
 && curl -fsSL https://deb.nodesource.com/setup_20.x | bash - \
 && apt-get install -y --no-install-recommends nodejs \
 && rm -rf /var/lib/apt/lists/*

# Python deps for the ansem pull + rate calibration, and its chromium build.
RUN pip3 install --no-cache-dir playwright solders certifi base58 \
 && python3 -m playwright install chromium

# App + worker code and node deps (web3.js etc. used by the indexer).
COPY package.json package-lock.json* ./
RUN npm install --omit=dev --no-audit --no-fund
COPY . .

# Linux: no "chrome" channel; use bundled chromium, headed under Xvfb.
ENV PW_CHANNEL="" \
    PW_HEADLESS=0 \
    REFRESH_MINUTES=15

EXPOSE 8080
CMD ["node", "worker/serve.mjs"]
