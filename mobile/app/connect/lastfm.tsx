import { useEffect } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';

/**
 * Landing route for soundwave://connect/lastfm. The screen that opened the
 * Last.fm login reads the token from the auth session result; on Android the
 * router can also receive the link, so this screen just steps back out of the way.
 */
export default function LastfmReturn() {
  const router = useRouter();
  useEffect(() => {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  }, []);
  return <View className="flex-1 bg-black" />;
}
