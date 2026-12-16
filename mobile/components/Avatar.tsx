import { Image, Text, View } from 'react-native';

export function Avatar({ name, url, size = 40 }: { name: string; url?: string | null; size?: number }) {
  const style = { width: size, height: size, borderRadius: size / 2 };
  if (url) return <Image source={{ uri: url }} style={style} />;
  return (
    <View style={style} className="bg-zinc-700 items-center justify-center">
      <Text className="text-white font-bold" style={{ fontSize: size * 0.4 }}>{(name || '?').charAt(0).toUpperCase()}</Text>
    </View>
  );
}
