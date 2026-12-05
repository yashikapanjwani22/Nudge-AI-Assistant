import 'server-only';
import { createClient } from '@supabase/supabase-js';
import { publicEnv, serverEnv } from '@/lib/env';

/** @type {import('@supabase/supabase-js').SupabaseClient | undefined} */
let admin;

/**
 * Service-role client. **Bypasses RLS.** Use it only in trusted server code
 * (cron, OAuth callbacks, account deletion), and always filter by user_id yourself.
 */
export function createAdminClient() {
  admin ??= createClient(publicEnv.NEXT_PUBLIC_SUPABASE_URL, serverEnv().SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return admin;
}
