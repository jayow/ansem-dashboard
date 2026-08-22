// Solana JSON-RPC for the on-chain airdrop checker. Uses Helius when
// HELIUS_API_KEY is set, otherwise the public mainnet endpoint (rate-limited,
// fine for local/dev). Server-side only.

const PUBLIC_RPC = "https://api.mainnet-beta.solana.com";

export function rpcUrl(): string {
  const key = process.env.HELIUS_API_KEY;
  return key ? `https://mainnet.helius-rpc.com/?api-key=${key}` : PUBLIC_RPC;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function rpc(method: string, params: any[]): Promise<any> {
  let lastErr: unknown;
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      const res = await fetch(rpcUrl(), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
        cache: "no-store",
      });
      if (res.status === 429) throw new Error("429");
      if (!res.ok) throw new Error(`rpc ${method} ${res.status}`);
      const j = await res.json();
      if (j.error) throw new Error(j.error.message || "rpc error");
      return j.result;
    } catch (e) {
      lastErr = e;
      await new Promise((r) => setTimeout(r, 400 * (attempt + 1)));
    }
  }
  throw lastErr;
}

// getMultipleAccounts capped at 100 keys per call; concatenates the results.
export async function getMultipleAccounts(
  pubkeys: string[],
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
): Promise<any[]> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const out: any[] = [];
  for (let i = 0; i < pubkeys.length; i += 100) {
    const batch = pubkeys.slice(i, i + 100);
    const r = await rpc("getMultipleAccounts", [batch, { encoding: "base64" }]);
    out.push(...(r?.value ?? []));
  }
  return out;
}
