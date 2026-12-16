import { useCallback, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { api } from '../lib/api';
import { Presence } from '../types';

const REFRESH_MS = 30_000;

/**
 * Friends' listening. Refreshes every 30 s while the screen is open. The API
 * filters every item by privacy, so nothing private is ever sent here.
 */
export function useFeed() {
  const [feed, setFeed] = useState<Presence[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const loaded = useRef(false);

  const load = useCallback(async (showSpinner: boolean) => {
    if (showSpinner) setLoading(true);
    try {
      setFeed(await api.get<Presence[]>('/api/feed'));
      setError(null);
    } catch (e: any) {
      setError(e.message);
    } finally {
      loaded.current = true;
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load(!loaded.current);
      const id = setInterval(() => load(false), REFRESH_MS);
      return () => clearInterval(id);
    }, [load]),
  );

  return { feed, loading, error, refresh: () => load(true) };
}
