import { View, Text, Pressable, ScrollView, Alert } from 'react-native';
import { useRouter } from 'expo-router';
import { api } from '../../lib/api';
import { useAuthStore } from '../../store/authStore';

export default function SettingsScreen() {
  const router = useRouter();
  const signOut = useAuthStore((s) => s.signOut);

  const items = [
    { label: 'Privacy', route: '/settings/privacy' as const },
    { label: 'Close Friends', route: '/settings/close-friends' as const },
    { label: 'Connected music', route: '/settings/connections' as const },
    { label: 'Notifications', route: '/settings/notifications' as const },
  ];

  const deleteAccount = () =>
    Alert.alert(
      'Delete account?',
      'This permanently deletes your profile, friends, listening history and connections. It cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await api.delete('/api/me');
              await signOut();
            } catch (e: any) {
              Alert.alert('Could not delete account', e.message);
            }
          },
        },
      ],
    );

  return (
    <ScrollView className="flex-1 bg-black px-4 pt-4">
      <Text className="text-white text-2xl font-bold mb-6">Settings</Text>
      {items.map(({ label, route }) => (
        <Pressable
          key={route}
          onPress={() => router.push(route)}
          className="bg-zinc-900 rounded-xl px-4 py-4 mb-3 flex-row items-center justify-between"
        >
          <Text className="text-white">{label}</Text>
          <Text className="text-zinc-500">›</Text>
        </Pressable>
      ))}
      <Pressable onPress={deleteAccount} className="rounded-xl px-4 py-4 mt-8 mb-12 items-center">
        <Text className="text-red-500">Delete account</Text>
      </Pressable>
    </ScrollView>
  );
}
