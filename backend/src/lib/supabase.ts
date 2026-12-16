import { createClient } from '@supabase/supabase-js';

// Service-role client: used only to verify JWTs and delete auth users.
// Never send this key to the mobile app.
export const supabase = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
  auth: { persistSession: false, autoRefreshToken: false },
});
