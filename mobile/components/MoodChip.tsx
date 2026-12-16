import React from 'react';
import { View, Text } from 'react-native';
import { MoodType } from '../types';

const MOOD_CONFIG: Record<MoodType, { emoji: string; bg: string }> = {
  hype:       { emoji: '🔥', bg: 'bg-orange-500' },
  chill:      { emoji: '😌', bg: 'bg-blue-500' },
  focus:      { emoji: '🎯', bg: 'bg-green-600' },
  romantic:   { emoji: '💜', bg: 'bg-purple-500' },
  melancholy: { emoji: '🌧️', bg: 'bg-zinc-600' },
  party:      { emoji: '🎉', bg: 'bg-pink-500' },
};

/** Mood comes from crowd tags, so it's worded as a leaning, not a fact. */
export function MoodChip({ mood, long = false }: { mood: string; long?: boolean }) {
  const config = MOOD_CONFIG[mood as MoodType] ?? { emoji: '🎵', bg: 'bg-zinc-600' };
  return (
    <View className={`${config.bg} rounded-full px-2 py-1 flex-row items-center gap-1 self-start`}>
      <Text style={{ fontSize: 10 }}>{config.emoji}</Text>
      <Text className="text-white text-xs font-medium">{long ? `Leaning ${mood}` : mood}</Text>
    </View>
  );
}
