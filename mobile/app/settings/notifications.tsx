import { View, Text, Switch } from 'react-native';
import { useState } from 'react';

// Not wired to the API yet: these toggles are local only.
export default function NotificationsScreen() {
  const [newFollower, setNewFollower] = useState(true);
  const [friendListening, setFriendListening] = useState(false);

  const Row = ({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) => (
    <View className="flex-row items-center justify-between py-4 border-b border-zinc-900">
      <Text className="text-white">{label}</Text>
      <Switch value={value} onValueChange={onChange} trackColor={{ true: '#FF5500' }} />
    </View>
  );

  return (
    <View className="flex-1 bg-black px-4 pt-4">
      <Text className="text-white text-2xl font-bold mb-2">Notifications</Text>
      <Text className="text-zinc-500 text-sm mb-6">Coming soon.</Text>
      <Row label="New follower" value={newFollower} onChange={setNewFollower} />
      <Row label="Close friend starts listening" value={friendListening} onChange={setFriendListening} />
    </View>
  );
}
