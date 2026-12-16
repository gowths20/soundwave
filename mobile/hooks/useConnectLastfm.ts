import { useState } from 'react';
import { Alert } from 'react-native';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { api } from '../lib/api';
import { useAuthStore } from '../store/authStore';
import { Connection } from '../types';

/**
 * Last.fm login: open Last.fm in a browser, the user approves, our API bounces
 * the one-time token back into the app, and the API exchanges it for the
 * user's Last.fm name. We never see their Last.fm password.
 */
export function useConnectLastfm() {
  const refreshMe = useAuthStore((s) => s.refreshMe);
  const [connecting, setConnecting] = useState(false);

  const connect = async (): Promise<Connection | null> => {
    setConnecting(true);
    try {
      const redirect = Linking.createURL('connect/lastfm'); // soundwave://… or exp://… in Expo Go
      const { url } = await api.get<{ url: string }>(`/api/connect/lastfm/url?redirect=${encodeURIComponent(redirect)}`);
      const result = await WebBrowser.openAuthSessionAsync(url, redirect);
      if (result.type !== 'success') return null; // user closed the browser

      const token = Linking.parse(result.url).queryParams?.token;
      if (typeof token !== 'string') throw new Error('Last.fm did not return a token. Please try again.');

      const conn = await api.post<Connection>('/api/connect/lastfm', { token });
      await refreshMe();
      if (conn.lastError) {
        Alert.alert(
          'Connected, but no listens yet',
          `We linked ${conn.externalUsername}, but couldn't read recent listening. If "Hide recent listening" is on in your Last.fm privacy settings, turn it off.`,
        );
      }
      return conn;
    } catch (e: any) {
      Alert.alert('Could not connect Last.fm', e.message);
      return null;
    } finally {
      setConnecting(false);
    }
  };

  return { connect, connecting };
}
