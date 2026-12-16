import { asArray } from './track';

// MusicBrainz tags and genres, used for mood when the source has no tags of
// its own (ListenBrainz). MusicBrainz allows about 1 request per second per
// client and asks for a User-Agent with contact details.

const API_ROOT = 'https://musicbrainz.org/ws/2';
const USER_AGENT = `Soundwave/0.3 ( ${process.env.MUSICBRAINZ_CONTACT ?? 'https://github.com/gowths20/soundwave'} )`;
const GAP_MS = 1100;

// Serialize every MusicBrainz call in this process, one per GAP_MS.
let chain: Promise<unknown> = Promise.resolve();
let last = 0;
function throttled<T>(fn: () => Promise<T>): Promise<T> {
  const run = chain.then(async () => {
    const wait = last + GAP_MS - Date.now();
    if (wait > 0) await new Promise((r) => setTimeout(r, wait));
    last = Date.now();
    return fn();
  });
  chain = run.catch(() => undefined);
  return run;
}

/** Genres first, then tags, by vote count; lowercased, top 10. Pure. */
export function parseMbTags(body: any): string[] {
  const all = [...asArray<any>(body?.genres), ...asArray<any>(body?.tags)]
    .filter((t) => t?.name && Number(t.count ?? 1) > 0)
    .sort((a, b) => Number(b.count ?? 0) - Number(a.count ?? 0))
    .map((t) => String(t.name).toLowerCase());
  return [...new Set(all)].slice(0, 10);
}

async function lookup(kind: 'recording' | 'artist', mbid: string): Promise<string[]> {
  return throttled(async () => {
    const res = await fetch(`${API_ROOT}/${kind}/${mbid}?inc=tags+genres&fmt=json`, {
      headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) return [];
    return parseMbTags(await res.json().catch(() => null));
  });
}

/** Tags for a track: the recording's own, else its artist's. Empty if unknown. */
export async function getTags(recordingMbid?: string | null, artistMbid?: string | null): Promise<string[]> {
  if (recordingMbid) {
    const tags = await lookup('recording', recordingMbid);
    if (tags.length) return tags;
  }
  if (artistMbid) return lookup('artist', artistMbid);
  return [];
}
