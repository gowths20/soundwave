import { createHash } from 'crypto';

// Last.fm Web API client. Docs: https://www.last.fm/api
// Read the API terms before launch (storage limits, commercial use).

const API_ROOT = 'https://ws.audioscrobbler.com/2.0/';
const USER_AGENT = 'Soundwave/0.2 (social listening app)';

function apiKey() {
  const key = process.env.LASTFM_API_KEY;
  if (!key) throw new Error('LASTFM_API_KEY is not set');
  return key;
}

export class LastfmError extends Error {
  constructor(public code: number, message: string) {
    super(`Last.fm error ${code}: ${message}`);
  }
}

/** api_sig = md5(sorted key+value pairs, excluding format/callback, + secret). */
export function signParams(params: Record<string, string>, secret: string): string {
  const base = Object.keys(params)
    .filter((k) => k !== 'format' && k !== 'callback')
    .sort()
    .map((k) => k + params[k])
    .join('');
  return createHash('md5').update(base + secret, 'utf8').digest('hex');
}

async function call(method: string, params: Record<string, string>, signed = false): Promise<any> {
  const all: Record<string, string> = { method, api_key: apiKey(), ...params };
  if (signed) {
    const secret = process.env.LASTFM_SHARED_SECRET;
    if (!secret) throw new Error('LASTFM_SHARED_SECRET is not set');
    all.api_sig = signParams(all, secret);
  }
  all.format = 'json';

  const res = await fetch(`${API_ROOT}?${new URLSearchParams(all)}`, {
    headers: { 'User-Agent': USER_AGENT },
    signal: AbortSignal.timeout(10_000),
  });
  const body: any = await res.json().catch(() => null);
  if (body?.error) throw new LastfmError(body.error, body.message ?? 'unknown');
  if (!res.ok || !body) throw new LastfmError(res.status, `HTTP ${res.status}`);
  return body;
}

// ── Auth ─────────────────────────────────────────────────────────────────────

/** URL the user opens to approve the app. Last.fm appends ?token=… to cb. */
export function authUrl(callbackUrl: string): string {
  return `https://www.last.fm/api/auth/?${new URLSearchParams({ api_key: apiKey(), cb: callbackUrl })}`;
}

/** Exchange the one-time token for the user's Last.fm username (proves ownership). */
export async function getSessionUsername(token: string): Promise<string> {
  const body = await call('auth.getSession', { token }, true);
  const name = body?.session?.name;
  if (!name) throw new LastfmError(0, 'No session returned');
  return name;
}

// ── Parsing (pure, unit-tested) ──────────────────────────────────────────────

export interface ParsedTrack {
  title: string;
  artist: string;
  album: string | null;
  coverUrl: string | null;
  url: string | null;
  playedAt: Date | null; // null when now playing
  nowPlaying: boolean;
}

/** Last.fm returns a single object instead of an array when there is one item. */
export function asArray<T>(v: T | T[] | undefined | null): T[] {
  if (v == null) return [];
  return Array.isArray(v) ? v : [v];
}

export function pickImage(images: any): string | null {
  const list = asArray<any>(images);
  for (const size of ['extralarge', 'large', 'medium', 'small']) {
    const hit = list.find((i) => i?.size === size && i['#text']);
    if (hit) return hit['#text'];
  }
  return null;
}

function artistName(a: any): string {
  if (!a) return '';
  if (typeof a === 'string') return a;
  return a.name ?? a['#text'] ?? '';
}

export function parseTrack(t: any): ParsedTrack | null {
  const title = t?.name?.trim();
  const artist = artistName(t?.artist).trim();
  if (!title || !artist) return null;
  const nowPlaying = t?.['@attr']?.nowplaying === 'true';
  const uts = Number(t?.date?.uts);
  return {
    title,
    artist,
    album: (t?.album?.['#text'] || t?.album?.title || '').trim() || null,
    coverUrl: pickImage(t?.image),
    url: t?.url ?? null,
    playedAt: nowPlaying || !uts ? null : new Date(uts * 1000),
    nowPlaying,
  };
}

export function parseRecentTracks(body: any): ParsedTrack[] {
  return asArray(body?.recenttracks?.track).map(parseTrack).filter((t): t is ParsedTrack => t !== null);
}

export function parseLovedTracks(body: any): ParsedTrack[] {
  return asArray(body?.lovedtracks?.track).map(parseTrack).filter((t): t is ParsedTrack => t !== null);
}

export function parseTags(body: any): string[] {
  return asArray<any>(body?.toptags?.tag)
    .filter((t) => Number(t?.count ?? 1) > 0)
    .slice(0, 10)
    .map((t) => String(t.name).toLowerCase());
}

// ── Reads ────────────────────────────────────────────────────────────────────

export async function getRecentTracks(username: string, opts: { from?: Date; limit?: number } = {}) {
  const params: Record<string, string> = { user: username, limit: String(opts.limit ?? 50) };
  if (opts.from) params.from = String(Math.floor(opts.from.getTime() / 1000));
  return parseRecentTracks(await call('user.getRecentTracks', params));
}

export async function getLovedTracks(username: string, limit = 100) {
  return parseLovedTracks(await call('user.getLovedTracks', { user: username, limit: String(limit) }));
}

export async function getTrackTags(artist: string, title: string): Promise<string[]> {
  try {
    const tags = parseTags(await call('track.getTopTags', { artist, track: title, autocorrect: '1' }));
    if (tags.length) return tags;
  } catch (e) {
    if (!(e instanceof LastfmError)) throw e;
  }
  // Many tracks have no tags; the artist's tags are a reasonable fallback.
  try {
    return parseTags(await call('artist.getTopTags', { artist, autocorrect: '1' }));
  } catch (e) {
    if (e instanceof LastfmError) return [];
    throw e;
  }
}
