import { expireStaleTokens } from "./expireTokens";

async function sweep() {
  try {
    const n = await expireStaleTokens();
    if (n > 0) console.log(`Closed ${n} token(s) left open from a previous day`);
  } catch (e) {
    console.error("Token sweep failed:", (e as Error).message);
  }
}

export function startJobs(): void {
  void sweep();
  setInterval(sweep, 30 * 60 * 1000).unref();
}