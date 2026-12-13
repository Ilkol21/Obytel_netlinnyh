import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Autosaver, type SyncStatus } from '../src/store/autosave';
import type { SaveRecord, Store } from '../src/store/store';
import { createInitialState } from '../src/engine/state';
import type { GameState } from '../src/types';
import { START } from './helpers';

class MemStore implements Store {
  saves: { story: string; state: GameState; at: number }[] = [];
  fail = false;
  serverTime: number | null = null;
  async load(): Promise<SaveRecord | null> {
    return null;
  }
  async save(story: string, state: GameState, at: number): Promise<SaveRecord> {
    if (this.fail) throw new Error('мережа');
    this.saves.push({ story, state, at });
    return { state, updatedAt: this.serverTime ?? at };
  }
  async clear(): Promise<void> {}
}

const st = (n: number): GameState => ({ ...createInitialState(START), pressure: n });

describe('Autosaver', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('групує швидкі зміни й пише лише останній стан', async () => {
    const local = new MemStore();
    const saver = new Autosaver({ storyId: 's', local, delayMs: 100, now: () => 7 });
    saver.schedule(st(1));
    saver.schedule(st(2));
    saver.schedule(st(3));
    await vi.advanceTimersByTimeAsync(99);
    expect(local.saves).toHaveLength(0);
    await vi.advanceTimersByTimeAsync(5);
    expect(local.saves).toHaveLength(1);
    expect(local.saves[0]?.state.pressure).toBe(3);
    expect(local.saves[0]?.at).toBe(7);
  });

  it('flush пише негайно й нічого не робить, коли нема що писати', async () => {
    const local = new MemStore();
    const saver = new Autosaver({ storyId: 's', local });
    await saver.flush();
    expect(local.saves).toHaveLength(0);
    saver.schedule(st(1));
    await saver.flush();
    expect(local.saves).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(1000);
    expect(local.saves).toHaveLength(1);
  });

  it('після входу пише й у хмару; без входу — лише локально', async () => {
    const local = new MemStore();
    const cloud = new MemStore();
    let signedIn = false;
    const saver = new Autosaver({ storyId: 's', local, cloud: () => (signedIn ? cloud : null) });
    saver.schedule(st(1));
    await saver.flush();
    expect(cloud.saves).toHaveLength(0);
    signedIn = true;
    saver.schedule(st(2));
    await saver.flush();
    expect(cloud.saves).toHaveLength(1);
    expect(local.saves).toHaveLength(2);
  });

  it('вирівнює локальний час із серверним', async () => {
    const local = new MemStore();
    const cloud = new MemStore();
    cloud.serverTime = 5000;
    const saver = new Autosaver({ storyId: 's', local, cloud: () => cloud, now: () => 1000 });
    saver.schedule(st(1));
    await saver.flush();
    expect(local.saves.map((s) => s.at)).toEqual([1000, 5000]);
  });

  it('збій хмари не губить локальне збереження й дає статус offline, потім відновлюється', async () => {
    const local = new MemStore();
    const cloud = new MemStore();
    cloud.fail = true;
    const statuses: SyncStatus[] = [];
    const saver = new Autosaver({
      storyId: 's',
      local,
      cloud: () => cloud,
      onStatus: (s) => statuses.push(s),
    });
    saver.schedule(st(1));
    await saver.flush();
    expect(local.saves).toHaveLength(1);
    expect(statuses.at(-1)).toBe('offline');
    cloud.fail = false;
    saver.schedule(st(2));
    await saver.flush();
    expect(statuses.at(-1)).toBe('saved');
    expect(cloud.saves).toHaveLength(1);
  });

  it('записи йдуть по черзі, не перемішуючись', async () => {
    const local = new MemStore();
    const saver = new Autosaver({ storyId: 's', local, delayMs: 10 });
    saver.schedule(st(1));
    const first = saver.flush();
    saver.schedule(st(2));
    const second = saver.flush();
    await Promise.all([first, second]);
    expect(local.saves.map((s) => s.state.pressure)).toEqual([1, 2]);
  });
});
