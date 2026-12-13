import type { SupabaseClient } from '@supabase/supabase-js';

export interface ProfileRow {
  settings: unknown;
  updated_at: string;
}

/** Доступ до profiles.settings; у тестах — фейк. Безпеку забезпечує RLS. */
export interface ProfileApi {
  fetch(userId: string): Promise<ProfileRow | null>;
  save(userId: string, settings: unknown): Promise<ProfileRow>;
}

export function supabaseProfileApi(client: SupabaseClient): ProfileApi {
  return {
    async fetch(userId) {
      const { data, error } = await client
        .from('profiles')
        .select('settings, updated_at')
        .eq('id', userId)
        .maybeSingle();
      if (error) throw new Error(error.message);
      return (data as ProfileRow | null) ?? null;
    },
    async save(userId, settings) {
      const { data, error } = await client
        .from('profiles')
        .upsert({ id: userId, settings }, { onConflict: 'id' })
        .select('settings, updated_at')
        .single();
      if (error) throw new Error(error.message);
      return data as ProfileRow;
    },
  };
}
