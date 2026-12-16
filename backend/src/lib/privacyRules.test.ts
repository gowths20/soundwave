import { test } from 'node:test';
import assert from 'node:assert/strict';
import { canView, isAllowed, tierFrom, Tier, DEFAULT_PRIVACY } from './privacyRules';

const TIERS: Tier[] = ['self', 'close_friend', 'friend', 'follower', 'public'];

// The full truth table. If you change a rule, change it here on purpose.
const EXPECTED: Record<string, Tier[]> = {
  everyone: ['self', 'close_friend', 'friend', 'follower', 'public'],
  friends: ['self', 'close_friend', 'friend'],
  close_friends: ['self', 'close_friend'],
  nobody: ['self'],
};

for (const [visibility, allowed] of Object.entries(EXPECTED)) {
  for (const tier of TIERS) {
    test(`${visibility} / ${tier}`, () => {
      assert.equal(isAllowed(visibility as any, tier), allowed.includes(tier));
    });
  }
}

test('unknown visibility value is denied', () => {
  assert.equal(isAllowed('bogus' as any, 'friend'), false);
});

test('missing privacy row falls back to defaults', () => {
  assert.equal(canView(null, 'history', 'friend'), false); // default close_friends
  assert.equal(canView(null, 'history', 'close_friend'), true);
  assert.equal(canView(null, 'nowPlaying', 'friend'), true); // default friends
  assert.equal(canView(null, 'nowPlaying', 'follower'), false);
});

test('each field reads its own setting', () => {
  const p = { ...DEFAULT_PRIVACY, moodVisibility: 'nobody' as const, likedSongsVisibility: 'everyone' as const };
  assert.equal(canView(p, 'mood', 'close_friend'), false);
  assert.equal(canView(p, 'loved', 'public'), true);
});

const base = { isSelf: false, viewerFollowsOwner: false, ownerFollowsViewer: false, ownerListsViewerAsClose: false };

test('tier: self', () => assert.equal(tierFrom({ ...base, isSelf: true }), 'self'));
test('tier: stranger', () => assert.equal(tierFrom(base), 'public'));
test('tier: follower only', () => assert.equal(tierFrom({ ...base, viewerFollowsOwner: true }), 'follower'));
test('tier: owner follows viewer only is still public', () =>
  assert.equal(tierFrom({ ...base, ownerFollowsViewer: true }), 'public'));
test('tier: mutual', () =>
  assert.equal(tierFrom({ ...base, viewerFollowsOwner: true, ownerFollowsViewer: true }), 'friend'));
test('tier: close friend needs mutual', () => {
  assert.equal(tierFrom({ ...base, viewerFollowsOwner: true, ownerFollowsViewer: true, ownerListsViewerAsClose: true }), 'close_friend');
  assert.equal(tierFrom({ ...base, viewerFollowsOwner: true, ownerListsViewerAsClose: true }), 'follower');
});
