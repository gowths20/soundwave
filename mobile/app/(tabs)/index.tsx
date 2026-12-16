import { View, Text, FlatList, RefreshControl, Pressable } from 'react-native';
import { useRouter } from 'expo-router';
import { useFeed } from '../../hooks/useFeed';
import { FriendNowPlayingCard } from '../../components/FriendNowPlayingCard';

export default function FeedScreen() {
  const router = useRouter();
  const { feed, loading, error, refresh } = useFeed();

  return (
    <View className="flex-1 bg-black px-4 pt-16">
      <Text className="text-white text-2xl font-bold mb-6">Friends</Text>
      {error ? <Text className="text-red-400 text-sm mb-3">{error}</Text> : null}
      <FlatList
        data={feed}
        keyExtractor={(item) => item.user.id}
        renderItem={({ item }) => <FriendNowPlayingCard item={item} />}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={refresh} tintColor="#FF5500" />}
        ListEmptyComponent={
          loading ? undefined : (
            <View className="items-center mt-20">
              <Text className="text-zinc-500 text-center mb-4">Follow friends to see what they're listening to.</Text>
              <Pressable onPress={() => router.push('/(tabs)/find')} className="bg-orange-500 rounded-xl px-6 py-3">
                <Text className="text-white font-semibold">Find friends</Text>
              </Pressable>
            </View>
          )
        }
      />
    </View>
  );
}
