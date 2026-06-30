// Pure derivation helpers. No seed import, no fetch: safe on client or server.
import { HOLD_EPSILON } from "./constants";
import type {
  RecipientSeed,
  EnrichedRecipient,
  HolderStatus,
  Kpis,
} from "./types";

export function classifyStatus(r: RecipientSeed): HolderStatus {
  const received = r.airdrop_amount || 0;
  const bal = r.current_balance || 0;
  // Any DEX sell is the clearest "sold" signal, regardless of remainder.
  if (r.sells_count > 0) return "sold";
  if (received <= 0) return bal > 0 ? "holding" : "moved";
  if (bal >= (1 - HOLD_EPSILON) * received) return "holding";
  if (bal <= HOLD_EPSILON * received) return "moved"; // gone but never DEX-sold
  return "partial"; // reduced via transfer, still holds a chunk
}

export function enrich(r: RecipientSeed, price: number): EnrichedRecipient {
  const currentValueUsd = (r.current_balance || 0) * price;
  return {
    ...r,
    status: classifyStatus(r),
    boughtBefore: r.buys_before_count > 0,
    airdropUsd: (r.airdrop_amount || 0) * price,
    currentValueUsd,
    capturedUsd: (r.sold_usd || 0) + currentValueUsd,
  };
}

export function statusLabel(s: HolderStatus): string {
  switch (s) {
    case "holding":
      return "Holding";
    case "sold":
      return "Sold (DEX)";
    case "moved":
      return "Transferred out";
    case "partial":
      return "Partial";
  }
}

// Tailwind class fragments per status, used by the badge component.
export function statusClasses(s: HolderStatus): string {
  switch (s) {
    case "holding":
      return "bg-emerald-500/10 text-emerald-400 ring-emerald-500/30";
    case "sold":
      return "bg-rose-500/10 text-rose-400 ring-rose-500/30";
    case "moved":
      return "bg-amber-500/10 text-amber-400 ring-amber-500/30";
    case "partial":
      return "bg-sky-500/10 text-sky-400 ring-sky-500/30";
  }
}

// Greyscale chart palette (donut, cohort bars), keyed by status: light to dark.
export const STATUS_COLOR: Record<HolderStatus, string> = {
  holding: "#ededed",
  sold: "#9a9a9a",
  moved: "#5e5e5e",
  partial: "#3a3a3a",
};

export function computeKpis(list: EnrichedRecipient[], price: number): Kpis {
  const k: Kpis = {
    recipients: list.length,
    totalAirdropTokens: 0,
    totalAirdropUsd: 0,
    holding: 0,
    sold: 0,
    moved: 0,
    partial: 0,
    boughtBefore: 0,
    boughtBeforeUsd: 0,
    soldUsd: 0,
    currentHeldTokens: 0,
    currentHeldUsd: 0,
    firstAirdrop: "",
    lastAirdrop: "",
  };
  let minT = Infinity;
  let maxT = -Infinity;
  for (const r of list) {
    k.totalAirdropTokens += r.airdrop_amount || 0;
    k[r.status] += 1;
    if (r.boughtBefore) {
      k.boughtBefore += 1;
      k.boughtBeforeUsd += r.bought_before_usd || 0;
    }
    k.soldUsd += r.sold_usd || 0;
    k.currentHeldTokens += r.current_balance || 0;
    const t = Date.parse((r.airdrop_time || "").replace(" UTC", "Z").replace(" ", "T"));
    if (!Number.isNaN(t)) {
      if (t < minT) {
        minT = t;
        k.firstAirdrop = r.airdrop_time;
      }
      if (t > maxT) {
        maxT = t;
        k.lastAirdrop = r.airdrop_time;
      }
    }
  }
  k.totalAirdropUsd = k.totalAirdropTokens * price;
  k.currentHeldUsd = k.currentHeldTokens * price;
  return k;
}
