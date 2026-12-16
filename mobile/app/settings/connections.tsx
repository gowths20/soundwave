import { View, Text, Pressable, ActivityIndicator, ScrollView, Alert } from 'react-native';
import { useAuthStore } from '../../store/authStore';
import { useConnectLastfm } from '../../hooks/useConnectLastfm';
import { api } from '../../lib/api';
import { timeAgo } from '../../lib/format';
import { ScrobbleHelp } from '../../components/ScrobbleHelp';

export default function ConnectionsScreen() {
  const { me, refreshMe } = useAuthStore();
  const { connect, connecting } = useConnectLastfm();
  const lastfm = me?.connections.find((c) => c.provider === 'lastfm');

  const disconnect = () =>
    Alert.alert('Disconnect Last.fm?', 'Your stored listening history and loved songs will be deleted from Soundwave.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Disconnect',
        style: 'destructive',
        onPress: async () => {
          try {
            await api.delete('/api/connect/lastfm');
            await refreshMe();
          } catch (e: any) {
            Alert.alert('Could not disconnect', e.message);
          }
        },
      },
    ]);

  return (
    <ScrollView className="flex-1 bg-black px-6 pt-4">
      <Text className="text-white text-2xl font-bold mb-6">Connected music</Text>

      <View className="bg-zinc-900 rounded-2xl p-4 mb-6">
        <Text className="text-white font-semibold mb-1">Last.fm</Text>
        {lastfm ? (
          <>
            <Text className="text-zinc-300 text-sm">Connected as {lastfm.externalUsername}</Text>
            <Text className="text-zinc-500 text-xs mt-1">Last synced {timeAgo(lastfm.lastSyncedAt) || 'not yet'}</Text>
            {lastfm.lastError ? (
              <Text className="text-red-400 text-xs mt-2">
                Last sync failed: {lastfm.lastError}. If "Hide recent listening" is on in your Last.fm privacy settings, turn it off.
              </Text>
            ) : null}
            <View className="flex-row gap-2 mt-4">
              <Pressable onPress={connect} disabled={connecting} className="flex-1 bg-zinc-800 rounded-xl py-3 items-center">
                {connecting ? <ActivityIndicator color="white" /> : <Text className="text-white">Reconnect</Text>}
              </Pressable>
              <Pressable onPress={disconnect} className="flex-1 bg-zinc-800 rounded-xl py-3 items-center">
                <Text className="text-red-400">Disconnect</Text>
              </Pressable>
            </View>
          </>
        ) : (
          <Pressable onPress={connect} disabled={connecting} className="bg-red-600 rounded-xl py-3 items-center mt-3">
            {connecting ? <ActivityIndicator color="white" /> : <Text className="text-white font-bold">Connect Last.fm</Text>}
          </Pressable>
        )}
      </View>

      <View className="bg-zinc-900 rounded-2xl p-4 mb-6 opacity-60">
        <Text className="text-white font-semibold mb-1">Apple Music</Text>
        <Text className="text-zinc-400 text-sm">Coming soon. For now, use a Last.fm scrobbler app with Apple Music.</Text>
      </View>

      <ScrobbleHelp />
    </ScrollView>
  );
}
