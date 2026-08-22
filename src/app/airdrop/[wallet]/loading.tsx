export default function Loading() {
  return (
    <div className="space-y-6">
      <div className="h-11 w-full animate-pulse rounded-lg bg-[var(--panel)]" />
      <div className="animate-pulse rounded-xl border border-[var(--border)] bg-[var(--panel)] p-5">
        <div className="h-4 w-24 rounded bg-neutral-800" />
        <div className="mt-2 h-4 w-2/3 rounded bg-neutral-800" />
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div
            key={i}
            className="h-24 animate-pulse rounded-xl border border-[var(--border)] bg-[var(--panel)]"
          />
        ))}
      </div>
      <p className="text-center text-xs text-neutral-600">
        Reading Solana — rebuilding this wallet&apos;s $ANSEM snapshot history and claim receipts…
      </p>
    </div>
  );
}
