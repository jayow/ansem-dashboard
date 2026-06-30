// Server-side seed access. Imports the 300KB seed JSON, so only import this
// from route handlers or server components (never a "use client" module).
import seedRaw from "@/data/seed.json";
import type { RecipientSeed } from "./types";
import { enrich, computeKpis } from "./enrich";

const SEED = seedRaw as unknown as RecipientSeed[];

export function getSeed(): RecipientSeed[] {
  return SEED;
}

export function getEnriched(price: number) {
  return SEED.map((r) => enrich(r, price));
}

export function getKpis(price: number) {
  return computeKpis(getEnriched(price), price);
}

export function getOne(wallet: string): RecipientSeed | null {
  return SEED.find((r) => r.recipient === wallet) ?? null;
}
