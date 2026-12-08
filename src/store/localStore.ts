import type { GameState } from '../types';
import type { Store } from './store';

export const STORAGE_KEY = 'obitel.save';

/** localStorage — тільки в try/catch: у приватному вікні він може кидати помилки. */
export class LocalStore implements Store {
  constructor(private readonly storage: () => Storage = () => localStorage) {}

  async load(): Promise<unknown> {
    try {
      const raw = this.storage().getItem(STORAGE_KEY);
      return raw ? (JSON.parse(raw) as unknown) : null;
    } catch {
      return null;
    }
  }

  async save(state: GameState): Promise<void> {
    try {
      this.storage().setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      /* без збереження гра все одно працює */
    }
  }

  async clear(): Promise<void> {
    try {
      this.storage().removeItem(STORAGE_KEY);
    } catch {
      /* ігноруємо */
    }
  }
}
