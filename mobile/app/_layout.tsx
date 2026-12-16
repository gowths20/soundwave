import '../global.css';
import { useEffect } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { Stack, useRouter, useSegments } from 'expo-router';
import { supabase } from '../lib/supabase';
import { useAuthStore } from '../store/authStore';

/** Which screen the user should be on, given their session and onboarding state. */
function targetFor(state: ReturnType<typeof useAuthStore.getState>): string | null {
  if (!state.session) return null; // handled separately: anywhere in (auth) is fine
  if (!state.me) return null; // still loading
  const o = state.me.onboarding;
  if (o.needsProfile) return 'profile-setup';
  if (o.needsSource && !state.skippedSource) return 'connect-source';
  if (o.needsPrivacy) return 'privacy-setup';
  return '(tabs)';
}

export default function RootLayout() {
  const state = useAuthStore();
  const { session, me, meError, setSession, refreshMe } = state;
  const router = useRouter();
  const segments = useSegments();

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => setSession(session));
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => setSession(session));
    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (session) refreshMe();
  }, [session?.access_token]);

  useEffect(() => {
    const segs = segments as string[];
    const inAuth = segs[0] === '(auth)';

    if (!session) {
      if (!inAuth) router.replace('/(auth)/welcome');
      return;
    }
    const target = targetFor(state);
    if (!target) return;
    if (target === '(tabs)') {
      if (inAuth) router.replace('/(tabs)');
    } else if (!(inAuth && segs[1] === target)) {
      router.replace(`/(auth)/${target}` as any);
    }
  }, [session, me, state.skippedSource, segments]);

  // Keep the navigator mounted at all times; cover it while we load the user.
  const blocking = Boolean(session && !me);

  return (
    <View style={{ flex: 1, backgroundColor: '#000' }}>
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: '#000' },
          headerTintColor: '#fff',
          headerTitle: '',
          headerBackTitle: 'Back',
          contentStyle: { backgroundColor: '#000' },
        }}
      >
        <Stack.Screen name="(auth)" options={{ headerShown: false }} />
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="connect/lastfm" options={{ headerShown: false }} />
      </Stack>
      {blocking && (
        <View style={StyleSheet.absoluteFill} className="bg-black items-center justify-center px-8">
          {meError ? (
            <>
              <Text className="text-zinc-400 text-center mb-4">{meError}</Text>
              <Pressable onPress={refreshMe} className="bg-zinc-900 rounded-xl px-6 py-3">
                <Text className="text-white">Try again</Text>
              </Pressable>
            </>
          ) : (
            <ActivityIndicator color="#FF5500" />
          )}
        </View>
      )}
    </View>
  );
}
