import { Router } from 'express';
import { db } from '../lib/db';
import * as lastfm from '../lib/lastfm';
import { asyncRoute, HttpError } from '../lib/asyncRoute';
import { authMiddleware, AuthRequest } from '../middleware/auth';
import { syncConnection } from '../services/sync';

export const connectRouter = Router();

// Only redirect back into our own app, never to arbitrary sites.
function allowedRedirect(url: string): boolean {
  const prefixes = (process.env.APP_REDIRECT_PREFIXES ?? 'soundwave://,exp://')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  return prefixes.some((p) => url.startsWith(p));
}

function publicApiUrl(): string {
  const url = process.env.PUBLIC_API_URL;
  if (!url) throw new HttpError(500, 'PUBLIC_API_URL is not set');
  return url.replace(/\/$/, '');
}

/**
 * Step 1 (app): get the Last.fm approval URL. The app's own return URL is
 * packed into our callback path, because Last.fm appends ?token=… to cb.
 */
connectRouter.get('/lastfm/url', authMiddleware, asyncRoute<AuthRequest>(async (req, res) => {
  const redirect = String(req.query.redirect ?? '');
  if (!allowedRedirect(redirect)) throw new HttpError(400, 'Invalid redirect');
  const packed = Buffer.from(redirect, 'utf8').toString('base64url');
  res.json({ url: lastfm.authUrl(`${publicApiUrl()}/api/connect/lastfm/callback/${packed}`) });
}));

/** Step 2 (browser): Last.fm sends the user here; bounce the token back into the app. */
connectRouter.get('/lastfm/callback/:packed', (req, res) => {
  let redirect = '';
  try {
    redirect = Buffer.from(req.params.packed, 'base64url').toString('utf8');
  } catch {
    /* falls through to the check below */
  }
  const token = String(req.query.token ?? '');
  if (!allowedRedirect(redirect) || !/^[A-Za-z0-9_-]{8,64}$/.test(token)) {
    return res.status(400).send('Invalid Last.fm callback. Close this window and try again from the app.');
  }
  const sep = redirect.includes('?') ? '&' : '?';
  res.redirect(302, `${redirect}${sep}token=${encodeURIComponent(token)}`);
});

/** Step 3 (app): exchange the token, which proves the user owns that Last.fm account. */
connectRouter.post('/lastfm', authMiddleware, asyncRoute<AuthRequest>(async (req, res) => {
  const token = String(req.body.token ?? '');
  if (!token) throw new HttpError(400, 'Missing token');

  const user = await db.user.findUnique({ where: { id: req.userId! } });
  if (!user) throw new HttpError(400, 'Create your profile first');

  let username: string;
  try {
    username = await lastfm.getSessionUsername(token);
  } catch (e) {
    if (e instanceof lastfm.LastfmError) throw new HttpError(400, 'Last.fm did not approve the connection. Please try again.');
    throw e;
  }

  const taken = await db.musicConnection.findFirst({
    where: { provider: 'lastfm', externalUsername: { equals: username, mode: 'insensitive' }, NOT: { userId: req.userId! } },
  });
  if (taken) throw new HttpError(409, 'That Last.fm account is already linked to another Soundwave user');

  const conn = await db.musicConnection.upsert({
    where: { userId_provider: { userId: req.userId!, provider: 'lastfm' } },
    update: { externalUsername: username, active: true, lastError: null, lastSyncedAt: null, lastLovedSyncAt: null },
    create: { userId: req.userId!, provider: 'lastfm', externalUsername: username },
  });

  // First sync so the profile isn't empty. Errors are recorded on the connection.
  await syncConnection(conn).catch((e) => console.warn('[connect] first sync failed', e.message));
  const fresh = await db.musicConnection.findUnique({ where: { id: conn.id } });

  res.json({ provider: 'lastfm', externalUsername: username, lastSyncedAt: fresh?.lastSyncedAt, lastError: fresh?.lastError });
}));

/** Disconnect a source and delete everything we stored from it. */
connectRouter.delete('/:provider', authMiddleware, asyncRoute<AuthRequest>(async (req, res) => {
  const provider = req.params.provider;
  const userId = req.userId!;
  await db.$transaction([
    db.musicConnection.deleteMany({ where: { userId, provider } }),
    db.play.deleteMany({ where: { userId, source: provider } }),
    db.lovedTrack.deleteMany({ where: { userId } }),
    db.listeningState.deleteMany({ where: { userId } }),
    db.userMood.deleteMany({ where: { userId } }),
  ]);
  res.json({ ok: true });
}));
