import { asArray, ParsedTrack } from './track';

// ListenBrainz API client (free, no API key). Docs:
// https://listenbrainz.readthedocs.io/en/latest/users/api/core.html
// Reading listens, playing-now and feedback is public; a user's token is
// needed only once, to prove which account is theirs.

const API_ROOT = 'https://api.listenbrainz.org/1';
const USER_AGENT = 'Soundwave/0.3 ( https://github.com/gowths20/soundwave )';

export class ListenBrainzError extends Error {
  constructor(public status: number, message: string) {
    super(`ListenBrainz error ${status}: ${message}`);
  }
}

async function get(path: string, params: Record<string, string> = {}, token?: string): Promise<any> {
  const qs = new URLSearchParams(params).toString();
  const res = await fetch(`${API_ROOT}${path}${qs ? `?${qs}` : ''}`, {
    headers: { 'User-Agent': USER_AGENT, ...(token ? { Authorization: `Token ${token}` } : {}) },
    signal: AbortSignal.timeout(10_000),
  });
  const body: any = await res.json().catch(() => null);
  if (!res.ok) throw new ListenBrainzError(res.status, body?.error ?? `HTTP ${res.status}`);
  return body;
}

// ── Parsing (pure, unit-tested) ──────────────────────────────────────────────

const clean = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : null);

/** Turn a ListenBrainz listen (or feedback item's metadata) into a track. */
export function parseListen(
  l: any,
  opts: { nowPlaying?: boolean; at?: number | null } = {},
): ParsedTrack | null {
  const m = l?.track_metadata ?? {};
  const title = clean(m.track_name);
  const artist = clean(m.artist_name);
  if (!title || !artist) return null;

  const map = m.mbid_mapping ?? {};
  const info = m.additional_info ?? {};
  const recordingMbid = clean(map.recording_mbid) ?? clean(info.recording_mbid) ?? clean(l?.recording_mbid);
  const artistMbid = clean(asArray(map.artist_mbids)[0]) ?? clean(asArray(info.artist_mbids)[0]);
  const caa = clean(map.caa_release_mbid);
  const ts = opts.at ?? (typeof l?.listened_at === 'number' ? l.listened_at : null);
  const nowPlaying = Boolean(opts.nowPlaying || l?.playing_now);

  return {
    title,
    artist,
    album: clean(m.release_name),
    coverUrl: caa ? `https://coverartarchive.org/release/${caa}/front-250` : null,
    url: clean(info.origin_url) ?? (recordingMbid ? `https://musicbrainz.org/recording/${recordingMbid}` : null),
    playedAt: nowPlaying || !ts ? null : new Date(ts * 1000),
    nowPlaying,
    recordingMbid,
    artistMbid,
  };
}

export function parseListens(body: any): ParsedTrack[] {
  return asArray(body?.payload?.listens)
    .map((l) => parseListen(l))
    .filter((t): t is ParsedTrack => t !== null);
}

export function parsePlayingNow(body: any): ParsedTrack | null {
  const l = asArray(body?.payload?.listens)[0];
  return l ? parseListen(l, { nowPlaying: true }) : null;
}

export function parseLoved(body: any): ParsedTrack[] {
  return asArray(body?.feedback)
    .filter((f: any) => f?.score === 1)
    .map((f: any) => parseListen(f, { at: typeof f.created === 'number' ? f.created : null }))
    .filter((t): t is ParsedTrack => t !== null);
}

// ── Calls ────────────────────────────────────────────────────────────────────

/** Check a user token and return the ListenBrainz username it belongs to. */
export async function validateToken(token: string): Promise<string> {
  const body = await get('/validate-token', {}, token);
  if (!body?.valid || !body?.user_name) throw new ListenBrainzError(401, 'Invalid token');
  return body.user_name;
}

export async function getListens(username: string, opts: { from?: Date; count?: number } = {}) {
  const params: Record<string, string> = { count: String(opts.count ?? 100) };
  if (opts.from) params.min_ts = String(Math.floor(opts.from.getTime() / 1000));
  return parseListens(await get(`/user/${encodeURIComponent(username)}/listens`, params));
}

export async function getPlayingNow(username: string) {
  return parsePlayingNow(await get(`/user/${encodeURIComponent(username)}/playing-now`));
}

export async function getLoved(username: string, count = 100) {
  return parseLoved(
    await get(`/feedback/user/${encodeURIComponent(username)}/get-feedback`, {
      score: '1',
      count: String(count),
      metadata: 'true',
    }),
  );
}
