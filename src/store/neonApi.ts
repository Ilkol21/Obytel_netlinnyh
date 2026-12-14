import type { NeonClient } from '../auth/client';
import type { GameState } from '../types';
import type { SavesApi, SaveRow } from './neonStore';

/** Справжній доступ до таблиці saves через Data API. Безпеку забезпечують grants і RLS (neon/migrations). */
export function neonSavesApi(client: NeonClient): SavesApi {
  return {
    async fetch(userId, storyId): Promise<SaveRow | null> {
      const { data, error } = await client
        .from('saves')
        .select('state, updated_at')
        .eq('user_id', userId)
        .eq('story_id', storyId)
        .maybeSingle();
      if (error) throw new Error(error.message);
      return (data as SaveRow | null) ?? null;
    },
    async upsert(userId, storyId, state: GameState): Promise<SaveRow> {
      const { data, error } = await client
        .from('saves')
        .upsert({ user_id: userId, story_id: storyId, state }, { onConflict: 'user_id,story_id' })
        .select('state, updated_at')
        .single();
      if (error) throw new Error(error.message);
      return data as SaveRow;
    },
    async remove(userId, storyId): Promise<void> {
      const { error } = await client
        .from('saves')
        .delete()
        .eq('user_id', userId)
        .eq('story_id', storyId);
      if (error) throw new Error(error.message);
    },
  };
}
