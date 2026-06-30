"use client";

import { useEffect, useState } from "react";
import { fmtUsdPrecise } from "@/lib/format";

export default function PriceTicker() {
  const [price, setPrice] = useState<number | null>(null);

  useEffect(() => {
    let alive = true;
    const load = async () => {
      try {
        const r = await fetch("/api/price", { cache: "no-store" });
        const d = await r.json();
        if (alive && typeof d.usdPrice === "number") setPrice(d.usdPrice);
      } catch {
        /* keep last value */
      }
    };
    load();
    const id = setInterval(load, 60_000);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, []);

  return (
    <span className="flex items-center gap-1.5 normal-case tracking-normal">
      <span className="relative flex h-1.5 w-1.5">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[var(--gold)] opacity-60" />
        <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-[var(--gold)]" />
      </span>
      <span className="mono text-xs font-semibold text-[var(--gold)]">
        {price === null ? "…" : fmtUsdPrecise(price)}
      </span>
    </span>
  );
}
