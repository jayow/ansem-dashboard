# Pulls the ansem.io API data that isn't available on-chain and writes the
# overlay files the indexer merges: tiers, claimer counts, and root-set (merkle
# tree build) times. ansem.io is behind Cloudflare, which only a real headed
# Chrome passes, so this launches Chrome with an off-screen window. Everything
# else in the pipeline (reserves/claims/prices/rates) is on-chain and headless.
#
# Run: python3 scripts/pull-ansem.py    (part of `npm run refresh`)
import json, time, os, urllib.request, ssl
from playwright.sync_api import sync_playwright

ROOT = os.path.join(os.path.dirname(__file__), "..")
DATA = os.path.join(ROOT, "src", "data")
PROFILE = os.path.join(ROOT, ".cf-profile")
try:
    import certifi
    CTX = ssl.create_default_context(cafile=certifi.where())
except Exception:
    CTX = ssl._create_unverified_context()

KEY = os.environ.get("HELIUS_API_KEY")
_envfile = os.path.join(ROOT, ".env.local")
if not KEY and os.path.exists(_envfile):
    for line in open(_envfile):
        if line.startswith("HELIUS_API_KEY="):
            KEY = line.split("=", 1)[1].strip()
RPC = f"https://mainnet.helius-rpc.com/?api-key={KEY}" if KEY else "https://api.mainnet-beta.solana.com"


def solana(method, params):
    body = json.dumps({"jsonrpc": "2.0", "id": 1, "method": method, "params": params}).encode()
    req = urllib.request.Request(RPC, data=body, headers={"Content-Type": "application/json"})
    for i in range(6):
        try:
            return json.load(urllib.request.urlopen(req, timeout=30, context=CTX)).get("result")
        except Exception:
            time.sleep(min(6, 0.6 * 2 ** i))
    return None


# Real headed Chrome passes ansem's Cloudflare; headless does not. On macOS use
# the "chrome" channel with an off-screen window; on Linux (Railway) run under
# Xvfb with bundled chromium (set PW_CHANNEL="" and wrap with xvfb-run).
PW_CHANNEL = os.environ.get("PW_CHANNEL", "chrome")  # "" -> playwright chromium
PW_HEADLESS = os.environ.get("PW_HEADLESS", "0") == "1"


def main():
    with sync_playwright() as p:
        launch = dict(
            headless=PW_HEADLESS,
            viewport={"width": 1200, "height": 800}, locale="en-US",
            args=["--window-position=-2400,-2400", "--disable-blink-features=AutomationControlled"],
        )
        if PW_CHANNEL:
            launch["channel"] = PW_CHANNEL
        ctx = p.chromium.launch_persistent_context(PROFILE, **launch)
        pg = ctx.pages[0] if ctx.pages else ctx.new_page()
        pg.goto("https://ansem.io/airdrop", wait_until="domcontentloaded", timeout=60000)
        dl = time.time() + 60
        while time.time() < dl:
            if "just a moment" not in pg.title().lower() and pg.title().strip():
                break
            time.sleep(1)
        else:
            raise SystemExit("pull-ansem: Cloudflare not cleared (need a headed session)")

        def api(path):
            return pg.evaluate(
                """async (p) => { const r = await fetch(p); return { s: r.status, b: await r.text() }; }""",
                path,
            )

        # coins, paginated (list caps at 1000; offset pages through the rest)
        coins = {}
        off = 0
        while True:
            r = api("/api/coins" + (f"?offset={off}" if off else ""))
            if r["s"] != 200:
                break
            j = json.loads(r["b"])
            batch = j.get("coins", [])
            for c in batch:
                coins[c["mint"]] = c
            total = j.get("total", len(coins))
            if not batch or len(coins) >= total:
                break
            off += len(batch)
            time.sleep(0.3)

        ad = json.loads(api("/api/airdrops/onchain")["b"]).get("airdrops", [])
        ctx.close()

    # tiers: bronze -> gold, diamond -> diamond
    TMAP = {"bronze": "gold", "diamond": "diamond"}
    tiers = {m: TMAP[c.get("tier")] for m, c in coins.items() if c.get("tier") in TMAP}
    json.dump(tiers, open(os.path.join(DATA, "tiers.json"), "w"), indent=2)

    # claimer counts per airdrop
    counts = {a["mint"]: a.get("claimedCount", 0) for a in ad}
    json.dump(counts, open(os.path.join(DATA, "claim-counts.json"), "w"))

    # root-set times: setRoot tx blockTime, incremental (immutable once set)
    rspath = os.path.join(DATA, "rootset-times.json")
    rootset = json.load(open(rspath)) if os.path.exists(rspath) else {}
    todo = [a for a in ad if a.get("setRootSignature") and a["mint"] not in rootset]
    for a in todo:
        tx = solana("getTransaction", [a["setRootSignature"], {"maxSupportedTransactionVersion": 0, "encoding": "json"}])
        if tx and tx.get("blockTime"):
            rootset[a["mint"]] = tx["blockTime"]
    json.dump(rootset, open(rspath, "w"))

    print(f"pull-ansem: {len(coins)} coins, {len(tiers)} tiered, {len(counts)} counts, "
          f"{len(rootset)} root-set times (+{len(todo)} new)")


if __name__ == "__main__":
    main()
