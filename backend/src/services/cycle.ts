import { db } from '../lib/db';
import { mapLimit } from '../lib/limit';
import { computeMood } from './mood';
import { pruneOldPlays, syncConnection } from './sync';

const BACKGROUND_SYNC_EVERY_MS = 10 * 60 * 1000;
const MOOD_WINDOW_MS = 2 * 60 * 60 * 1000;

/**
 * One background pass: sync connections nobody has looked at recently (keeps
 * history and mood fresh), recompute moods, prune old plays.
 * Run it from the worker process (Railway) or the /internal/cron endpoint.
 */
export async function runCycle() {
  const started = Date.now();
  const cutoff = new Date(started - BACKGROUND_SYNC_EVERY_MS);

  const due = await db.musicConnection.findMany({
    where: { active: true, OR: [{ lastSyncedAt: null }, { lastSyncedAt: { lt: cutoff } }] },
    orderBy: { lastSyncedAt: { sort: 'asc', nulls: 'first' } },
    take: 200,
  });
  const synced = await mapLimit(due, 3, syncConnection);
  const failed = synced.filter((r) => r.status === 'rejected').length;

  const active = await db.play.findMany({
    where: { playedAt: { gte: new Date(started - MOOD_WINDOW_MS) } },
    distinct: ['userId'],
    select: { userId: true },
  });
  // Users who stopped listening: clear stale moods so friends don't see old ones.
  await db.userMood.updateMany({
    where: { userId: { notIn: active.map((a) => a.userId) }, mood: { not: null } },
    data: { mood: null, confidence: null, updatedAt: new Date() },
  });
  await mapLimit(active, 5, (a) => computeMood(a.userId));

  const pruned = await pruneOldPlays();

  const summary = { synced: due.length, failed, moods: active.length, pruned, ms: Date.now() - started };
  console.log('[cycle]', JSON.stringify(summary));
  return summary;
}
