import { Text, Pressable, ScrollView, KeyboardAvoidingView, Platform } from 'react-native';
import { useAuthStore } from '../../store/authStore';
import { ScrobbleHelp } from '../../components/ScrobbleHelp';
import { ConnectListenbrainz } from '../../components/ConnectListenbrainz';

export default function ConnectSourceScreen() {
  const skipSource = useAuthStore((s) => s.skipSource);

  return (
    <KeyboardAvoidingView className="flex-1 bg-black" behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView className="flex-1 bg-black px-6 pt-20" keyboardShouldPersistTaps="handled">
        <Text className="text-zinc-400 text-sm mb-1">Step 2 of 3</Text>
        <Text className="text-white text-3xl font-black mb-2">Connect your music</Text>
        <Text className="text-zinc-400 mb-6">
          Soundwave doesn't play music. It shows your friends what you're listening to in your own apps.
        </Text>

        <ScrobbleHelp />
        <ConnectListenbrainz />

        <Pressable onPress={skipSource} className="py-4 items-center mt-4 mb-12">
          <Text className="text-zinc-400">Skip for now</Text>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
