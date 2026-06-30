import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import "./globals.css";
import { TOKEN, ANSEM_SENDER } from "@/lib/constants";
import { addrUrl, tokenUrl } from "@/lib/explorer";
import PriceTicker from "@/components/PriceTicker";

export const metadata: Metadata = {
  title: "ANSEM Airdrop Tracker",
  description:
    "Who received Ansem's ANSEM airdrops, how much, when, and whether they held or sold.",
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
                <span className="font-semibold">ANSEM</span>
                <span className="ml-2 text-neutral-500">
                  · Airdrop Tracker by{" "}
                  <span className="text-neutral-300">Hanyon Analytics</span>
                </span>
              </span>
            </Link>
            <nav className="flex items-center gap-5 text-[11px] uppercase tracking-[0.15em]">
              <PriceTicker />
              <a
                href={tokenUrl(TOKEN.mint)}
                target="_blank"
                rel="noreferrer"
                className="hidden text-neutral-400 hover:text-neutral-100 sm:inline"
              >
                Token ↗
              </a>
              <a
                href={addrUrl(ANSEM_SENDER)}
                target="_blank"
                rel="noreferrer"
                className="hidden text-neutral-400 hover:text-neutral-100 md:inline"
              >
                Sender ↗
              </a>
              <a
                href="https://x.com/jayowtrades"
                target="_blank"
                rel="noreferrer"
                className="text-[var(--gold)] hover:opacity-80"
              >
                @jayowtrades ↗
              </a>
            </nav>
          </div>
        </header>
        <main className="mx-auto max-w-7xl px-5 py-8 sm:px-8">{children}</main>
        <footer className="mx-auto max-w-7xl px-5 py-10 text-center text-xs text-neutral-700 sm:px-8">
          On-chain transfers and DEX trades · live price via Jupiter. Not
          financial advice.
        </footer>
      </body>
    </html>
  );
}
