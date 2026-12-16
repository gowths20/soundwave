import React from 'react';
import { View, Text, Image, Pressable } from 'react-native';
import { useRouter } from 'expo-router';
import { Presence } from '../types';
import { MoodChip } from './MoodChip';
import { Avatar } from './Avatar';
import { timeAgo } from '../lib/format';

export function FriendNowPlayingCard({ item }: { item: Presence }) {
  const router = useRouter();
  const np = item.nowPlaying;

  let status: string;
  if (np) status = `${np.title} · ${np.artist}`;
  else if (item.lastActiveAt) status = `Last listened ${timeAgo(item.lastActiveAt)}`;
  else status = 'Not sharing right now';

  return (
    <Pressable
      onPress={() => router.push(`/profile/${item.user.username}`)}
      className="bg-zinc-900 rounded-2xl p-4 flex-row items-center gap-3 mb-3"
    >
      <Avatar name={item.user.displayName} url={item.user.avatarUrl} />
      <View className="flex-1">
        <View className="flex-row items-center gap-2">
          <Text className="text-white font-semibold text-sm">{item.user.displayName}</Text>
          {np?.isNowPlaying ? <Text className="text-green-500 text-xs">● live</Text> : null}
          {np && !np.isNowPlaying ? <Text className="text-zinc-500 text-xs">{timeAgo(np.at)}</Text> : null}
        </View>
        <Text className={np ? 'text-zinc-300 text-xs' : 'text-zinc-500 text-xs'} numberOfLines={1}>{status}</Text>
        {item.mood ? <View className="mt-1"><MoodChip mood={item.mood} /></View> : null}
      </View>
      {np?.coverUrl ? <Image source={{ uri: np.coverUrl }} className="w-12 h-12 rounded-lg" /> : null}
    </Pressable>
  );
}
