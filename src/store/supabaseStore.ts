import type { GameState } from '../types';
import type { SaveRecord, Store } from './store';

export interface SaveRow {
  state: unknown;
  /** ISO-рядок, який віддає Postgres */
  updated_at: string;
}

/** Тонкий шар над таблицею saves; справжня реалізація — supabaseApi.ts, у тестах — фейк. */
export interface SavesApi {
  fetch(userId: string, storyId: string): Promise<SaveRow | null>;
  upsert(userId: string, storyId: string, state: GameState): Promise<SaveRow>;
  remove(userId: string, storyId: string): Promise<void>;
}

const toMs = (iso: string): number => {
  const ms = Date.parse(iso);
  return Number.isFinite(ms) ? ms : 0;
};

/** Збереження в акаунті. Час зміни фіксує сервер (тригер), клієнтський `updatedAt` ігнорується. */
export class SupabaseStore implements Store {
  constructor(
    private readonly userId: string,
    private readonly api: SavesApi,
  ) {}

  async load(storyId: string): Promise<SaveRecord | null> {
    const row = await this.api.fetch(this.userId, storyId);
    if (!row || typeof row.state !== 'object' || row.state === null) return null;
    return { state: row.state, updatedAt: toMs(row.updated_at) };
  }

  // Третій аргумент є в інтерфейсі Store, але для хмари час визначає сервер.
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  async save(storyId: string, state: GameState, _updatedAt?: number): Promise<SaveRecord> {
    const row = await this.api.upsert(this.userId, storyId, state);
    return { state, updatedAt: toMs(row.updated_at) };
  }

  async clear(storyId: string): Promise<void> {
    await this.api.remove(this.userId, storyId);
  }
}
