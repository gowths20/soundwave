import { Router } from 'express';
import { db } from '../lib/db';
import { asyncRoute, HttpError } from '../lib/asyncRoute';
import { withTimeout } from '../lib/timeout';
import { AuthRequest } from '../middleware/auth';
import { getPresence } from '../services/presence';
import { syncUsersIfStale } from '../services/sync';

export const profileRouter = Router();

async function findUser(username: string) {
  const user = await db.user.findUnique({ where: { username: username.toLowerCase() } });
  if (!user) throw new HttpError(404, 'User not found');
  return user;
}

profileRouter.get('/:username', asyncRoute<AuthRequest>(async (req, res) => {
  const viewerId = req.userId!;
  const user = await findUser(req.params.username);
  await withTimeout(syncUsersIfStale([user.id]), 3000);

  const [{ tier, ...presence }] = await getPresence([user.id], viewerId); // tier stays server-side
  const [youFollow, followsYou, youListAsClose] = await Promise.all([
    db.friendship.findUnique({ where: { followerId_followingId: { followerId: viewerId, followingId: user.id } } }),
    db.friendship.findUnique({ where: { followerId_followingId: { followerId: user.id, followingId: viewerId } } }),
    db.closeFriend.findUnique({ where: { ownerId_friendId: { ownerId: viewerId, friendId: user.id } } }),
  ]);

  res.json({
    ...presence,
    bio: user.bio,
    relationship: {
      isSelf: user.id === viewerId,
      youFollow: Boolean(youFollow),
      followsYou: Boolean(followsYou),
      // Whether YOU put them on YOUR close friends list. Never reveals theirs.
      inYourCloseFriends: Boolean(youListAsClose),
    },
  });
}));

profileRouter.get('/:username/history', asyncRoute<AuthRequest>(async (req, res) => {
  const user = await findUser(req.params.username);
  const [presence] = await getPresence([user.id], req.userId!);
  if (!presence.canSeeHistory) throw new HttpError(403, 'Listening history is private');
  const plays = await db.play.findMany({
    where: { userId: user.id },
    orderBy: { playedAt: 'desc' },
    take: 50,
    select: { title: true, artist: true, album: true, coverUrl: true, url: true, playedAt: true },
  });
  res.json(plays);
}));

profileRouter.get('/:username/loved', asyncRoute<AuthRequest>(async (req, res) => {
  const user = await findUser(req.params.username);
  const [presence] = await getPresence([user.id], req.userId!);
  if (!presence.canSeeLoved) throw new HttpError(403, 'Loved songs are private');
  const loved = await db.lovedTrack.findMany({
    where: { userId: user.id },
    orderBy: { lovedAt: { sort: 'desc', nulls: 'last' } },
    take: 100,
    select: { title: true, artist: true, coverUrl: true, url: true, lovedAt: true },
  });
  res.json(loved);
}));
