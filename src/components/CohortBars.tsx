import type { Cohort } from "@/lib/analytics";
import { STATUS_ORDER } from "@/lib/analytics";
import { STATUS_COLOR } from "@/lib/enrich";

// Horizontal stacked bars: one row per airdrop-size cohort, split by status.
export default function CohortBars({ cohorts }: { cohorts: Cohort[] }) {
  const max = Math.max(...cohorts.map((c) => c.count), 1);

  return (
    <div className="space-y-2.5">
      {cohorts.map((c) => (
        <div key={c.label} className="flex items-center gap-3">
          <div className="w-28 shrink-0 whitespace-nowrap text-right text-xs tabular-nums text-neutral-500">
            {c.label}
          </div>
          <div className="flex-1">
            <div
              className="flex h-5 overflow-hidden rounded-[3px]"
              style={{ width: `${(c.count / max) * 100}%`, minWidth: "2px" }}
            >
              {STATUS_ORDER.map((s) =>
                c.status[s] > 0 ? (
                  <div
                    key={s}
                    style={{ flexGrow: c.status[s], background: STATUS_COLOR[s] }}
                  />
                ) : null,
              )}
            </div>
          </div>
          <div className="w-9 shrink-0 text-right text-xs tabular-nums text-neutral-300">
            {c.count}
          </div>
        </div>
      ))}
    </div>
  );
}
