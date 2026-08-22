// Ansem launch-tier badge (gold/diamond). Tier is unlocked by burning $ANSEM at
// launch; it's an ansem platform attribute, not on-chain.
export default function TierBadge({ tier }: { tier: "gold" | "diamond" | null }) {
  if (!tier) return null;
  const cls =
    tier === "diamond"
      ? "bg-cyan-400/15 text-cyan-300"
      : "bg-[var(--gold)]/15 text-[var(--gold)]";
  return (
    <span
      title={`${tier === "diamond" ? "Diamond" : "Gold"} tier launch (burned $ANSEM)`}
      className={`ml-1.5 inline-flex items-center gap-0.5 rounded-full px-1.5 py-px text-[10px] font-semibold uppercase ${cls}`}
    >
      ◆ {tier}
    </span>
  );
}
