import { createClient, type SupabaseClient } from '@supabase/supabase-js';

/** Ключі — лише через .env. Без них хмара вимкнена, а гра працює як гість. */
export function createSupabase(): SupabaseClient | null {
  const url: string | undefined = import.meta.env.VITE_SUPABASE_URL;
  const key: string | undefined = import.meta.env.VITE_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  return createClient(url, key, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
  });
}
