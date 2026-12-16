import { create } from 'zustand';
import { supabase } from '../lib/supabase';
import { api } from '../lib/api';
import { Me } from '../types';

interface AuthState {
  session: { access_token: string } | null;
  me: Me | null;
  meLoading: boolean;
  meError: string | null;
  /** User chose "Skip for now" on the connect screen this session. */
  skippedSource: boolean;
  setSession: (session: AuthState['session']) => void;
  refreshMe: () => Promise<Me | null>;
  skipSource: () => void;
  signOut: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set) => ({
  session: null,
  me: null,
  meLoading: false,
  meError: null,
  skippedSource: false,
  setSession: (session) => set({ session, ...(session ? {} : { me: null, skippedSource: false }) }),
  refreshMe: async () => {
    set({ meLoading: true, meError: null });
    try {
      const me = await api.get<Me>('/api/me');
      set({ me, meLoading: false });
      return me;
    } catch (e: any) {
      set({ meLoading: false, meError: e.message ?? 'Could not reach the server' });
      return null;
    }
  },
  skipSource: () => set({ skippedSource: true }),
  signOut: async () => {
    await supabase.auth.signOut();
    set({ session: null, me: null, skippedSource: false });
  },
}));
