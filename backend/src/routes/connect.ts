import { Router } from 'express';
import { db } from '../lib/db';
import * as lastfm from '../lib/lastfm';
import * as listenbrainz from '../lib/listenbrainz';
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

  res.json(await linkConnection(req.userId!, 'lastfm', username));
}));

/**
 * ListenBrainz: the user pastes their user token once. Validating it proves
 * which account is theirs; the token itself is not stored (all reads are public).
 */
connectRouter.post('/listenbrainz', authMiddleware, asyncRoute<AuthRequest>(async (req, res) => {
  const token = String(req.body.token ?? '').trim();
  if (!/^[A-Za-z0-9-]{20,64}$/.test(token)) throw new HttpError(400, 'That doesn\'t look like a ListenBrainz user token');

  const user = await db.user.findUnique({ where: { id: req.userId! } });
  if (!user) throw new HttpError(400, 'Create your profile first');

  let username: string;
  try {
    username = await listenbrainz.validateToken(token);
  } catch (e) {
    if (e instanceof listenbrainz.ListenBrainzError) {
      throw new HttpError(400, 'ListenBrainz did not accept that token. Copy it again from your ListenBrainz settings.');
    }
    throw e;
  }

  const conn = await linkConnection(req.userId!, 'listenbrainz', username);
  res.json(conn);
}));

/** Save a verified connection (one external account per Soundwave user) and run the first sync. */
async function linkConnection(userId: string, provider: string, username: string) {
  const taken = await db.musicConnection.findFirst({
    where: { provider, externalUsername: { equals: username, mode: 'insensitive' }, NOT: { userId } },
  });
  if (taken) throw new HttpError(409, 'That account is already linked to another Soundwave user');

  // One active source per user: connecting a new one replaces the old.
  await db.musicConnection.deleteMany({ where: { userId, NOT: { provider } } });
  const conn = await db.musicConnection.upsert({
    where: { userId_provider: { userId, provider } },
    update: { externalUsername: username, active: true, lastError: null, lastSyncedAt: null, lastLovedSyncAt: null },
    create: { userId, provider, externalUsername: username },
  });

  await syncConnection(conn).catch((e) => console.warn('[connect] first sync failed', e.message));
  const fresh = await db.musicConnection.findUnique({ where: { id: conn.id } });
  return { provider, externalUsername: username, lastSyncedAt: fresh?.lastSyncedAt ?? null, lastError: fresh?.lastError ?? null };
}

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
