import { useState } from 'react';
import { Text, Pressable, ActivityIndicator, ScrollView, Alert } from 'react-native';
import { api } from '../../lib/api';
import { useAuthStore } from '../../store/authStore';
import { ContentVisibility, UserPrivacy } from '../../types';
import { PrivacySelector, PrivacyLegend } from '../../components/PrivacySelector';

export default function PrivacySetupScreen() {
  const refreshMe = useAuthStore((s) => s.refreshMe);
  const [privacy, setPrivacy] = useState<UserPrivacy>({
    nowPlayingVisibility: 'friends',
    likedSongsVisibility: 'friends',
    historyVisibility: 'close_friends',
    moodVisibility: 'close_friends',
    activityVisibility: 'close_friends',
  });
  const [loading, setLoading] = useState(false);

  const set = (key: keyof UserPrivacy) => (v: ContentVisibility) => setPrivacy((p) => ({ ...p, [key]: v }));

  const finish = async () => {
    setLoading(true);
    try {
      await api.put('/api/privacy', privacy);
      await refreshMe(); // root layout opens the feed
    } catch (e: any) {
      Alert.alert('Could not save', e.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView className="flex-1 bg-black px-6 pt-20">
      <Text className="text-zinc-400 text-sm mb-1">Step 3 of 3</Text>
      <Text className="text-white text-3xl font-black mb-2">Your privacy</Text>
      <Text className="text-zinc-400 mb-6">Set it once. You can change it any time in Settings.</Text>

      <PrivacyLegend />
      <PrivacySelector label="Now playing" value={privacy.nowPlayingVisibility} onChange={set('nowPlayingVisibility')} />
      <PrivacySelector label="Loved songs" value={privacy.likedSongsVisibility} onChange={set('likedSongsVisibility')} />
      <PrivacySelector label="Listening history" value={privacy.historyVisibility} onChange={set('historyVisibility')} />
      <PrivacySelector label="Mood" value={privacy.moodVisibility} onChange={set('moodVisibility')} />
      <PrivacySelector label="Last active" value={privacy.activityVisibility} onChange={set('activityVisibility')} />

      <Pressable onPress={finish} disabled={loading} className="bg-orange-500 rounded-xl py-4 items-center mt-8 mb-12">
        {loading ? <ActivityIndicator color="white" /> : <Text className="text-white font-bold text-base">Done</Text>}
      </Pressable>
    </ScrollView>
  );
}
