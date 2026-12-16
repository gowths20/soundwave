// Pure mood rules, no database access. Unit-tested in moodRules.test.ts.

export const MOODS = ['hype', 'chill', 'focus', 'romantic', 'melancholy', 'party'] as const;
export type Mood = (typeof MOODS)[number];

// Tag keywords per mood. Last.fm tags are crowd-sourced and noisy, so the
// result is shown as a soft label ("leaning chill"), never as a fact.
const MOOD_TAGS: Record<Mood, string[]> = {
  hype: ['hip-hop', 'hip hop', 'rap', 'trap', 'drill', 'edm', 'workout', 'metal', 'energetic'],
  chill: ['lo-fi', 'lofi', 'chillout', 'chill', 'ambient', 'indie', 'jazz', 'downtempo'],
  focus: ['instrumental', 'classical', 'post-rock', 'study', 'piano', 'soundtrack', 'carnatic'],
  romantic: ['rnb', 'r&b', 'soul', 'love', 'romantic', 'acoustic', 'melody'],
  melancholy: ['sad', 'emo', 'shoegaze', 'melancholic', 'melancholy', 'heartbreak'],
  party: ['dance', 'house', 'pop', 'disco', 'party', 'kuthu', 'bollywood'],
};

/** Best mood for one track's tags, or null if nothing matches. */
export function moodFromTags(tags: string[]): Mood | null {
  const t = tags.map((s) => s.toLowerCase());
  let best: Mood | null = null;
  let bestScore = 0;
  for (const mood of MOODS) {
    const score = MOOD_TAGS[mood].filter((k) => t.some((x) => x.includes(k))).length;
    if (score > bestScore) {
      best = mood;
      bestScore = score;
    }
  }
  return best;
}

/** Dominant mood over several tracks. Needs at least `minTagged` matches. */
export function dominantMood(trackTags: string[][], minTagged = 3): { mood: Mood; confidence: number } | null {
  const counts = new Map<Mood, number>();
  let tagged = 0;
  for (const tags of trackTags) {
    const m = moodFromTags(tags);
    if (!m) continue;
    tagged++;
    counts.set(m, (counts.get(m) ?? 0) + 1);
  }
  if (tagged < minTagged) return null;
  const [mood, n] = [...counts.entries()].sort((a, b) => b[1] - a[1])[0];
  return { mood, confidence: n / trackTags.length };
}
