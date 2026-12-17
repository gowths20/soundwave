import { Router } from 'express';
import { Prisma } from '@prisma/client';
import { db } from '../lib/db';
import { supabase } from '../lib/supabase';
import { asyncRoute, HttpError } from '../lib/asyncRoute';
import { AuthRequest } from '../middleware/auth';
import { withTimeout } from '../lib/timeout';
import { syncUsersIfStale } from '../services/sync';

export const meRouter = Router();

const USERNAME_RE = /^[a-z0-9_.]{3,20}$/;

function serializeUser(u: { id: string; username: string; displayName: string; avatarUrl: string | null; bio: string | null }) {
  return { id: u.id, username: u.username, displayName: u.displayName, avatarUrl: u.avatarUrl, bio: u.bio };
}

/** Everything the app needs to decide which onboarding step to show. */
meRouter.get('/', asyncRoute<AuthRequest>(async (req, res) => {
  const userId = req.userId!;
  const [user, privacy, connections] = await Promise.all([
    db.user.findUnique({ where: { id: userId } }),
    db.userPrivacy.findUnique({ where: { userId } }),
    db.musicConnection.findMany({ where: { userId } }),
  ]);
  res.json({
    profile: user ? serializeUser(user) : null,
    privacy,
    connections: connections.map((c) => ({
      provider: c.provider,
      externalUsername: c.externalUsername,
      lastSyncedAt: c.lastSyncedAt,
      lastError: c.lastError,
    })),
    onboarding: {
      needsProfile: !user,
      needsSource: connections.length === 0,
      needsPrivacy: !privacy,
    },
  });
}));

meRouter.post('/profile', asyncRoute<AuthRequest>(async (req, res) => {
  const username = String(req.body.username ?? '').trim().toLowerCase();
  const displayName = String(req.body.displayName ?? '').trim();
  const bio = req.body.bio ? String(req.body.bio).trim().slice(0, 160) : null;

  if (!USERNAME_RE.test(username)) throw new HttpError(400, 'Username must be 3–20 characters: a–z, 0–9, _ or .');
  if (!displayName || displayName.length > 40) throw new HttpError(400, 'Display name is required (max 40 characters)');
  // Anonymous test sign-ins (Supabase anonymous auth) have no email; give them
  // a unique placeholder so the profile can be created.
  const email = req.userEmail || `anon-${req.userId}@users.soundwave.invalid`;

  try {
    const user = await db.user.upsert({
      where: { id: req.userId! },
      update: { username, displayName, bio },
      create: { id: req.userId!, email, username, displayName, bio },
    });
    res.json(serializeUser(user));
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
      // Say which unique field clashed instead of always blaming the username.
      const target = String((e.meta as any)?.target ?? '');
      if (target.includes('username')) throw new HttpError(409, 'That username is taken');
      if (target.includes('email')) throw new HttpError(409, 'An account with this email already has a profile');
      throw new HttpError(409, 'This profile clashes with an existing one');
    }
    throw e;
  }
}));

/** Your own recent plays (always visible to yourself). */
meRouter.get('/plays', asyncRoute<AuthRequest>(async (req, res) => {
  // Refresh your own listening when you look at it (not only when friends do).
  await withTimeout(syncUsersIfStale([req.userId!]), 4000);
  const plays = await db.play.findMany({
    where: { userId: req.userId! },
    orderBy: { playedAt: 'desc' },
    take: 50,
    select: { title: true, artist: true, album: true, coverUrl: true, url: true, playedAt: true },
  });
  res.json(plays);
}));

/** Delete the account and everything stored about the user. */
meRouter.delete('/', asyncRoute<AuthRequest>(async (req, res) => {
  await db.user.deleteMany({ where: { id: req.userId! } }); // cascades to all user data
  const { error } = await supabase.auth.admin.deleteUser(req.userId!);
  if (error) throw new HttpError(500, `Profile deleted, but sign-in account removal failed: ${error.message}`);
  res.json({ ok: true });
}));
