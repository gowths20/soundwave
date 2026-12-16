/** One track as reported by a music source (Last.fm, ListenBrainz). */
export interface ParsedTrack {
  title: string;
  artist: string;
  album: string | null;
  coverUrl: string | null;
  url: string | null;
  playedAt: Date | null; // null when now playing
  nowPlaying: boolean;
  /** MusicBrainz ids, when the source knows them (used for tag lookups). */
  recordingMbid?: string | null;
  artistMbid?: string | null;
}

/** Some APIs return a single object instead of an array when there is one item. */
export function asArray<T>(v: T | T[] | undefined | null): T[] {
  if (v == null) return [];
  return Array.isArray(v) ? v : [v];
}
