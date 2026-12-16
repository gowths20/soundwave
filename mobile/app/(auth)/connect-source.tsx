import { View, Text, Pressable, ActivityIndicator, ScrollView } from 'react-native';
import { useConnectLastfm } from '../../hooks/useConnectLastfm';
import { useAuthStore } from '../../store/authStore';
import { ScrobbleHelp } from '../../components/ScrobbleHelp';

export default function ConnectSourceScreen() {
  const { connect, connecting } = useConnectLastfm();
  const skipSource = useAuthStore((s) => s.skipSource);

  return (
    <ScrollView className="flex-1 bg-black px-6 pt-20">
      <Text className="text-zinc-400 text-sm mb-1">Step 2 of 3</Text>
      <Text className="text-white text-3xl font-black mb-2">Connect your music</Text>
      <Text className="text-zinc-400 mb-6">
        Soundwave doesn't play music. It shows your friends what you're listening to in your own apps.
      </Text>

      <ScrobbleHelp />

      <Pressable onPress={connect} disabled={connecting} className="bg-red-600 rounded-xl py-4 items-center mb-3">
        {connecting ? <ActivityIndicator color="white" /> : <Text className="text-white font-bold text-base">Connect Last.fm</Text>}
      </Pressable>
      <Text className="text-zinc-500 text-xs text-center mb-6">
        No Last.fm account? You can create one free on the next screen.
      </Text>

      <Pressable onPress={skipSource} className="py-3 items-center mb-12">
        <Text className="text-zinc-400">Skip for now</Text>
      </Pressable>
    </ScrollView>
  );
}
