import { useState } from 'react';
import { View, Text, Pressable, Alert, ActivityIndicator } from 'react-native';
import { supabase } from '../../lib/supabase';
import { useRouter } from 'expo-router';

// Shown in development builds, or in any build when EXPO_PUBLIC_ENABLE_TEST_LOGIN=1.
// Leave that variable unset for App Store builds.
const SHOW_TEST_LOGIN = __DEV__ || process.env.EXPO_PUBLIC_ENABLE_TEST_LOGIN === '1';

export default function WelcomeScreen() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  // Development only: sign in without an email, to test quickly.
  const tryWithoutAccount = async () => {
    setBusy(true);
    const { error } = await supabase.auth.signInAnonymously();
    setBusy(false);
    if (error) {
      Alert.alert(
        'Anonymous sign-in is off',
        'Turn on "Allow anonymous sign-ins" in Supabase (Authentication → Sign In / Providers), then try again.',
      );
    }
    // On success the root layout continues to profile setup.
  };

  return (
    <View className="flex-1 bg-black items-center justify-center px-8">
      <Text className="text-orange-500 text-5xl font-black mb-2">🎵</Text>
      <Text className="text-white text-4xl font-black mb-2">Soundwave</Text>
      <Text className="text-zinc-400 text-center mb-16">
        See what your friends are listening to, in whatever app they use. You decide who sees what.
      </Text>

      <Pressable onPress={() => router.push('/(auth)/signup')} className="w-full bg-orange-500 rounded-2xl py-4 items-center mb-4">
        <Text className="text-white font-bold text-base">Get Started</Text>
      </Pressable>
      <Pressable onPress={() => router.push('/(auth)/login')} className="w-full bg-zinc-900 rounded-2xl py-4 items-center">
        <Text className="text-white font-semibold text-base">Log In</Text>
      </Pressable>
      {SHOW_TEST_LOGIN && (
        <Pressable onPress={tryWithoutAccount} disabled={busy} className="mt-6 py-3">
          {busy ? <ActivityIndicator color="#888" /> : <Text className="text-zinc-500 text-sm">Continue without an account (testing)</Text>}
        </Pressable>
      )}
    </View>
  );
}
