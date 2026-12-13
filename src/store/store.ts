import type { GameState } from '../types';

/** Запис збереження: сирий стан (перевіряється й мігрується окремо) і час останньої зміни. */
export interface SaveRecord {
  state: unknown;
  /** Unix-час у мілісекундах */
  updatedAt: number;
}

/** Сховище прогресу. LocalStore — гість; SupabaseStore — акаунт. */
export interface Store {
  /** null — збереження немає або воно недоступне/пошкоджене. */
  load(storyId: string): Promise<SaveRecord | null>;
  /**
   * Зберігає стан. Повертає запис із тим часом, який зафіксувало сховище
   * (для хмари — серверний), щоб інше сховище могло узгодити updatedAt.
   */
  save(storyId: string, state: GameState, updatedAt: number): Promise<SaveRecord>;
  clear(storyId: string): Promise<void>;
}
