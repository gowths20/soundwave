import 'dotenv/config';
import { runCycle } from './services/cycle';

// Long-running background process (Railway "worker" service / Procfile).
// If you host only on Vercel, use the /internal/cron endpoint instead.
const INTERVAL_MS = Number(process.env.CYCLE_INTERVAL_MS ?? 5 * 60 * 1000);

let running = false;
async function tick() {
  if (running) return;
  running = true;
  try {
    await runCycle();
  } catch (e) {
    console.error('[worker] cycle failed', e);
  } finally {
    running = false;
  }
}

console.log(`[worker] started, every ${INTERVAL_MS / 1000}s`);
tick();
setInterval(tick, INTERVAL_MS);
