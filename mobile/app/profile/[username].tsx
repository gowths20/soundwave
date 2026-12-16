import { useCallback, useEffect, useState } from 'react';
import { View, Text, ActivityIndicator, ScrollView, Pressable, Image, Alert, RefreshControl } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { api } from '../../lib/api';
import { timeAgo } from '../../lib/format';
import { PlayItem, ProfileView } from '../../types';
import { Avatar } from '../../components/Avatar';
import { MoodChip } from '../../components/MoodChip';
import { TrackRow } from '../../components/TrackRow';

export default function UserProfileScreen() {
  const { username } = useLocalSearchParams<{ username: string }>();
  const [profile, setProfile] = useState<ProfileView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [history, setHistory] = useState<PlayItem[]>([]);
  const [loved, setLoved] = useState<PlayItem[]>([]);
  const [tab, setTab] = useState<'history' | 'loved'>('history');
  const [busy, setBusy] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const p = await api.get<ProfileView>(`/api/profile/${username}`);
      setProfile(p);
      setError(null);
      const [h, l] = await Promise.all([
        p.canSeeHistory ? api.get<PlayItem[]>(`/api/profile/${username}/history`).catch(() => []) : Promise.resolve([]),
        p.canSeeLoved ? api.get<PlayItem[]>(`/api/profile/${username}/loved`).catch(() => []) : Promise.resolve([]),
      ]);
      setHistory(h);
      setLoved(l);
      if (!p.canSeeHistory && p.canSeeLoved) setTab('loved');
    } catch (e: any) {
      setError(e.message);
    }
  }, [username]);

  useEffect(() => { load(); }, [load]);

  const refresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    try {
      await fn();
      await load();
    } catch (e: any) {
      Alert.alert('Something went wrong', e.message);
    } finally {
      setBusy(false);
    }
  };

  if (error) return <View className="flex-1 bg-black items-center justify-center px-8"><Text className="text-zinc-400 text-center">{error}</Text></View>;
  if (!profile) return <View className="flex-1 bg-black items-center justify-center"><ActivityIndicator color="#FF5500" /></View>;

  const rel = profile.relationship;
  const mutual = rel.youFollow && rel.followsYou;
  const np = profile.nowPlaying;
  const list = tab === 'history' ? history : loved;
  const allowed = tab === 'history' ? profile.canSeeHistory : profile.canSeeLoved;

  return (
    <ScrollView className="flex-1 bg-black px-4 pt-4" refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor="#FF5500" />}>
      <View className="flex-row items-center gap-4 mb-3">
        <Avatar name={profile.user.displayName} url={profile.user.avatarUrl} size={64} />
        <View className="flex-1">
          <Text className="text-white text-2xl font-bold">{profile.user.displayName}</Text>
          <Text className="text-zinc-500">@{profile.user.username}{rel.followsYou && !rel.isSelf ? ' · follows you' : ''}</Text>
        </View>
      </View>
      {profile.bio ? <Text className="text-zinc-300 mb-3">{profile.bio}</Text> : null}

      {!rel.isSelf && (
        <View className="flex-row gap-2 mb-5">
          <Pressable
            disabled={busy}
            onPress={() => run(() => (rel.youFollow ? api.delete(`/api/social/follow/${profile.user.id}`) : api.post(`/api/social/follow/${profile.user.id}`)))}
            className={rel.youFollow ? 'flex-1 bg-zinc-800 rounded-xl py-3 items-center' : 'flex-1 bg-orange-500 rounded-xl py-3 items-center'}
          >
            <Text className="text-white font-semibold">{rel.youFollow ? 'Following' : rel.followsYou ? 'Follow back' : 'Follow'}</Text>
          </Pressable>
          {mutual && (
            <Pressable
              disabled={busy}
              onPress={() => run(() => (rel.inYourCloseFriends ? api.delete(`/api/close-friends/${profile.user.id}`) : api.post(`/api/close-friends/${profile.user.id}`)))}
              className={rel.inYourCloseFriends ? 'flex-1 bg-green-700 rounded-xl py-3 items-center' : 'flex-1 bg-zinc-800 rounded-xl py-3 items-center'}
            >
              <Text className="text-white font-semibold">{rel.inYourCloseFriends ? '✓ Close friend' : '+ Close friend'}</Text>
            </Pressable>
          )}
        </View>
      )}

      {np ? (
        <View className="bg-zinc-900 rounded-2xl p-4 flex-row items-center gap-3 mb-3">
          {np.coverUrl ? <Image source={{ uri: np.coverUrl }} className="w-16 h-16 rounded-lg" /> : null}
          <View className="flex-1">
            <Text className={np.isNowPlaying ? 'text-green-500 text-xs mb-1' : 'text-zinc-500 text-xs mb-1'}>
              {np.isNowPlaying ? '● Listening now' : `Played ${timeAgo(np.at)}`}
            </Text>
            <Text className="text-white font-semibold" numberOfLines={1}>{np.title}</Text>
            <Text className="text-zinc-400 text-sm" numberOfLines={1}>{np.artist}</Text>
          </View>
        </View>
      ) : profile.lastActiveAt ? (
        <Text className="text-zinc-500 text-sm mb-3">Last listened {timeAgo(profile.lastActiveAt)}</Text>
      ) : null}

      {profile.mood ? <View className="mb-5"><MoodChip mood={profile.mood} long /></View> : null}

      <View className="flex-row gap-6 border-b border-zinc-900 mb-2">
        {(['history', 'loved'] as const).map((t) => (
          <Pressable key={t} onPress={() => setTab(t)} className={tab === t ? 'pb-2 border-b-2 border-orange-500' : 'pb-2'}>
            <Text className={tab === t ? 'text-white font-semibold' : 'text-zinc-500'}>{t === 'history' ? 'History' : 'Loved'}</Text>
          </Pressable>
        ))}
      </View>
      {!allowed ? (
        <Text className="text-zinc-500 text-sm py-6 text-center">🔒 {profile.user.displayName} keeps this private.</Text>
      ) : list.length ? (
        list.map((item, i) => <TrackRow key={`${item.title}-${i}`} item={item} />)
      ) : (
        <Text className="text-zinc-500 text-sm py-6 text-center">Nothing here yet.</Text>
      )}
      <View className="h-16" />
    </ScrollView>
  );
}
