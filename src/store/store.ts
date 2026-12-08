import type { GameState } from '../types';

/** Сховище прогресу. Зараз LocalStore; пізніше SupabaseStore з тим самим інтерфейсом. */
export interface Store {
  /** Сирі дані; перевіряє й мігрує їх migrateState. null — збереження немає. */
  load(): Promise<unknown>;
  save(state: GameState): Promise<void>;
  clear(): Promise<void>;
}
