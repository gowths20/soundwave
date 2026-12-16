import { View, Text } from 'react-native';

/** Explains how listening reaches Last.fm. This is the step most people get stuck on. */
export function ScrobbleHelp() {
  const rows = [
    { app: 'Spotify', how: 'In Last.fm settings → Applications, connect Spotify. Takes a minute.' },
    { app: 'Apple Music, YouTube Music, JioSaavn and others', how: 'Install a Last.fm "scrobbler" app for your phone or player and sign in once.' },
  ];
  return (
    <View className="bg-zinc-900 rounded-2xl p-4 mb-6">
      <Text className="text-white font-semibold mb-1">How it works</Text>
      <Text className="text-zinc-400 text-sm mb-3">
        Last.fm records what you play (this is called "scrobbling"). Soundwave reads it from there. Keep using your
        usual music app.
      </Text>
      {rows.map((r) => (
        <View key={r.app} className="mb-2">
          <Text className="text-zinc-200 text-sm font-medium">{r.app}</Text>
          <Text className="text-zinc-500 text-sm">{r.how}</Text>
        </View>
      ))}
    </View>
  );
}
