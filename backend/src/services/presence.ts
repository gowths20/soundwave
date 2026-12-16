import { db } from '../lib/db';
import { canView, getPrivacyMap, getTiers, Tier } from '../lib/privacy';

const JUST_PLAYED_MS = 15 * 60 * 1000;

export interface Presence {
  user: { id: string; username: string; displayName: string; avatarUrl: string | null };
  tier: Tier;
  /** Present only if the owner's now-playing setting allows this viewer. */
  nowPlaying: null | {
    title: string;
    artist: string;
    album: string | null;
    coverUrl: string | null;
    url: string | null;
    isNowPlaying: boolean;
    at: Date;
  };
  /** Present only if the owner's mood setting allows it. */
  mood: string | null;
  /** Present only if the owner's activity setting allows it. */
  lastActiveAt: Date | null;
  canSeeHistory: boolean;
  canSeeLoved: boolean;
}

/**
 * What `viewerId` is allowed to see about each owner, right now.
 * Every field is filtered here; callers must not add raw data afterwards.
 */
export async function getPresence(ownerIds: string[], viewerId: string): Promise<Presence[]> {
  if (!ownerIds.length) return [];
  const [users, tiers, privacy, states, moods] = await Promise.all([
    db.user.findMany({
      where: { id: { in: ownerIds } },
      select: { id: true, username: true, displayName: true, avatarUrl: true },
    }),
    getTiers(ownerIds, viewerId),
    getPrivacyMap(ownerIds),
    db.listeningState.findMany({ where: { userId: { in: ownerIds } } }),
    db.userMood.findMany({ where: { userId: { in: ownerIds } } }),
  ]);
  const stateBy = new Map(states.map((s) => [s.userId, s]));
  const moodBy = new Map(moods.map((m) => [m.userId, m]));
  const now = Date.now();

  return users.map((user) => {
    const tier = tiers.get(user.id) ?? 'public';
    const p = privacy.get(user.id);
    const state = stateBy.get(user.id);

    const fresh = state && state.title && state.artist && (state.isNowPlaying || now - state.updatedAt.getTime() < JUST_PLAYED_MS);
    const nowPlaying =
      fresh && canView(p, 'nowPlaying', tier)
        ? {
            title: state!.title!,
            artist: state!.artist!,
            album: state!.album,
            coverUrl: state!.coverUrl,
            url: state!.url,
            isNowPlaying: state!.isNowPlaying,
            at: state!.updatedAt,
          }
        : null;

    return {
      user,
      tier,
      nowPlaying,
      mood: canView(p, 'mood', tier) ? moodBy.get(user.id)?.mood ?? null : null,
      lastActiveAt: state && canView(p, 'activity', tier) ? state.updatedAt : null,
      canSeeHistory: canView(p, 'history', tier),
      canSeeLoved: canView(p, 'loved', tier),
    };
  });
}
