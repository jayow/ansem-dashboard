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
      className={`chip ml-1.5 uppercase ${cls}`}
    >
      ◆ {tier}
    </span>
  );
}
