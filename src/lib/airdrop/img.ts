// Token thumbnails are ipfs.io URLs; raw IPFS gateways throttle dozens of
// concurrent browser loads, so route them through the wsrv.nl image CDN
// (caches + resizes). Returns null for missing images.
export function imgSrc(url: string | null): string | null {
  if (!url) return null;
  const bare = url.replace(/^https?:\/\//, "");
  return `https://wsrv.nl/?url=${bare}&w=44&h=44&fit=cover&output=webp`;
}
