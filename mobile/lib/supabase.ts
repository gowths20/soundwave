import { createClient } from '@supabase/supabase-js';
import { loggedFetch } from './netlog';

const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL!;
const SUPABASE_ANON_KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY!;

// Used for sign-in only. All app data goes through our API (lib/api.ts).
export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  global: { fetch: loggedFetch },
});
