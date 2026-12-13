import type { GameState } from '../types';
import type { SaveRecord, Store } from './store';

export const STORAGE_PREFIX = 'save:';

/** Версія конверта (не плутати зі stateVersion стану гри). */
const ENVELOPE_VERSION = 1;

interface Envelope {
  v: number;
  updatedAt: number;
  state: unknown;
}

const isEnvelope = (x: unknown): x is Envelope =>
  typeof x === 'object' &&
  x !== null &&
  (x as Envelope).v === ENVELOPE_VERSION &&
  typeof (x as Envelope).updatedAt === 'number' &&
  'state' in x;

/** Гість: localStorage — тільки в try/catch, бо у приватному вікні він може кидати помилки. */
export class LocalStore implements Store {
  constructor(private readonly storage: () => Storage = () => localStorage) {}

  async load(storyId: string): Promise<SaveRecord | null> {
    try {
      const raw = this.storage().getItem(STORAGE_PREFIX + storyId);
      if (!raw) return null;
      const parsed: unknown = JSON.parse(raw);
      return isEnvelope(parsed) ? { state: parsed.state, updatedAt: parsed.updatedAt } : null;
    } catch {
      return null;
    }
  }

  async save(storyId: string, state: GameState, updatedAt: number): Promise<SaveRecord> {
    const record: SaveRecord = { state, updatedAt };
    try {
      const env: Envelope = { v: ENVELOPE_VERSION, updatedAt, state };
      this.storage().setItem(STORAGE_PREFIX + storyId, JSON.stringify(env));
    } catch {
      /* без збереження гра все одно працює */
    }
    return record;
  }

  async clear(storyId: string): Promise<void> {
    try {
      this.storage().removeItem(STORAGE_PREFIX + storyId);
    } catch {
      /* ігноруємо */
    }
  }
}
