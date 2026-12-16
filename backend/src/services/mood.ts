import { db } from '../lib/db';
import { dominantMood } from './moodRules';

export * from './moodRules';

const WINDOW_MS = 2 * 60 * 60 * 1000;

export async function computeMood(userId: string) {
  const plays = await db.play.findMany({
    where: { userId, playedAt: { gte: new Date(Date.now() - WINDOW_MS) } },
    select: { artist: true, title: true },
    take: 100,
  });
  const tagRows = plays.length
    ? await db.trackTags.findMany({ where: { OR: plays.map((p) => ({ artist: p.artist, title: p.title })) } })
    : [];
  const byKey = new Map(tagRows.map((r) => [`${r.artist}\u0000${r.title}`, r.tags]));
  const result = dominantMood(plays.map((p) => byKey.get(`${p.artist}\u0000${p.title}`) ?? []));

  await db.userMood.upsert({
    where: { userId },
    update: { mood: result?.mood ?? null, confidence: result?.confidence ?? null, updatedAt: new Date() },
    create: { userId, mood: result?.mood ?? null, confidence: result?.confidence ?? null },
  });
  return result;
}
