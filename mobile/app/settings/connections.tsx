import { View, Text, Pressable, ScrollView, Alert } from 'react-native';
import { useAuthStore } from '../../store/authStore';
import { api } from '../../lib/api';
import { timeAgo } from '../../lib/format';
import { ScrobbleHelp } from '../../components/ScrobbleHelp';
import { ConnectListenbrainz } from '../../components/ConnectListenbrainz';

const NAMES: Record<string, string> = { listenbrainz: 'ListenBrainz', lastfm: 'Last.fm', apple_music: 'Apple Music' };

export default function ConnectionsScreen() {
  const { me, refreshMe } = useAuthStore();
  const conn = me?.connections[0];

  const disconnect = () =>
    conn &&
    Alert.alert(`Disconnect ${NAMES[conn.provider]}?`, 'Your stored listening history and loved songs will be deleted from Soundwave.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Disconnect',
        style: 'destructive',
        onPress: async () => {
          try {
            await api.delete(`/api/connect/${conn.provider}`);
            await refreshMe();
          } catch (e: any) {
            Alert.alert('Could not disconnect', e.message);
          }
        },
      },
    ]);

  return (
    <ScrollView className="flex-1 bg-black px-6 pt-4" keyboardShouldPersistTaps="handled">
      <Text className="text-white text-2xl font-bold mb-6">Connected music</Text>

      {conn ? (
        <View className="bg-zinc-900 rounded-2xl p-4 mb-6">
          <Text className="text-white font-semibold mb-1">{NAMES[conn.provider] ?? conn.provider}</Text>
          <Text className="text-zinc-300 text-sm">Connected as {conn.externalUsername}</Text>
          <Text className="text-zinc-500 text-xs mt-1">Last synced {timeAgo(conn.lastSyncedAt) || 'not yet'}</Text>
          {conn.lastError ? <Text className="text-red-400 text-xs mt-2">Last sync failed: {conn.lastError}</Text> : null}
          <Pressable onPress={disconnect} className="bg-zinc-800 rounded-xl py-3 items-center mt-4">
            <Text className="text-red-400">Disconnect</Text>
          </Pressable>
        </View>
      ) : (
        <>
          <ScrobbleHelp />
          <ConnectListenbrainz />
        </>
      )}

      <View className="bg-zinc-900 rounded-2xl p-4 my-6 opacity-60">
        <Text className="text-white font-semibold mb-1">Apple Music</Text>
        <Text className="text-zinc-400 text-sm">Coming soon. For now, use a ListenBrainz scrobbler app with Apple Music.</Text>
      </View>
    </ScrollView>
  );
}
