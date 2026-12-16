import { Image, Linking, Pressable, Text, View } from 'react-native';
import { PlayItem } from '../types';
import { timeAgo } from '../lib/format';

export function TrackRow({ item }: { item: PlayItem }) {
  const when = item.playedAt ?? item.lovedAt ?? null;
  return (
    <Pressable
      onPress={() => item.url && Linking.openURL(item.url)}
      className="flex-row items-center gap-3 py-2"
    >
      {item.coverUrl ? (
        <Image source={{ uri: item.coverUrl }} className="w-11 h-11 rounded-md" />
      ) : (
        <View className="w-11 h-11 rounded-md bg-zinc-800 items-center justify-center"><Text>🎵</Text></View>
      )}
      <View className="flex-1">
        <Text className="text-white text-sm" numberOfLines={1}>{item.title}</Text>
        <Text className="text-zinc-500 text-xs" numberOfLines={1}>{item.artist}</Text>
      </View>
      {when ? <Text className="text-zinc-600 text-xs">{timeAgo(when)}</Text> : null}
    </Pressable>
  );
}
