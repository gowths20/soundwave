import React from 'react';
import { View, Text } from 'react-native';
import { Picker } from '@react-native-picker/picker';
import { ContentVisibility } from '../types';

const OPTIONS: { label: string; value: ContentVisibility }[] = [
  { label: 'Everyone', value: 'everyone' },
  { label: 'Friends', value: 'friends' },
  { label: 'Close Friends', value: 'close_friends' },
  { label: 'Nobody', value: 'nobody' },
];

interface Props {
  label: string;
  value: ContentVisibility;
  onChange: (v: ContentVisibility) => void;
}

export function PrivacySelector({ label, value, onChange }: Props) {
  return (
    <View className="flex-row items-center justify-between py-3 border-b border-zinc-800">
      <Text className="text-white text-sm">{label}</Text>
      <Picker selectedValue={value} onValueChange={onChange} style={{ color: '#fff', width: 170 }} dropdownIconColor="#fff">
        {OPTIONS.map((o) => <Picker.Item key={o.value} label={o.label} value={o.value} />)}
      </Picker>
    </View>
  );
}

/** Plain-language meaning of each level, shown above the selectors. */
export function PrivacyLegend() {
  return (
    <View className="bg-zinc-900 rounded-2xl p-4 mb-4">
      <Text className="text-zinc-300 text-sm mb-1"><Text className="font-semibold text-white">Friends</Text> — people you follow who follow you back</Text>
      <Text className="text-zinc-300 text-sm mb-1"><Text className="font-semibold text-white">Close Friends</Text> — your private list (max 50). They aren't told.</Text>
      <Text className="text-zinc-300 text-sm"><Text className="font-semibold text-white">Everyone</Text> — anyone on Soundwave</Text>
    </View>
  );
}
