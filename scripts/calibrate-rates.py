# Calibrates per-coin tokens-per-$ANSEM rates from on-chain claim receipts using
# the stable-holder method (claimer whose $ANSEM is unchanged since the coin's
# snapshot, so current balance == snapshot balance). Writes airdrop-rates.json,
# the overlay the indexer merges. Run after `npm run index`.
import json,time,urllib.request,ssl,base64,struct,os
from solders.pubkey import Pubkey
import certifi
CTX=ssl.create_default_context(cafile=certifi.where())
_ROOT=os.path.join(os.path.dirname(__file__),"..")
KEY=os.environ.get("HELIUS_API_KEY")
_envfile=os.path.join(_ROOT,".env.local")
if not KEY and os.path.exists(_envfile):
    for line in open(_envfile):
        if line.startswith("HELIUS_API_KEY="): KEY=line.split("=",1)[1].strip()
RPC=f"https://mainnet.helius-rpc.com/?api-key={KEY}" if KEY else "https://api.mainnet-beta.solana.com"
ANSEM_MINT="9cRCn9rGT8V2imeM2BaKs13yhMEais3ruM3rPvTGpump"
PROG=Pubkey.from_string("2QtPjDPbisDjPYRJZ8sDZVA88QxZozQC9C4KrgtZjgaz")
OVERLAY=os.path.join(_ROOT,"src","data","airdrop-rates.json")

def rpc(m,p):
    b=json.dumps({"jsonrpc":"2.0","id":1,"method":m,"params":p}).encode()
    r=urllib.request.Request(RPC,data=b,headers={"Content-Type":"application/json"})
    last=None
    for i in range(9):
        try:
            j=json.load(urllib.request.urlopen(r,timeout=45,context=CTX))
            if "error" in j: raise RuntimeError(j["error"])
            return j["result"]
        except Exception as e:
            last=e; time.sleep(min(6,0.5*2**i))
    raise last

def receipt_amt(dist,wallet):
    pda,_=Pubkey.find_program_address([b"receipt",Pubkey.from_string(dist).__bytes__(),Pubkey.from_string(wallet).__bytes__()],PROG)
    info=rpc("getAccountInfo",[str(pda),{"encoding":"base64"}])
    if not info or not info.get("value"): return None
    return struct.unpack_from("<Q",base64.b64decode(info["value"]["data"][0]),40)[0]/1e6

def stable_balance(wallet,snap):
    """current $ANSEM balance IF the wallet had no $ANSEM tx after snap (so current==snap balance)."""
    ta=rpc("getTokenAccountsByOwner",[wallet,{"mint":ANSEM_MINT},{"encoding":"jsonParsed"}])["value"]
    if not ta: return None
    bal=sum(float(x["account"]["data"]["parsed"]["info"]["tokenAmount"]["uiAmount"] or 0) for x in ta)
    if bal<=0: return None
    # most recent signature across ATAs
    latest=0
    for x in ta:
        s=rpc("getSignaturesForAddress",[x["pubkey"],{"limit":1}])
        if s and s[0].get("blockTime"): latest=max(latest,s[0]["blockTime"])
    if latest and latest<=snap:  # no activity since snapshot -> current==snapshot balance
        return bal
    return None

def calibrate_coin(dist,snap):
    sigs=rpc("getSignaturesForAddress",[dist,{"limit":40}])
    tried=0
    for s in sigs:
        if tried>=12: break
        tx=rpc("getTransaction",[s["signature"],{"maxSupportedTransactionVersion":0,"encoding":"jsonParsed"}])
        if not tx: continue
        sg=next((k["pubkey"] for k in tx["transaction"]["message"]["accountKeys"] if k.get("signer")),None)
        if not sg: continue
        tried+=1
        amt=receipt_amt(dist,sg)
        if not amt: continue
        b=stable_balance(sg,snap)
        if b: return amt/b
    return None

cat=json.load(open(os.path.join(os.path.dirname(__file__),"..","src","data","airdrops.json")))
# snapshot times come from the indexed catalog (on-chain), keyed by mint
snapmap={a["mint"]:a["snapshotTs"] for a in cat["airdrops"] if a.get("snapshotTs")}
overlay=json.load(open(OVERLAY)) if os.path.exists(OVERLAY) else {"rates":{}}
rates=overlay.get("rates",{})
# Rates are immutable once a coin's tree is built, so only calibrate coins we
# don't already have — steady-state runs do nothing.
open_coins=[a for a in cat["airdrops"] if a["claimsOpen"] and a["mint"] not in rates]
print(f"open coins needing calibration: {len(open_coins)}; overlay has {len(rates)}")
done=0;failed=[]
for c in open_coins:
    snap=snapmap.get(c["mint"])
    if not snap: continue
    try:
        r=calibrate_coin(c["distributor"],snap)
    except Exception as e:
        failed.append(c["ticker"]); continue
    if r:
        rates[c["mint"]]=r; done+=1
        json.dump({"_note":"Per-coin tokens-per-$ANSEM rates, calibrated from on-chain claim receipts.","calibratedAt":time.strftime("%Y-%m-%d"),"rates":rates},open(OVERLAY,"w"),indent=2)
        print(f"  {c['ticker']:12} rate={r:.5f} (est was {c['ratePerAnsem']:.5f})",flush=True)
    else:
        failed.append(c["ticker"])
print(f"DONE calibrated {done}, overlay total {len(rates)}, failed {len(failed)}: {failed[:20]}")
