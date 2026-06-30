import { TOKEN } from "@/lib/constants";

// Native collapsible, no JS needed.
export default function AboutNumbers() {
  return (
    <details className="group border-t border-[var(--hair)] pt-5">
      <summary className="flex cursor-pointer list-none items-center gap-2 text-sm text-neutral-400 hover:text-neutral-200">
        <span className="text-neutral-600 transition-transform group-open:rotate-90">
          ›
        </span>
        About these numbers
      </summary>
      <div className="mt-4 max-w-3xl space-y-3 text-xs leading-relaxed text-neutral-500">
        <p>
          The recipient set is every {TOKEN.symbol} ({TOKEN.name}) transfer sent
          directly from Ansem&apos;s wallet, pulled from on-chain transfers and DEX
          trades. Each recipient received one airdrop.
        </p>
        <p>
          <span className="text-neutral-300">Status</span> is derived from
          on-chain behavior: holding (kept ~all of it), sold (any DEX sell),
          transferred out (balance gone with no DEX sell), or partial (reduced
          via transfer, still holds a chunk).
        </p>
        <p>
          <span className="text-neutral-300">USD values</span> apply the live{" "}
          {TOKEN.symbol} price to token amounts. &quot;Bought before&quot; counts
          DEX purchases of {TOKEN.symbol} made before the recipient was airdropped.
        </p>
        <p>
          <span className="text-neutral-300">Wallet age</span> is measured from
          each wallet&apos;s first on-chain transaction (its creation/funding),
          read directly from Solana RPC.{" "}
          <span className="text-neutral-300">Pump tokens traded</span> counts the
          distinct pump.fun tokens a wallet has traded on a DEX since 2024,
          excluding {TOKEN.symbol} itself. &quot;Pump trader before airdrop&quot;
          means they traded another pump.fun token before this airdrop landed.
        </p>
        <p>
          Because the data has no per-lot cost basis, &quot;sold&quot;,
          &quot;bought&quot; and total-value figures count all of a wallet&apos;s{" "}
          {TOKEN.symbol}, not strictly the airdropped tokens. For wallets that also
          bought or received {TOKEN.symbol} elsewhere, those figures include their
          own stack. Not financial advice.
        </p>
      </div>
    </details>
  );
}
