export type ContentVisibility = 'everyone' | 'friends' | 'close_friends' | 'nobody';

export type MoodType = 'hype' | 'chill' | 'focus' | 'romantic' | 'melancholy' | 'party';

export interface UserProfile {
  id: string;
  username: string;
  displayName: string;
  avatarUrl?: string | null;
  bio?: string | null;
}

export interface UserPrivacy {
  nowPlayingVisibility: ContentVisibility;
  likedSongsVisibility: ContentVisibility;
  historyVisibility: ContentVisibility;
  moodVisibility: ContentVisibility;
  activityVisibility: ContentVisibility;
}

export interface Connection {
  provider: 'listenbrainz' | 'lastfm' | 'apple_music';
  externalUsername: string;
  lastSyncedAt: string | null;
  lastError: string | null;
}

export interface Me {
  profile: UserProfile | null;
  privacy: UserPrivacy | null;
  connections: Connection[];
  onboarding: { needsProfile: boolean; needsSource: boolean; needsPrivacy: boolean };
}

export interface NowPlaying {
  title: string;
  artist: string;
  album: string | null;
  coverUrl: string | null;
  url: string | null;
  isNowPlaying: boolean;
  at: string;
}

/** What the API lets you see about one person. Hidden fields come back null. */
export interface Presence {
  user: UserProfile;
  nowPlaying: NowPlaying | null;
  mood: MoodType | null;
  lastActiveAt: string | null;
}

export interface ProfileView extends Presence {
  bio: string | null;
  canSeeHistory: boolean;
  canSeeLoved: boolean;
  relationship: { isSelf: boolean; youFollow: boolean; followsYou: boolean; inYourCloseFriends: boolean };
}

export interface PlayItem {
  title: string;
  artist: string;
  album?: string | null;
  coverUrl: string | null;
  url: string | null;
  playedAt?: string;
  lovedAt?: string | null;
}

export interface SearchUser extends UserProfile {
  youFollow: boolean;
}

export interface MutualUser extends UserProfile {
  isCloseFriend: boolean;
}
