import { View, Text, Pressable, Linking } from 'react-native';

/** How listening reaches ListenBrainz. This is the step most people get stuck on. */
export function ScrobbleHelp() {
  const steps = [
    { title: '1. Make a free ListenBrainz account', body: 'ListenBrainz is a free, open service that keeps a record of what you play.', link: 'https://listenbrainz.org/' },
    { title: '2. Send your listening to it', body: 'Spotify: in ListenBrainz settings, open Music services and connect Spotify. Other apps (YouTube Music, JioSaavn, Apple Music): install a scrobbler app that supports ListenBrainz.', link: null },
    { title: '3. Copy your user token', body: 'In ListenBrainz settings, copy "User token" and paste it below. It only proves the account is yours; Soundwave does not keep it.', link: 'https://listenbrainz.org/settings/' },
  ];
  return (
    <View className="bg-zinc-900 rounded-2xl p-4 mb-6">
      <Text className="text-zinc-400 text-sm mb-3">
        Keep using your usual music app. Soundwave reads what you play from ListenBrainz.
      </Text>
      {steps.map((s) => (
        <View key={s.title} className="mb-3">
          <Text className="text-zinc-200 text-sm font-medium">{s.title}</Text>
          <Text className="text-zinc-500 text-sm">{s.body}</Text>
          {s.link ? (
            <Pressable onPress={() => Linking.openURL(s.link!)}>
              <Text className="text-orange-500 text-sm mt-1">Open {s.link.replace('https://', '')}</Text>
            </Pressable>
          ) : null}
        </View>
      ))}
    </View>
  );
}
