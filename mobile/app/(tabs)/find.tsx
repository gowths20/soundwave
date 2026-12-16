import { useEffect, useState } from 'react';
import { View, Text, TextInput, FlatList, Pressable, ActivityIndicator, Alert } from 'react-native';
import { useRouter } from 'expo-router';
import { api } from '../../lib/api';
import { SearchUser } from '../../types';
import { Avatar } from '../../components/Avatar';

export default function FindScreen() {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchUser[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) return setResults([]);
    setLoading(true);
    const t = setTimeout(async () => {
      try {
        setResults(await api.get<SearchUser[]>(`/api/social/search?q=${encodeURIComponent(q)}`));
      } catch {
        setResults([]);
      } finally {
        setLoading(false);
      }
    }, 300);
    return () => clearTimeout(t);
  }, [query]);

  const toggleFollow = async (u: SearchUser) => {
    setResults((rs) => rs.map((r) => (r.id === u.id ? { ...r, youFollow: !u.youFollow } : r)));
    try {
      if (u.youFollow) await api.delete(`/api/social/follow/${u.id}`);
      else await api.post(`/api/social/follow/${u.id}`);
    } catch (e: any) {
      setResults((rs) => rs.map((r) => (r.id === u.id ? { ...r, youFollow: u.youFollow } : r)));
      Alert.alert('Something went wrong', e.message);
    }
  };

  return (
    <View className="flex-1 bg-black px-4 pt-16">
      <Text className="text-white text-2xl font-bold mb-4">Find friends</Text>
      <TextInput
        value={query} onChangeText={setQuery} autoCapitalize="none" autoCorrect={false}
        placeholder="Search by name or username" placeholderTextColor="#666"
        className="bg-zinc-900 text-white rounded-xl px-4 py-3 mb-4"
      />
      {loading ? <ActivityIndicator color="#FF5500" style={{ marginTop: 20 }} /> : null}
      <FlatList
        data={results}
        keyExtractor={(u) => u.id}
        renderItem={({ item }) => (
          <Pressable onPress={() => router.push(`/profile/${item.username}`)} className="flex-row items-center gap-3 py-3 border-b border-zinc-900">
            <Avatar name={item.displayName} url={item.avatarUrl} />
            <View className="flex-1">
              <Text className="text-white font-semibold">{item.displayName}</Text>
              <Text className="text-zinc-500 text-xs">@{item.username}</Text>
            </View>
            <Pressable onPress={() => toggleFollow(item)} className={item.youFollow ? 'bg-zinc-800 rounded-lg px-4 py-2' : 'bg-orange-500 rounded-lg px-4 py-2'}>
              <Text className="text-white text-sm font-semibold">{item.youFollow ? 'Following' : 'Follow'}</Text>
            </Pressable>
          </Pressable>
        )}
        ListEmptyComponent={
          !loading && query.trim().length >= 2 ? <Text className="text-zinc-500 text-center mt-10">No one found</Text> : undefined
        }
      />
    </View>
  );
}
