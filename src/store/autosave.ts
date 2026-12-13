import type { GameState } from '../types';
import type { Store } from './store';

export type SyncStatus = 'idle' | 'saving' | 'saved' | 'offline';

export interface AutosaveOptions {
  storyId: string;
  local: Store;
  /** Хмарне сховище з'являється після входу; null — гість. */
  cloud?: () => Store | null;
  delayMs?: number;
  now?: () => number;
  onStatus?: (s: SyncStatus) => void;
}

/**
 * Автозбереження після кожної дії: локально — завжди, у хмару — коли гравець увійшов.
 * Зміни групуються (debounce); flush() записує негайно (закриття вкладки, вихід).
 * Збій мережі не ламає гру: статус «offline», наступна дія повторює спробу.
 */
export class Autosaver {
  private pending: GameState | null = null;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private running: Promise<void> = Promise.resolve();

  constructor(private readonly o: AutosaveOptions) {}

  schedule(state: GameState): void {
    this.pending = state;
    clearTimeout(this.timer);
    this.timer = setTimeout(() => void this.flush(), this.o.delayMs ?? 400);
  }

  /** Записує останній відкладений стан і чекає завершення. */
  flush(): Promise<void> {
    clearTimeout(this.timer);
    const state = this.pending;
    if (!state) return this.running;
    this.pending = null;
    this.running = this.running.then(() => this.write(state));
    return this.running;
  }

  private async write(state: GameState): Promise<void> {
    const { storyId, local } = this.o;
    const at = (this.o.now ?? Date.now)();
    this.o.onStatus?.('saving');
    await local.save(storyId, state, at);
    const cloud = this.o.cloud?.() ?? null;
    if (!cloud) return this.o.onStatus?.('idle');
    try {
      const rec = await cloud.save(storyId, state, at);
      // Вирівнюємо локальний час із тим, що зафіксувала хмара.
      if (rec.updatedAt !== at) await local.save(storyId, state, rec.updatedAt);
      this.o.onStatus?.('saved');
    } catch {
      this.o.onStatus?.('offline');
    }
  }
}
