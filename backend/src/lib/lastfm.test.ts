import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'crypto';
import { asArray, parseRecentTracks, parseLovedTracks, parseTags, signParams } from './lastfm';

test('signature: sorted pairs + secret, format excluded', () => {
  const sig = signParams({ method: 'auth.getSession', api_key: 'KEY', token: 'TOK', format: 'json' }, 'SECRET');
  const expected = createHash('md5').update('api_keyKEYmethodauth.getSessiontokenTOKSECRET').digest('hex');
  assert.equal(sig, expected);
});

test('asArray handles single object, array and missing', () => {
  assert.deepEqual(asArray({ a: 1 }), [{ a: 1 }]);
  assert.deepEqual(asArray([1, 2]), [1, 2]);
  assert.deepEqual(asArray(undefined), []);
});

const recent = {
  recenttracks: {
    track: [
      {
        name: 'Now Song',
        artist: { '#text': 'Artist A', mbid: '' },
        album: { '#text': 'Album A' },
        image: [{ size: 'small', '#text': 's.jpg' }, { size: 'extralarge', '#text': 'xl.jpg' }],
        url: 'https://www.last.fm/music/a',
        '@attr': { nowplaying: 'true' },
      },
      {
        name: 'Old Song',
        artist: { '#text': 'Artist B' },
        album: { '#text': '' },
        image: [{ size: 'medium', '#text': '' }],
        date: { uts: '1700000000', '#text': '…' },
      },
      { name: '', artist: { '#text': 'Broken' } },
    ],
  },
};

test('parses now playing and played tracks, skips broken rows', () => {
  const t = parseRecentTracks(recent);
  assert.equal(t.length, 2);
  assert.equal(t[0].nowPlaying, true);
  assert.equal(t[0].playedAt, null);
  assert.equal(t[0].coverUrl, 'xl.jpg');
  assert.equal(t[0].album, 'Album A');
  assert.equal(t[1].nowPlaying, false);
  assert.equal(t[1].playedAt?.toISOString(), new Date(1700000000 * 1000).toISOString());
  assert.equal(t[1].album, null);
  assert.equal(t[1].coverUrl, null);
});

test('single-track response (object, not array)', () => {
  const t = parseRecentTracks({ recenttracks: { track: recent.recenttracks.track[1] } });
  assert.equal(t.length, 1);
  assert.equal(t[0].title, 'Old Song');
});

test('empty response', () => {
  assert.deepEqual(parseRecentTracks({ recenttracks: { track: [] } }), []);
  assert.deepEqual(parseRecentTracks({}), []);
});

test('loved tracks use artist.name', () => {
  const t = parseLovedTracks({
    lovedtracks: { track: [{ name: 'L', artist: { name: 'Art', url: 'x' }, date: { uts: '1700000001' } }] },
  });
  assert.equal(t[0].artist, 'Art');
  assert.ok(t[0].playedAt);
});

test('tags: lowercased, zero-count dropped', () => {
  const tags = parseTags({ toptags: { tag: [{ name: 'Lo-Fi', count: 100 }, { name: 'junk', count: 0 }] } });
  assert.deepEqual(tags, ['lo-fi']);
});
