import { Router } from 'express';
import { Visibility } from '@prisma/client';
import { db } from '../lib/db';
import { asyncRoute, HttpError } from '../lib/asyncRoute';
import { DEFAULT_PRIVACY, PrivacySettings } from '../lib/privacy';
import { AuthRequest } from '../middleware/auth';

export const privacyRouter = Router();

const FIELDS: (keyof PrivacySettings)[] = [
  'nowPlayingVisibility',
  'likedSongsVisibility',
  'historyVisibility',
  'moodVisibility',
  'activityVisibility',
];
const VALUES = new Set<string>(Object.values(Visibility));

privacyRouter.get('/', asyncRoute<AuthRequest>(async (req, res) => {
  const privacy = await db.userPrivacy.findUnique({ where: { userId: req.userId! } });
  res.json(privacy ?? { userId: req.userId, ...DEFAULT_PRIVACY, isDefault: true });
}));

privacyRouter.put('/', asyncRoute<AuthRequest>(async (req, res) => {
  const update: Partial<PrivacySettings> = {};
  for (const f of FIELDS) {
    const v = req.body?.[f];
    if (v === undefined) continue;
    if (!VALUES.has(v)) throw new HttpError(400, `Invalid value for ${f}`);
    update[f] = v;
  }
  const exists = await db.user.findUnique({ where: { id: req.userId! }, select: { id: true } });
  if (!exists) throw new HttpError(400, 'Create your profile first');

  const privacy = await db.userPrivacy.upsert({
    where: { userId: req.userId! },
    update,
    create: { userId: req.userId!, ...DEFAULT_PRIVACY, ...update },
  });
  res.json(privacy);
}));
