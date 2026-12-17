import 'dotenv/config';
import { timingSafeEqual } from 'crypto';
import express, { NextFunction, Request, Response } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { meRouter } from './routes/me';
import { connectRouter } from './routes/connect';
import { feedRouter } from './routes/feed';
import { profileRouter } from './routes/profile';
import { socialRouter } from './routes/social';
import { privacyRouter } from './routes/privacy';
import { closeFriendsRouter } from './routes/closeFriends';
import { rateLimiter } from './middleware/rateLimit';
import { authMiddleware } from './middleware/auth';
import { HttpError } from './lib/asyncRoute';
import { runCycle } from './services/cycle';
import { db } from './lib/db';

const app = express();

app.set('trust proxy', 1); // behind Railway / Vercel proxies; needed for rate limiting by IP
app.use(helmet());
app.use(cors());
app.use(express.json({ limit: '100kb' }));
app.use(rateLimiter);

app.get('/health', (_, res) => res.json({ ok: true, ts: Date.now() }));

/** Checks the database connection. Reports the kind of failure, never secrets. */
app.get('/health/db', async (_req, res) => {
  const started = Date.now();
  try {
    await db.$queryRaw`SELECT 1`;
    res.json({ db: 'ok', ms: Date.now() - started });
  } catch (e: any) {
    const msg = String(e?.message ?? e);
    let reason = 'unknown error';
    if (/password authentication failed|Authentication failed/i.test(msg)) reason = 'wrong password';
    else if (/Tenant or user not found/i.test(msg)) reason = 'wrong user or host in the address';
    else if (/Can't reach database server|ENOTFOUND|ECONNREFUSED|timed out/i.test(msg)) reason = 'cannot reach the database server';
    else if (/invalid port|invalid connection string|Error parsing connection string|P1013/i.test(msg)) reason = 'address is malformed (check special characters in the password)';
    res.status(503).json({ db: 'error', reason, ms: Date.now() - started });
  }
});

app.use('/api/me', authMiddleware, meRouter);
app.use('/api/connect', connectRouter); // auth applied per route (the Last.fm callback is public)
app.use('/api/feed', authMiddleware, feedRouter);
app.use('/api/profile', authMiddleware, profileRouter);
app.use('/api/social', authMiddleware, socialRouter);
app.use('/api/privacy', authMiddleware, privacyRouter);
app.use('/api/close-friends', authMiddleware, closeFriendsRouter);

/** Background pass for hosts without a worker process (e.g. Vercel Cron). */
app.all('/internal/cron', async (req, res, next) => {
  const secret = process.env.CRON_SECRET;
  const given = Buffer.from(req.headers.authorization ?? '');
  const expected = Buffer.from(`Bearer ${secret}`);
  if (!secret || given.length !== expected.length || !timingSafeEqual(given, expected)) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  try {
    res.json(await runCycle());
  } catch (e) {
    next(e);
  }
});

app.use((_req, res) => res.status(404).json({ error: 'Not found' }));

// eslint-disable-next-line @typescript-eslint/no-unused-vars
app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof HttpError) return res.status(err.status).json({ error: err.message });
  console.error('[api] unhandled error', err);
  res.status(500).json({ error: 'Something went wrong' });
});

// Export for Vercel serverless
export default app;

// Start server when run directly (local dev / Railway)
if (require.main === module) {
  const PORT = process.env.PORT ?? 3000;
  app.listen(PORT, () => console.log(`Soundwave API running on :${PORT}`));
}
