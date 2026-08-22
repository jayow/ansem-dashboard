// Railway worker: keeps the airdrop catalog fresh and serves it over HTTP for
// the Vercel app (which sets CATALOG_URL to this service's /catalog).
//
// - Runs the full refresh (scripts/refresh.sh: ansem browser pull + on-chain
//   indexer + rate calibration) on load and every REFRESH_MINUTES.
// - Serves GET /catalog (airdrops.json), /rates, /health.
//
// The ansem pull needs a real browser to pass Cloudflare; the Dockerfile runs
// it under Xvfb. Env: REFRESH_MINUTES (default 15), PORT (Railway sets it).
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const DATA = join(ROOT, "src", "data");
const PORT = process.env.PORT || 8080;
const EVERY = Number(process.env.REFRESH_MINUTES || 15) * 60_000;

let last = { at: null, ok: null, ms: null };
let running = false;

function refresh() {
  if (running) return;
  running = true;
  const t0 = Date.now();
  // xvfb-run gives the headed browser a virtual display on the Linux container.
  const p = spawn("xvfb-run", ["-a", "bash", "scripts/refresh.sh"], {
    cwd: ROOT,
    env: { ...process.env, PW_CHANNEL: process.env.PW_CHANNEL ?? "" },
    stdio: "inherit",
  });
  p.on("exit", (code) => {
    running = false;
    last = { at: new Date().toISOString(), ok: code === 0, ms: Date.now() - t0 };
    console.log(`[worker] refresh exit ${code} in ${last.ms}ms`);
  });
  p.on("error", (e) => {
    running = false;
    last = { at: new Date().toISOString(), ok: false, ms: Date.now() - t0, error: String(e) };
    console.error("[worker] refresh failed to spawn:", e);
  });
}

async function serveFile(res, file, fallback) {
  try {
    const body = await readFile(join(DATA, file), "utf8");
    res.writeHead(200, { "content-type": "application/json", "cache-control": "public, max-age=60" });
    res.end(body);
  } catch {
    res.writeHead(fallback ? 200 : 404, { "content-type": "application/json" });
    res.end(fallback ?? JSON.stringify({ error: "not found" }));
  }
}

createServer(async (req, res) => {
  const path = (req.url || "/").split("?")[0];
  if (path === "/health" || path === "/") {
    res.writeHead(200, { "content-type": "application/json" });
    return res.end(JSON.stringify({ ok: true, lastRefresh: last, running }));
  }
  if (path === "/catalog") return serveFile(res, "airdrops.json");
  if (path === "/rates") return serveFile(res, "airdrop-rates.json");
  res.writeHead(404, { "content-type": "application/json" });
  res.end(JSON.stringify({ error: "not found" }));
}).listen(PORT, () => {
  console.log(`[worker] serving on :${PORT}; refresh every ${EVERY / 60000}m`);
  refresh();
  setInterval(refresh, EVERY);
});
