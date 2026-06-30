// Display formatting helpers. Keep copy clean: no em-dashes.

export function shortAddr(a: string, lead = 4, tail = 4): string {
  if (!a) return "";
  if (a.length <= lead + tail + 1) return a;
  return `${a.slice(0, lead)}…${a.slice(-tail)}`;
}

const usdFmt = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 2,
});

export function fmtUsd(n: number | null | undefined): string {
  if (n === null || n === undefined || Number.isNaN(n)) return "$0.00";
  const abs = Math.abs(n);
  // 999_950 guard so values that round up to 1.0M show "$1.00M", not "$1000.0k".
  if (abs >= 999_950) return `$${(n / 1_000_000).toFixed(2)}M`;
  if (abs >= 10_000) return `$${(n / 1_000).toFixed(1)}k`;
  return usdFmt.format(n);
}

export function fmtUsdPrecise(n: number | null | undefined): string {
  if (n === null || n === undefined || Number.isNaN(n)) return "$0.00";
  if (Math.abs(n) < 1) {
    return `$${n.toFixed(6)}`;
  }
  return usdFmt.format(n);
}

export function fmtToken(n: number | null | undefined): string {
  if (n === null || n === undefined || Number.isNaN(n)) return "0";
  const abs = Math.abs(n);
  if (abs >= 999_950) return `${(n / 1_000_000).toFixed(2)}M`;
  if (abs >= 10_000) return `${(n / 1_000).toFixed(1)}k`;
  return n.toLocaleString("en-US", { maximumFractionDigits: 2 });
}

export function fmtInt(n: number): string {
  return Math.round(n).toLocaleString("en-US");
}

export function fmtPct(n: number): string {
  return `${(n * 100).toFixed(1)}%`;
}

// Compact wallet age. Source is DEX activity since 2024, so it is a floor.
export function fmtAge(days: number | null | undefined): string {
  if (days === null || days === undefined) return "-";
  if (days < 1) return "today";
  if (days < 30) return `${Math.round(days)}d`;
  if (days < 365) return `${Math.round(days / 30)}mo`;
  return `${(days / 365).toFixed(1)}y`;
}

// Parse the Dune timestamp format ("2026-06-29 18:53:13.000 UTC") to a Date.
export function parseTime(t: string): Date {
  if (!t) return new Date(NaN);
  // ISO already?
  if (t.includes("T")) return new Date(t);
  const iso = t.replace(" UTC", "Z").replace(" ", "T");
  return new Date(iso);
}

export function fmtAbsTime(t: string): string {
  const d = parseTime(t);
  if (Number.isNaN(d.getTime())) return t;
  return d.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "UTC",
  }) + " UTC";
}

// Date with year, no time. For creation dates that span multiple years.
export function fmtDate(t: string | null | undefined): string {
  if (!t) return "";
  const d = parseTime(t);
  if (Number.isNaN(d.getTime())) return t;
  return d.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}

export function fmtRelTime(t: string): string {
  const d = parseTime(t);
  if (Number.isNaN(d.getTime())) return t;
  const secs = (Date.now() - d.getTime()) / 1000;
  if (secs < 60) return "just now";
  const mins = secs / 60;
  if (mins < 60) return `${Math.floor(mins)}m ago`;
  const hrs = mins / 60;
  if (hrs < 24) return `${Math.floor(hrs)}h ago`;
  const days = hrs / 24;
  return `${Math.floor(days)}d ago`;
}
