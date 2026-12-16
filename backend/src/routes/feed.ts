import { Router } from 'express';
import { db } from '../lib/db';
import { asyncRoute } from '../lib/asyncRoute';
import { withTimeout } from '../lib/timeout';
import { AuthRequest } from '../middleware/auth';
import { getPresence } from '../services/presence';
import { syncUsersIfStale } from '../services/sync';

export const feedRouter = Router();

/** People you follow, with whatever each of them lets you see. */
feedRouter.get('/', asyncRoute<AuthRequest>(async (req, res) => {
  const viewerId = req.userId!;
  const following = await db.friendship.findMany({ where: { followerId: viewerId }, select: { followingId: true } });
  const ids = following.map((f) => f.followingId);

  // Poll Last.fm for the people being looked at, but don't hold the feed hostage.
  await withTimeout(syncUsersIfStale(ids), 4000);

  const items = await getPresence(ids, viewerId);
  items.sort((a, b) => {
    const rank = (x: typeof a) => (x.nowPlaying?.isNowPlaying ? 2 : x.nowPlaying ? 1 : 0);
    const r = rank(b) - rank(a);
    if (r) return r;
    const ta = (a.nowPlaying?.at ?? a.lastActiveAt)?.getTime() ?? 0;
    const tb = (b.nowPlaying?.at ?? b.lastActiveAt)?.getTime() ?? 0;
    return tb - ta;
  });
  // Never send `tier`: it would reveal who put the viewer on their close friends list.
  res.json(items.map(({ canSeeHistory, canSeeLoved, tier, ...rest }) => rest));
}));
