import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dominantMood, moodFromTags } from './moodRules';

test('single-track mapping', () => {
  assert.equal(moodFromTags(['Lo-Fi', 'beats']), 'chill');
  assert.equal(moodFromTags(['trap', 'hip-hop']), 'hype');
  assert.equal(moodFromTags(['sad', 'emo']), 'melancholy');
  assert.equal(moodFromTags(['field recording']), null);
});

test('needs at least 3 tagged tracks', () => {
  assert.equal(dominantMood([['lo-fi'], ['ambient']]), null);
  assert.equal(dominantMood([['lo-fi'], ['ambient'], [], []]), null);
});

test('picks the most common mood', () => {
  const r = dominantMood([['lo-fi'], ['ambient'], ['trap'], ['jazz']]);
  assert.equal(r?.mood, 'chill');
  assert.equal(r?.confidence, 0.75);
});
