// Solana block explorer links (Solscan).
export function txUrl(sig: string): string {
  return `https://solscan.io/tx/${sig}`;
}

export function addrUrl(addr: string): string {
  return `https://solscan.io/account/${addr}`;
}

export function tokenUrl(mint: string): string {
  return `https://solscan.io/token/${mint}`;
}
