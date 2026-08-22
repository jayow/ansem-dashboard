import type { Metadata } from "next";
import { Inter } from "next/font/google";
import Link from "next/link";
import Image from "next/image";
import "./globals.css";
import PriceTicker from "@/components/PriceTicker";

// Inter: clean, SF-adjacent, uniform across platforms, with real tabular figures.
const inter = Inter({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

const BULLPEN_REF = "https://app.bullpen.fi/claim?ref=jayowtrades-1";

export const metadata: Metadata = {
  title: "ANSEM Airdrops · Checker & Stats",
  description:
    "Check any wallet's ANSEM launch airdrops and browse network-wide airdrop stats, read from the Solana chain.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={inter.variable}>
      <body className="min-h-screen antialiased">
        <header className="sticky top-0 z-20 bg-[var(--bg)]/70 backdrop-blur-xl">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-5 py-4 sm:px-8">
            <Link href="/" className="flex items-center gap-2.5">
              <Image
                src="/ansem-token.webp"
                alt="ANSEM"
                width={32}
                height={32}
                className="h-8 w-8 rounded-full object-cover ring-1 ring-[var(--gold)]/30"
                priority
              />
              <span className="text-[15px] tracking-tight">
                <span className="font-semibold text-white">ANSEM Airdrops</span>
                <span className="ml-2 hidden text-[var(--muted-2)] sm:inline">
                  by <span className="text-[var(--muted)]">Hanyon Analytics</span>
                </span>
              </span>
            </Link>
            <nav className="flex items-center gap-3.5 text-[13px] sm:gap-4">
              <PriceTicker />
              <a
                href="https://x.com/jayowtrades"
                target="_blank"
                rel="noreferrer"
                className="hidden text-[var(--muted)] transition hover:text-white sm:inline"
              >
                @jayowtrades
              </a>
              <a
                href={BULLPEN_REF}
                target="_blank"
                rel="noreferrer"
                className="rounded-full bg-[var(--gold)] px-4 py-2 font-semibold text-black shadow-[0_6px_18px_-8px_rgba(246,199,87,0.55)] transition hover:brightness-105 active:scale-[0.98]"
              >
                Trade $ANSEM ↗
              </a>
            </nav>
          </div>
        </header>
        <main className="mx-auto max-w-6xl px-5 py-10 sm:px-8">{children}</main>
        <footer className="mx-auto max-w-6xl px-5 py-12 text-center text-[13px] text-[var(--muted-2)] sm:px-8">
          Read live from Solana · prices via Jupiter · airdrop allocations reconstructed on-chain.
          Not financial advice.
        </footer>
      </body>
    </html>
  );
}
