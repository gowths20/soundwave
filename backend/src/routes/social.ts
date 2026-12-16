import { Router } from 'express';
import { db } from '../lib/db';
import { asyncRoute, HttpError } from '../lib/asyncRoute';
import { AuthRequest } from '../middleware/auth';

export const socialRouter = Router();

const PUBLIC_USER = { id: true, username: true, displayName: true, avatarUrl: true } as const;

/** Find people by username or display name. */
socialRouter.get('/search', asyncRoute<AuthRequest>(async (req, res) => {
  const q = String(req.query.q ?? '').trim();
  if (q.length < 2) return res.json([]);
  const viewerId = req.userId!;
  const users = await db.user.findMany({
    where: {
      id: { not: viewerId },
      OR: [
        { username: { contains: q.toLowerCase() } },
        { displayName: { contains: q, mode: 'insensitive' } },
      ],
    },
    select: PUBLIC_USER,
    take: 20,
  });
  const follows = await db.friendship.findMany({
    where: { followerId: viewerId, followingId: { in: users.map((u) => u.id) } },
    select: { followingId: true },
  });
  const set = new Set(follows.map((f) => f.followingId));
  res.json(users.map((u) => ({ ...u, youFollow: set.has(u.id) })));
}));

socialRouter.post('/follow/:userId', asyncRoute<AuthRequest>(async (req, res) => {
  const viewerId = req.userId!;
  const target = req.params.userId;
  if (target === viewerId) throw new HttpError(400, "You can't follow yourself");
  const [me, exists] = await Promise.all([
    db.user.findUnique({ where: { id: viewerId }, select: { id: true } }),
    db.user.findUnique({ where: { id: target }, select: { id: true } }),
  ]);
  if (!me) throw new HttpError(400, 'Create your profile first');
  if (!exists) throw new HttpError(404, 'User not found');
  await db.friendship.upsert({
    where: { followerId_followingId: { followerId: viewerId, followingId: target } },
    update: {},
    create: { followerId: viewerId, followingId: target },
  });
  res.json({ ok: true });
}));

socialRouter.delete('/follow/:userId', asyncRoute<AuthRequest>(async (req, res) => {
  const viewerId = req.userId!;
  const target = req.params.userId;
  await db.$transaction([
    db.friendship.deleteMany({ where: { followerId: viewerId, followingId: target } }),
    // No longer mutual, so neither side can keep the other as a close friend.
    db.closeFriend.deleteMany({
      where: { OR: [{ ownerId: viewerId, friendId: target }, { ownerId: target, friendId: viewerId }] },
    }),
  ]);
  res.json({ ok: true });
}));

/** Mutual follows, i.e. people you can add to close friends. */
socialRouter.get('/mutuals', asyncRoute<AuthRequest>(async (req, res) => {
  const viewerId = req.userId!;
  const [iFollow, followMe, myClose] = await Promise.all([
    db.friendship.findMany({ where: { followerId: viewerId }, select: { followingId: true } }),
    db.friendship.findMany({ where: { followingId: viewerId }, select: { followerId: true } }),
    db.closeFriend.findMany({ where: { ownerId: viewerId }, select: { friendId: true } }),
  ]);
  const followsMe = new Set(followMe.map((f) => f.followerId));
  const mutualIds = iFollow.map((f) => f.followingId).filter((id) => followsMe.has(id));
  const close = new Set(myClose.map((c) => c.friendId));
  const users = await db.user.findMany({ where: { id: { in: mutualIds } }, select: PUBLIC_USER, orderBy: { displayName: 'asc' } });
  res.json(users.map((u) => ({ ...u, isCloseFriend: close.has(u.id) })));
}));
