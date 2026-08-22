import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import "./globals.css";
import PriceTicker from "@/components/PriceTicker";

const BULLPEN_REF = "https://app.bullpen.fi/claim?ref=jayowtrades-1";

export const metadata: Metadata = {
  title: "ANSEM Airdrops · Checker & Stats",
  description:
    "Check any wallet's ANSEM launch airdrops and browse network-wide airdrop stats — read from the Solana chain.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased">
        <header className="sticky top-0 z-20 border-b border-[var(--hair)] bg-[var(--bg)]/80 backdrop-blur">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-5 py-4 sm:px-8">
            <Link href="/" className="flex items-center gap-2.5">
              <Image
                src="/ansem-token.webp"
                alt="ANSEM"
                width={28}
                height={28}
                className="rounded-full ring-1 ring-[var(--gold)]/30"
                priority
              />
              <span className="text-sm tracking-tight">
                <span className="font-semibold">ANSEM Airdrops</span>
                <span className="ml-2 hidden text-neutral-500 sm:inline">
                  · by <span className="text-neutral-300">Hanyon Analytics</span>
                </span>
              </span>
            </Link>
            <nav className="flex items-center gap-4 text-[11px] uppercase tracking-[0.15em] sm:gap-5">
              <PriceTicker />
              <a
                href={BULLPEN_REF}
                target="_blank"
                rel="noreferrer"
                className="rounded-md bg-[var(--gold)] px-3 py-1.5 font-semibold text-black transition hover:opacity-90"
              >
                Trade $ANSEM ↗
              </a>
              <a
                href="https://x.com/jayowtrades"
                target="_blank"
                rel="noreferrer"
                className="hidden text-[var(--gold)] hover:opacity-80 sm:inline"
              >
                @jayowtrades ↗
              </a>
            </nav>
          </div>
        </header>
        <main className="mx-auto max-w-7xl px-5 py-8 sm:px-8">{children}</main>
        <footer className="mx-auto max-w-7xl px-5 py-10 text-center text-xs text-neutral-700 sm:px-8">
          Read live from Solana · prices via Jupiter · airdrop allocations reconstructed on-chain.
          Not financial advice.
        </footer>
      </body>
    </html>
  );
}
