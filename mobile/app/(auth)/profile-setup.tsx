import { useState } from 'react';
import { View, Text, TextInput, Pressable, ActivityIndicator, Alert } from 'react-native';
import { api } from '../../lib/api';
import { useAuthStore } from '../../store/authStore';

export default function ProfileSetupScreen() {
  const refreshMe = useAuthStore((s) => s.refreshMe);
  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [bio, setBio] = useState('');
  const [loading, setLoading] = useState(false);

  const next = async () => {
    setLoading(true);
    try {
      await api.post('/api/me/profile', { displayName, username, bio });
      await refreshMe(); // root layout moves to the next step
    } catch (e: any) {
      Alert.alert('Could not save profile', e.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <View className="flex-1 bg-black px-6 pt-20">
      <Text className="text-zinc-400 text-sm mb-1">Step 1 of 3</Text>
      <Text className="text-white text-3xl font-black mb-8">Your profile</Text>

      <TextInput value={displayName} onChangeText={setDisplayName} placeholder="Display name" placeholderTextColor="#666"
        className="bg-zinc-900 text-white rounded-xl px-4 py-4 mb-3" />
      <TextInput value={username} onChangeText={(t) => setUsername(t.toLowerCase())} placeholder="Username (a–z, 0–9, _ .)" placeholderTextColor="#666"
        autoCapitalize="none" autoCorrect={false}
        className="bg-zinc-900 text-white rounded-xl px-4 py-4 mb-3" />
      <TextInput value={bio} onChangeText={setBio} placeholder="Bio (optional)" placeholderTextColor="#666" multiline maxLength={160}
        className="bg-zinc-900 text-white rounded-xl px-4 py-4 mb-8" />

      <Pressable onPress={next} disabled={loading} className="bg-orange-500 rounded-xl py-4 items-center">
        {loading ? <ActivityIndicator color="white" /> : <Text className="text-white font-bold text-base">Next</Text>}
      </Pressable>
    </View>
  );
}
