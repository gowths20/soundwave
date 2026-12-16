import { Router } from 'express';
import { db } from '../lib/db';
import { asyncRoute, HttpError } from '../lib/asyncRoute';
import { AuthRequest } from '../middleware/auth';

export const closeFriendsRouter = Router();

const MAX_CLOSE_FRIENDS = 50;

closeFriendsRouter.get('/', asyncRoute<AuthRequest>(async (req, res) => {
  const list = await db.closeFriend.findMany({
    where: { ownerId: req.userId! },
    include: { friend: { select: { id: true, displayName: true, avatarUrl: true, username: true } } },
    orderBy: { addedAt: 'desc' },
  });
  res.json(list.map((cf) => cf.friend));
}));

// Silent: the friend is never notified and never told they are on the list.
closeFriendsRouter.post('/:userId', asyncRoute<AuthRequest>(async (req, res) => {
  const ownerId = req.userId!;
  const friendId = req.params.userId;
  if (friendId === ownerId) throw new HttpError(400, "You can't add yourself");

  const [a, b] = await Promise.all([
    db.friendship.findUnique({ where: { followerId_followingId: { followerId: ownerId, followingId: friendId } } }),
    db.friendship.findUnique({ where: { followerId_followingId: { followerId: friendId, followingId: ownerId } } }),
  ]);
  if (!a || !b) throw new HttpError(400, 'You can only add people you both follow');

  const existing = await db.closeFriend.findUnique({ where: { ownerId_friendId: { ownerId, friendId } } });
  if (!existing) {
    const count = await db.closeFriend.count({ where: { ownerId } });
    if (count >= MAX_CLOSE_FRIENDS) throw new HttpError(400, `Close friends list is full (max ${MAX_CLOSE_FRIENDS})`);
    await db.closeFriend.create({ data: { ownerId, friendId } });
  }
  res.json({ ok: true });
}));

closeFriendsRouter.delete('/:userId', asyncRoute<AuthRequest>(async (req, res) => {
  await db.closeFriend.deleteMany({ where: { ownerId: req.userId!, friendId: req.params.userId } });
  res.json({ ok: true });
}));
