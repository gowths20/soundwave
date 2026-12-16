import { useCallback, useState } from 'react';
import { View, Text, ScrollView, Pressable, RefreshControl } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useAuthStore } from '../../store/authStore';
import { api } from '../../lib/api';
import { timeAgo } from '../../lib/format';
import { PlayItem } from '../../types';
import { Avatar } from '../../components/Avatar';
import { TrackRow } from '../../components/TrackRow';

export default function MyProfileScreen() {
  const router = useRouter();
  const { me, refreshMe, signOut } = useAuthStore();
  const [plays, setPlays] = useState<PlayItem[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    setRefreshing(true);
    await refreshMe();
    setPlays(await api.get<PlayItem[]>('/api/me/plays').catch(() => []));
    setRefreshing(false);
  }, [refreshMe]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const profile = me?.profile;
  const conn = me?.connections[0];
  const sourceName = conn?.provider === 'lastfm' ? 'Last.fm' : 'ListenBrainz';

  return (
    <ScrollView className="flex-1 bg-black px-4 pt-16" refreshControl={<RefreshControl refreshing={refreshing} onRefresh={load} tintColor="#FF5500" />}>
      <View className="flex-row items-center gap-4 mb-4">
        <Avatar name={profile?.displayName ?? '?'} url={profile?.avatarUrl} size={64} />
        <View className="flex-1">
          <Text className="text-white text-2xl font-bold">{profile?.displayName}</Text>
          <Text className="text-zinc-500">@{profile?.username}</Text>
        </View>
        <Pressable onPress={() => router.push('/settings')} className="bg-zinc-900 rounded-lg px-3 py-2">
          <Text className="text-white text-sm">Settings</Text>
        </Pressable>
      </View>
      {profile?.bio ? <Text className="text-zinc-300 mb-4">{profile.bio}</Text> : null}

      <Pressable onPress={() => router.push('/settings/connections')} className="bg-zinc-900 rounded-xl px-4 py-3 mb-6">
        {conn ? (
          <>
            <Text className="text-white text-sm">{sourceName}: {conn.externalUsername}</Text>
            <Text className={conn.lastError ? 'text-red-400 text-xs mt-1' : 'text-zinc-500 text-xs mt-1'}>
              {conn.lastError ? 'Last sync failed. Tap for details.' : `Synced ${timeAgo(conn.lastSyncedAt) || 'soon'}`}
            </Text>
          </>
        ) : (
          <Text className="text-orange-500 text-sm font-semibold">Connect ListenBrainz so friends can see your music ›</Text>
        )}
      </Pressable>

      <Text className="text-white text-lg font-bold mb-2">Your recent listening</Text>
      <Text className="text-zinc-500 text-xs mb-2">Only you see this list. Friends see what your privacy settings allow.</Text>
      {plays.length ? plays.map((p, i) => <TrackRow key={`${p.playedAt}-${i}`} item={p} />) : (
        <Text className="text-zinc-500 text-sm">Nothing yet. Play something in your music app.</Text>
      )}

      <Pressable onPress={signOut} className="mt-10 mb-16 bg-zinc-900 rounded-xl py-4 items-center">
        <Text className="text-red-500 font-semibold">Sign Out</Text>
      </Pressable>
    </ScrollView>
  );
}
