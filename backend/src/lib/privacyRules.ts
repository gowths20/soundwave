import type { Visibility } from '@prisma/client';

// Pure privacy rules, no database access. Unit-tested in privacyRules.test.ts.

export type Tier = 'self' | 'close_friend' | 'friend' | 'follower' | 'public';
export type PrivacyField = 'nowPlaying' | 'loved' | 'history' | 'mood' | 'activity';

export interface PrivacySettings {
  nowPlayingVisibility: Visibility;
  likedSongsVisibility: Visibility;
  historyVisibility: Visibility;
  moodVisibility: Visibility;
  activityVisibility: Visibility;
}

/** Used when a user has no privacy row yet. Most private sensible defaults. */
export const DEFAULT_PRIVACY: PrivacySettings = {
  nowPlayingVisibility: 'friends',
  likedSongsVisibility: 'friends',
  historyVisibility: 'close_friends',
  moodVisibility: 'close_friends',
  activityVisibility: 'close_friends',
};

const FIELD_TO_SETTING: Record<PrivacyField, keyof PrivacySettings> = {
  nowPlaying: 'nowPlayingVisibility',
  loved: 'likedSongsVisibility',
  history: 'historyVisibility',
  mood: 'moodVisibility',
  activity: 'activityVisibility',
};

/** Pure rule: may a viewer at `tier` see a field set to `visibility`? */
export function isAllowed(visibility: Visibility, tier: Tier): boolean {
  if (tier === 'self') return true;
  switch (visibility) {
    case 'everyone':
      return true;
    case 'friends':
      return tier === 'friend' || tier === 'close_friend';
    case 'close_friends':
      return tier === 'close_friend';
    case 'nobody':
    default:
      return false;
  }
}

export function canView(privacy: PrivacySettings | null | undefined, field: PrivacyField, tier: Tier): boolean {
  return isAllowed((privacy ?? DEFAULT_PRIVACY)[FIELD_TO_SETTING[field]], tier);
}

/** Pure rule combining the three relationship facts into a tier. */
export function tierFrom(facts: {
  isSelf: boolean;
  viewerFollowsOwner: boolean;
  ownerFollowsViewer: boolean;
  ownerListsViewerAsClose: boolean;
}): Tier {
  if (facts.isSelf) return 'self';
  const mutual = facts.viewerFollowsOwner && facts.ownerFollowsViewer;
  // Close friend only counts while the follow is still mutual.
  if (mutual && facts.ownerListsViewerAsClose) return 'close_friend';
  if (mutual) return 'friend';
  if (facts.viewerFollowsOwner) return 'follower';
  return 'public';
}
