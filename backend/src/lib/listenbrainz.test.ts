import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseListens, parseLoved, parsePlayingNow } from './listenbrainz';
import { parseMbTags } from './musicbrainz';

const listen = {
  listened_at: 1700000000,
  track_metadata: {
    artist_name: 'Artist A',
    track_name: 'Song A',
    release_name: 'Album A',
    additional_info: { origin_url: 'https://open.spotify.com/track/x' },
    mbid_mapping: {
      recording_mbid: 'rec-1',
      artist_mbids: ['art-1'],
      caa_release_mbid: 'rel-1',
    },
  },
};

test('parses a listen with MusicBrainz mapping', () => {
  const [t] = parseListens({ payload: { listens: [listen] } });
  assert.equal(t.title, 'Song A');
  assert.equal(t.artist, 'Artist A');
  assert.equal(t.album, 'Album A');
  assert.equal(t.playedAt?.toISOString(), new Date(1700000000 * 1000).toISOString());
  assert.equal(t.nowPlaying, false);
  assert.equal(t.recordingMbid, 'rec-1');
  assert.equal(t.artistMbid, 'art-1');
  assert.equal(t.coverUrl, 'https://coverartarchive.org/release/rel-1/front-250');
  assert.equal(t.url, 'https://open.spotify.com/track/x');
});

test('listen without mapping still parses, no cover, MusicBrainz-free', () => {
  const [t] = parseListens({
    payload: { listens: [{ listened_at: 1, track_metadata: { artist_name: 'B', track_name: 'S' } }] },
  });
  assert.equal(t.coverUrl, null);
  assert.equal(t.url, null);
  assert.equal(t.recordingMbid, null);
});

test('skips listens missing a title or artist', () => {
  assert.deepEqual(parseListens({ payload: { listens: [{ track_metadata: { artist_name: 'X' } }] } }), []);
  assert.deepEqual(parseListens({}), []);
});

test('playing now has no time and is flagged', () => {
  const t = parsePlayingNow({ payload: { listens: [{ playing_now: true, track_metadata: listen.track_metadata }] } });
  assert.equal(t?.nowPlaying, true);
  assert.equal(t?.playedAt, null);
  assert.equal(parsePlayingNow({ payload: { listens: [] } }), null);
});

test('loved: only score 1, created becomes the date', () => {
  const loved = parseLoved({
    feedback: [
      { score: 1, created: 1700000100, recording_mbid: 'r9', track_metadata: { artist_name: 'L', track_name: 'Loved' } },
      { score: -1, created: 1700000200, track_metadata: { artist_name: 'H', track_name: 'Hated' } },
      { score: 1, created: 1700000300 }, // no metadata
    ],
  });
  assert.equal(loved.length, 1);
  assert.equal(loved[0].title, 'Loved');
  assert.equal(loved[0].recordingMbid, 'r9');
  assert.equal(loved[0].playedAt?.toISOString(), new Date(1700000100 * 1000).toISOString());
});

test('MusicBrainz tags: genres and tags merged by votes, deduped', () => {
  const tags = parseMbTags({
    genres: [{ name: 'Hip Hop', count: 5 }],
    tags: [{ name: 'hip hop', count: 3 }, { name: 'trap', count: 4 }, { name: 'zero', count: 0 }],
  });
  assert.deepEqual(tags, ['hip hop', 'trap']);
});
