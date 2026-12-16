import { MusicConnection } from '@prisma/client';
import { db } from '../lib/db';
import { mapLimit } from '../lib/limit';
import * as lastfm from '../lib/lastfm';
import { computeMood } from './mood';

const FIRST_SYNC_LOOKBACK_MS = 7 * 24 * 60 * 60 * 1000;
const OVERLAP_MS = 10 * 60 * 1000; // re-read a little to catch late scrobbles
const LOVED_REFRESH_MS = 6 * 60 * 60 * 1000;
const TAG_LOOKUPS_PER_SYNC = 10; // be polite to Last.fm
const PLAY_RETENTION_DAYS = 90; // keep stored Last.fm data small (see API terms)

/** Pull recent listening for one connection and update plays, now playing, loved. */
export async function syncConnection(conn: MusicConnection): Promise<void> {
  if (conn.provider !== 'lastfm') return; // Apple Music: not implemented yet

  try {
    const from = conn.lastSyncedAt
      ? new Date(conn.lastSyncedAt.getTime() - OVERLAP_MS)
      : new Date(Date.now() - FIRST_SYNC_LOOKBACK_MS);
    const tracks = await lastfm.getRecentTracks(conn.externalUsername, { from, limit: 200 });

    const nowPlaying = tracks.find((t) => t.nowPlaying) ?? null;
    const played = tracks.filter((t) => t.playedAt);

    if (played.length) {
      await db.play.createMany({
        data: played.map((t) => ({
          userId: conn.userId,
          source: 'lastfm',
          title: t.title,
          artist: t.artist,
          album: t.album,
          coverUrl: t.coverUrl,
          url: t.url,
          playedAt: t.playedAt!,
        })),
        skipDuplicates: true,
      });
    }

    const latest = nowPlaying ?? played[0] ?? null; // Last.fm returns newest first
    if (latest) {
      const state = {
        isNowPlaying: Boolean(nowPlaying),
        title: latest.title,
        artist: latest.artist,
        album: latest.album,
        coverUrl: latest.coverUrl,
        url: latest.url,
        source: 'lastfm',
        updatedAt: latest.playedAt ?? new Date(),
      };
      await db.listeningState.upsert({ where: { userId: conn.userId }, update: state, create: { userId: conn.userId, ...state } });
    } else {
      await db.listeningState.updateMany({ where: { userId: conn.userId }, data: { isNowPlaying: false } });
    }

    if (!conn.lastLovedSyncAt || Date.now() - conn.lastLovedSyncAt.getTime() > LOVED_REFRESH_MS) {
      await syncLoved(conn);
    }

    await enrichTags(played.concat(nowPlaying ? [nowPlaying] : []));

    // Mood is worked out on every sync, so it stays fresh even when the
    // background pass runs rarely (e.g. Vercel's free plan: once a day).
    await computeMood(conn.userId);

    await db.musicConnection.update({
      where: { id: conn.id },
      data: { lastSyncedAt: new Date(), lastError: null },
    });
  } catch (e: any) {
    await db.musicConnection.update({
      where: { id: conn.id },
      data: { lastSyncedAt: new Date(), lastError: String(e?.message ?? e).slice(0, 300) },
    });
    throw e;
  }
}

async function syncLoved(conn: MusicConnection) {
  const loved = await lastfm.getLovedTracks(conn.externalUsername, 200);
  // Dedupe: Last.fm can list the same title/artist twice.
  const unique = new Map(loved.map((t) => [`${t.artist}\u0000${t.title}`, t]));
  await db.$transaction([
    db.lovedTrack.deleteMany({ where: { userId: conn.userId } }),
    db.lovedTrack.createMany({
      data: [...unique.values()].map((t) => ({
        userId: conn.userId,
        title: t.title,
        artist: t.artist,
        coverUrl: t.coverUrl,
        url: t.url,
        lovedAt: t.playedAt, // parseTrack puts the "loved at" date here
      })),
    }),
    db.musicConnection.update({ where: { id: conn.id }, data: { lastLovedSyncAt: new Date() } }),
  ]);
}

async function enrichTags(tracks: { artist: string; title: string }[]) {
  const unique = [...new Map(tracks.map((t) => [`${t.artist}\u0000${t.title}`, t])).values()];
  if (!unique.length) return;
  const known = await db.trackTags.findMany({
    where: { OR: unique.map((t) => ({ artist: t.artist, title: t.title })) },
    select: { artist: true, title: true },
  });
  const knownKeys = new Set(known.map((k) => `${k.artist}\u0000${k.title}`));
  const missing = unique.filter((t) => !knownKeys.has(`${t.artist}\u0000${t.title}`)).slice(0, TAG_LOOKUPS_PER_SYNC);

  for (const t of missing) {
    try {
      const tags = await lastfm.getTrackTags(t.artist, t.title);
      await db.trackTags.upsert({
        where: { artist_title: { artist: t.artist, title: t.title } },
        update: { tags, fetchedAt: new Date() },
        create: { artist: t.artist, title: t.title, tags },
      });
    } catch (e) {
      console.warn('[sync] tag lookup failed', t.artist, '-', t.title, (e as Error).message);
    }
  }
}

/**
 * Sync users whose data is older than `maxAgeMs`. Called when someone opens a
 * feed or profile, so only people who are being looked at get polled often.
 */
export async function syncUsersIfStale(userIds: string[], maxAgeMs = 60_000, maxUsers = 25) {
  if (!userIds.length) return;
  const cutoff = new Date(Date.now() - maxAgeMs);
  const stale = await db.musicConnection.findMany({
    where: {
      userId: { in: userIds },
      active: true,
      OR: [{ lastSyncedAt: null }, { lastSyncedAt: { lt: cutoff } }],
    },
    orderBy: { lastSyncedAt: { sort: 'asc', nulls: 'first' } },
    take: maxUsers,
  });
  const results = await mapLimit(stale, 4, syncConnection);
  results.forEach((r, i) => {
    if (r.status === 'rejected') console.warn('[sync] failed for', stale[i].userId, (r.reason as Error)?.message);
  });
}

export async function pruneOldPlays() {
  const cutoff = new Date(Date.now() - PLAY_RETENTION_DAYS * 24 * 60 * 60 * 1000);
  const { count } = await db.play.deleteMany({ where: { playedAt: { lt: cutoff } } });
  return count;
}
