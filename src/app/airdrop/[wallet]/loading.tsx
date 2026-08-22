export default function Loading() {
  return (
    <div className="space-y-6">
      <div className="h-12 w-full animate-pulse rounded-2xl bg-[var(--panel)]" />
      <div className="card animate-pulse p-6">
        <div className="h-4 w-24 rounded bg-white/[0.06]" />
        <div className="mt-3 h-4 w-2/3 rounded bg-white/[0.06]" />
      </div>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="card h-28 animate-pulse" />
        ))}
      </div>
      <p className="text-center text-[13px] text-[var(--muted-2)]">
        Reading Solana, rebuilding this wallet&apos;s $ANSEM snapshot history and claim receipts…
      </p>
    </div>
  );
}
