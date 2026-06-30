import { getPrice } from "@/lib/price";
import { getEnriched } from "@/lib/recipients";
import { computeKpis } from "@/lib/enrich";
import { computeAnalytics } from "@/lib/analytics";
import { fmtInt, fmtUsd, fmtToken } from "@/lib/format";
import { TOKEN } from "@/lib/constants";
import Donut from "@/components/Donut";
import CohortBars from "@/components/CohortBars";
import AboutNumbers from "@/components/AboutNumbers";
import RecipientTable from "@/components/RecipientTable";

// No force-dynamic: the 60s revalidate in price.ts drives a shared price cache.
export default async function Dashboard() {
  const price = await getPrice();
  const recipients = getEnriched(price.usdPrice);
  const k = computeKpis(recipients, price.usdPrice);
  const a = computeAnalytics(recipients);
  const pct = (n: number) => (k.recipients ? Math.round((n / k.recipients) * 100) : 0);

  return (
    <div className="space-y-10">
      {/* Hero */}
      <section>
        <div className="text-[11px] uppercase tracking-[0.18em] text-neutral-500">
          Total airdropped
        </div>
        <div className="mt-3 flex flex-wrap items-baseline gap-x-5 gap-y-1">
          <span className="display text-6xl leading-none sm:text-7xl">
            {fmtUsd(k.totalAirdropUsd)}
          </span>
          <span className="display text-3xl leading-none text-[var(--gold)] sm:text-4xl">
            {fmtToken(k.totalAirdropTokens)} {TOKEN.symbol}
          </span>
        </div>
      </section>

      {/* Donuts */}
      <section className="grid gap-4 lg:grid-cols-3">
        <Panel title="Hold vs sold">
          <div className="flex items-center gap-6">
            <Donut
              size={150}
              segments={a.statusSplit.map((s) => ({
                label: s.label,
                value: s.count,
                color: s.color,
              }))}
              centerValue={fmtInt(k.recipients)}
              centerLabel="WALLETS"
            />
            <Legend
              items={a.statusSplit.map((s) => ({
                label: s.label,
                color: s.color,
                value: `${s.count} · ${pct(s.count)}%`,
              }))}
            />
          </div>
          <Footnote>
            <span className="text-[var(--gold)]">{pct(k.sold)}%</span> of wallets
            sold on a DEX ({fmtUsd(k.soldUsd)})
          </Footnote>
        </Panel>

        <Panel title="Bought before airdrop">
          <div className="flex items-center gap-6">
            <Donut
              size={150}
              segments={[
                { label: "Bought before", value: a.bought, color: "#ededed" },
                { label: "First time", value: a.notBought, color: "#6b6b6b" },
              ]}
              centerValue={`${pct(a.bought)}%`}
              centerLabel="BOUGHT"
            />
            <Legend
              items={[
                {
                  label: "Bought before airdrop",
                  color: "#ededed",
                  value: fmtInt(a.bought),
                },
                {
                  label: "First-time receiver",
                  color: "#6b6b6b",
                  value: fmtInt(a.notBought),
                },
              ]}
            />
          </div>
          <Footnote>
            Buys of {TOKEN.symbol} made before being airdropped ·{" "}
            <span className="text-[var(--gold)]">{fmtUsd(k.boughtBeforeUsd)}</span>{" "}
            total
          </Footnote>
        </Panel>

        <Panel title="Pump.fun activity">
          <div className="flex items-center gap-6">
            <Donut
              size={150}
              segments={[
                { label: "Interacted", value: a.pumpInteracted, color: "#ededed" },
                { label: "None", value: a.pumpNone, color: "#6b6b6b" },
              ]}
              centerValue={`${pct(a.pumpInteracted)}%`}
              centerLabel="TRADED PUMP"
            />
            <Legend
              items={[
                {
                  label: "Interacted with pump.fun",
                  color: "#ededed",
                  value: fmtInt(a.pumpInteracted),
                },
                {
                  label: "No pump.fun activity",
                  color: "#6b6b6b",
                  value: fmtInt(a.pumpNone),
                },
              ]}
            />
          </div>
          <Footnote>
            Recipients who have traded other pump.fun tokens on a DEX
          </Footnote>
        </Panel>
      </section>

      {/* Cohorts */}
      <section className="grid gap-4 lg:grid-cols-2">
        <Panel title="Airdrop size cohorts">
          <CohortBars cohorts={a.cohorts} />
          <CohortLegend items={a.statusSplit} />
        </Panel>
        <Panel title="Wallet age cohorts">
          <CohortBars cohorts={a.ageCohorts} />
          <CohortLegend items={a.statusSplit} />
        </Panel>
      </section>

      {/* Table */}
      <RecipientTable rows={recipients} />

      {/* CTA */}
      <a
        href="https://x.com/jayowtrades"
        target="_blank"
        rel="noreferrer"
        className="block w-full rounded-xl bg-[var(--gold)] py-4 text-center font-semibold text-black transition hover:opacity-90"
      >
        Follow @jayowtrades to support
      </a>

      <AboutNumbers />
    </div>
  );
}

function CohortLegend({
  items,
}: {
  items: { label: string; color: string }[];
}) {
  return (
    <div className="mt-5 border-t border-[var(--hair)] pt-4">
      <Legend
        row
        items={items.map((s) => ({ label: s.label, color: s.color, value: "" }))}
      />
    </div>
  );
}

function Panel({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-xl border border-[var(--hair)] bg-[var(--panel)]/40 p-5">
      <div className="mb-5 text-[11px] uppercase tracking-[0.18em] text-neutral-500">
        {title}
      </div>
      {children}
    </div>
  );
}

function Footnote({ children }: { children: React.ReactNode }) {
  return (
    <div className="mt-4 border-t border-[var(--hair)] pt-3 text-xs text-neutral-400">
      {children}
    </div>
  );
}

function Legend({
  items,
  row = false,
}: {
  items: { label: string; color: string; value: string }[];
  row?: boolean;
}) {
  return (
    <div className={row ? "flex flex-wrap gap-x-5 gap-y-2" : "flex-1 space-y-2"}>
      {items.map((it) => (
        <div
          key={it.label}
          className={
            row
              ? "flex items-center gap-2"
              : "flex items-center justify-between gap-3"
          }
        >
          <span className="flex items-center gap-2">
            <span
              className="h-2.5 w-2.5 shrink-0 rounded-[2px]"
              style={{ background: it.color }}
            />
            <span className="text-xs text-neutral-400">{it.label}</span>
          </span>
          {it.value && (
            <span className="text-xs tabular-nums text-neutral-300">
              {it.value}
            </span>
          )}
        </div>
      ))}
    </div>
  );
}
