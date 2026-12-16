import { useEffect, useState } from 'react';
import { View, Text, FlatList, ActivityIndicator, Pressable, Alert } from 'react-native';
import { api } from '../../lib/api';
import { MutualUser } from '../../types';
import { Avatar } from '../../components/Avatar';

const MAX = 50;

export default function CloseFriendsScreen() {
  const [people, setPeople] = useState<MutualUser[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get<MutualUser[]>('/api/social/mutuals')
      .then(setPeople)
      .catch((e) => Alert.alert('Could not load', e.message))
      .finally(() => setLoading(false));
  }, []);

  const count = people.filter((p) => p.isCloseFriend).length;

  const toggle = async (u: MutualUser) => {
    if (!u.isCloseFriend && count >= MAX) return Alert.alert('List is full', `You can have up to ${MAX} close friends.`);
    setPeople((ps) => ps.map((p) => (p.id === u.id ? { ...p, isCloseFriend: !u.isCloseFriend } : p)));
    try {
      if (u.isCloseFriend) await api.delete(`/api/close-friends/${u.id}`);
      else await api.post(`/api/close-friends/${u.id}`);
    } catch (e: any) {
      setPeople((ps) => ps.map((p) => (p.id === u.id ? { ...p, isCloseFriend: u.isCloseFriend } : p)));
      Alert.alert('Something went wrong', e.message);
    }
  };

  if (loading) return <View className="flex-1 bg-black items-center justify-center"><ActivityIndicator color="#FF5500" /></View>;

  return (
    <View className="flex-1 bg-black px-4 pt-4">
      <Text className="text-white text-2xl font-bold mb-2">Close Friends</Text>
      <Text className="text-zinc-500 text-sm mb-6">
        {count}/{MAX} · They see whatever you set to "Close Friends". Nobody is told they were added.
      </Text>
      <FlatList
        data={people}
        keyExtractor={(f) => f.id}
        renderItem={({ item }) => (
          <View className="flex-row items-center gap-3 py-3 border-b border-zinc-900">
            <Avatar name={item.displayName} url={item.avatarUrl} />
            <View className="flex-1">
              <Text className="text-white font-semibold">{item.displayName}</Text>
              <Text className="text-zinc-500 text-xs">@{item.username}</Text>
            </View>
            <Pressable onPress={() => toggle(item)} className={item.isCloseFriend ? 'bg-green-700 rounded-lg px-4 py-2' : 'bg-zinc-800 rounded-lg px-4 py-2'}>
              <Text className="text-white text-sm">{item.isCloseFriend ? '✓ Added' : 'Add'}</Text>
            </Pressable>
          </View>
        )}
        ListEmptyComponent={
          <Text className="text-zinc-500 text-center mt-20 px-6">
            Only friends who follow you back can be close friends. Follow people from the Find tab first.
          </Text>
        }
      />
    </View>
  );
}
