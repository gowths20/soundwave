import { useState } from 'react';
import { View, TextInput, Pressable, Text, ActivityIndicator } from 'react-native';
import { useConnectListenbrainz } from '../hooks/useConnectListenbrainz';

export function ConnectListenbrainz({ label = 'Connect ListenBrainz' }: { label?: string }) {
  const { connect, connecting } = useConnectListenbrainz();
  const [token, setToken] = useState('');
  return (
    <View>
      <TextInput
        value={token}
        onChangeText={setToken}
        placeholder="Paste your ListenBrainz user token"
        placeholderTextColor="#666"
        autoCapitalize="none"
        autoCorrect={false}
        secureTextEntry
        className="bg-zinc-900 text-white rounded-xl px-4 py-4 mb-3"
      />
      <Pressable
        onPress={async () => {
          if (await connect(token)) setToken('');
        }}
        disabled={connecting}
        className="bg-orange-500 rounded-xl py-4 items-center"
      >
        {connecting ? <ActivityIndicator color="white" /> : <Text className="text-white font-bold text-base">{label}</Text>}
      </Pressable>
    </View>
  );
}
