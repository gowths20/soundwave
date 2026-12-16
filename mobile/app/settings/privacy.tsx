import { useEffect, useState } from 'react';
import { View, Text, Pressable, ScrollView, ActivityIndicator, Alert } from 'react-native';
import { api } from '../../lib/api';
import { useAuthStore } from '../../store/authStore';
import { ContentVisibility, UserPrivacy } from '../../types';
import { PrivacySelector, PrivacyLegend } from '../../components/PrivacySelector';

export default function PrivacySettingsScreen() {
  const refreshMe = useAuthStore((s) => s.refreshMe);
  const [privacy, setPrivacy] = useState<UserPrivacy | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api.get<UserPrivacy>('/api/privacy').then(setPrivacy).catch((e) => Alert.alert('Could not load', e.message));
  }, []);

  const set = (key: keyof UserPrivacy) => (v: ContentVisibility) => setPrivacy((p) => (p ? { ...p, [key]: v } : p));

  const save = async () => {
    setSaving(true);
    try {
      await api.put('/api/privacy', privacy);
      await refreshMe();
      Alert.alert('Saved');
    } catch (e: any) {
      Alert.alert('Could not save', e.message);
    } finally {
      setSaving(false);
    }
  };

  if (!privacy) return <View className="flex-1 bg-black items-center justify-center"><ActivityIndicator color="#FF5500" /></View>;

  return (
    <ScrollView className="flex-1 bg-black px-6 pt-4">
      <Text className="text-white text-2xl font-black mb-4">Privacy</Text>
      <PrivacyLegend />
      <PrivacySelector label="Now playing" value={privacy.nowPlayingVisibility} onChange={set('nowPlayingVisibility')} />
      <PrivacySelector label="Loved songs" value={privacy.likedSongsVisibility} onChange={set('likedSongsVisibility')} />
      <PrivacySelector label="Listening history" value={privacy.historyVisibility} onChange={set('historyVisibility')} />
      <PrivacySelector label="Mood" value={privacy.moodVisibility} onChange={set('moodVisibility')} />
      <PrivacySelector label="Last active" value={privacy.activityVisibility} onChange={set('activityVisibility')} />
      <Pressable onPress={save} disabled={saving} className="bg-orange-500 rounded-xl py-4 items-center mt-8 mb-12">
        {saving ? <ActivityIndicator color="white" /> : <Text className="text-white font-bold text-base">Save</Text>}
      </Pressable>
    </ScrollView>
  );
}
