// Pure analytics derivations for the dashboard charts.
import type { EnrichedRecipient, HolderStatus } from "./types";
import { statusLabel, STATUS_COLOR } from "./enrich";

export type StatusSlice = {
  key: HolderStatus;
  label: string;
  count: number;
  color: string;
};

export type Cohort = {
  label: string;
  count: number;
  status: Record<HolderStatus, number>;
};

export type Analytics = {
  statusSplit: StatusSlice[];
  bought: number;
  notBought: number;
  pumpInteracted: number;
  pumpNone: number;
  cohorts: Cohort[];
  ageCohorts: Cohort[];
};

export const STATUS_ORDER: HolderStatus[] = ["holding", "sold", "moved", "partial"];

// Airdrop-size buckets (token amount). Hyphens only, no dashes.
const BUCKETS = [
  { label: "< 1K", min: 0, max: 1_000 },
  { label: "1K - 10K", min: 1_000, max: 10_000 },
  { label: "10K - 50K", min: 10_000, max: 50_000 },
  { label: "50K - 100K", min: 50_000, max: 100_000 },
  { label: "100K - 500K", min: 100_000, max: 500_000 },
  { label: "500K+", min: 500_000, max: Infinity },
];

// Wallet-age buckets, in days since first DEX trade.
const AGE_BUCKETS = [
  { label: "<= 7d", min: 0, max: 8 },
  { label: "8 - 30d", min: 8, max: 31 },
  { label: "1 - 3 mo", min: 31, max: 91 },
  { label: "3 - 12 mo", min: 91, max: 366 },
  { label: "1 - 2 yr", min: 366, max: 731 },
  { label: "> 2 yr", min: 731, max: Infinity },
];

function emptyStatus(): Record<HolderStatus, number> {
  return { holding: 0, sold: 0, moved: 0, partial: 0 };
}

function computeAgeCohorts(list: EnrichedRecipient[]): Cohort[] {
  const cohorts: Cohort[] = AGE_BUCKETS.map((b) => ({
    label: b.label,
    count: 0,
    status: emptyStatus(),
  }));
  const unknown: Cohort = {
    label: "Unknown",
    count: 0,
    status: emptyStatus(),
  };
  for (const r of list) {
    const d = r.wallet_age_days;
    if (d === null || d === undefined) {
      unknown.count++;
      unknown.status[r.status]++;
      continue;
    }
    let idx = AGE_BUCKETS.findIndex((b) => d >= b.min && d < b.max);
    if (idx === -1) idx = AGE_BUCKETS.length - 1;
    cohorts[idx].count++;
    cohorts[idx].status[r.status]++;
  }
  const out = cohorts.filter((c) => c.count > 0);
  if (unknown.count > 0) out.push(unknown);
  return out;
}

export function computeAnalytics(list: EnrichedRecipient[]): Analytics {
  const counts = emptyStatus();
  let bought = 0;
  let pumpInteracted = 0;
  const cohorts: Cohort[] = BUCKETS.map((b) => ({
    label: b.label,
    count: 0,
    status: emptyStatus(),
  }));

  for (const r of list) {
    counts[r.status]++;
    if (r.boughtBefore) bought++;
    if ((r.pump_tokens || 0) > 0) pumpInteracted++;
    const amt = r.airdrop_amount || 0;
    let idx = BUCKETS.findIndex((b) => amt >= b.min && amt < b.max);
    if (idx === -1) idx = BUCKETS.length - 1;
    cohorts[idx].count++;
    cohorts[idx].status[r.status]++;
  }

  return {
    statusSplit: STATUS_ORDER.map((k) => ({
      key: k,
      label: statusLabel(k),
      count: counts[k],
      color: STATUS_COLOR[k],
    })),
    bought,
    notBought: list.length - bought,
    pumpInteracted,
    pumpNone: list.length - pumpInteracted,
    cohorts: cohorts.filter((c) => c.count > 0),
    ageCohorts: computeAgeCohorts(list),
  };
}
