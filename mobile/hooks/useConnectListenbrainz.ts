import { useState } from 'react';
import { Alert } from 'react-native';
import { api } from '../lib/api';
import { useAuthStore } from '../store/authStore';
import { Connection } from '../types';

/**
 * ListenBrainz: the user pastes their user token once. The API checks it with
 * ListenBrainz to learn which account is theirs, then forgets the token.
 */
export function useConnectListenbrainz() {
  const refreshMe = useAuthStore((s) => s.refreshMe);
  const [connecting, setConnecting] = useState(false);

  const connect = async (token: string): Promise<Connection | null> => {
    if (!token.trim()) {
      Alert.alert('Paste your token', 'Copy "User token" from your ListenBrainz settings.');
      return null;
    }
    setConnecting(true);
    try {
      const conn = await api.post<Connection>('/api/connect/listenbrainz', { token: token.trim() });
      await refreshMe();
      if (conn.lastError) {
        Alert.alert('Connected', `Linked ${conn.externalUsername}, but we couldn't read listens yet. We'll try again shortly.`);
      }
      return conn;
    } catch (e: any) {
      Alert.alert('Could not connect ListenBrainz', e.message);
      return null;
    } finally {
      setConnecting(false);
    }
  };

  return { connect, connecting };
}
