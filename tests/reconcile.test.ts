import { describe, expect, it } from 'vitest';
import { reconcile, type AskInfo } from '../src/sync/reconcile';
import { SupabaseStore, type SaveRow, type SavesApi } from '../src/store/supabaseStore';
import { LocalStore } from '../src/store/localStore';
import { createInitialState } from '../src/engine/state';
import { ASK_DIFF } from '../src/store/merge';
import type { GameState } from '../src/types';
import { START } from './helpers';

const migrate = { startScene: START };
const game = (n: number): GameState => ({
  ...createInitialState(START),
  gate: 2,
  cases: Array.from({ length: n }, (_, i) => `c${i}`),
});

function memoryStorage(): Storage {
  const m = new Map<string, string>();
  return {
    getItem: (k) => m.get(k) ?? null,
    setItem: (k, v) => void m.set(k, v),
    removeItem: (k) => void m.delete(k),
    clear: () => m.clear(),
    key: () => null,
    length: 0,
  };
}

/** Фейкова таблиця saves із серверним часом, що росте. */
class FakeApi implements SavesApi {
  rows = new Map<string, SaveRow>();
  clock = 1_000_000;
  fail = false;
  calls: string[] = [];
  private key = (u: string, s: string): string => `${u}/${s}`;
  async fetch(u: string, s: string): Promise<SaveRow | null> {
    this.calls.push('fetch');
    if (this.fail) throw new Error('мережа');
    return this.rows.get(this.key(u, s)) ?? null;
  }
  async upsert(u: string, s: string, state: GameState): Promise<SaveRow> {
    this.calls.push('upsert');
    if (this.fail) throw new Error('мережа');
    this.clock += 1000;
    const row = { state, updated_at: new Date(this.clock).toISOString() };
    this.rows.set(this.key(u, s), row);
    return row;
  }
  async remove(u: string, s: string): Promise<void> {
    this.rows.delete(this.key(u, s));
  }
}

const setup = () => {
  const api = new FakeApi();
  const storage = memoryStorage();
  return {
    api,
    local: new LocalStore(() => storage),
    cloud: new SupabaseStore('user-1', api),
  };
};
const never = async (): Promise<'local' | 'cloud'> => {
  throw new Error('питати не мали');
};

describe('SupabaseStore', () => {
  it('повертає серверний час і ізолює користувачів та історії', async () => {
    const api = new FakeApi();
    const a = new SupabaseStore('a', api);
    const b = new SupabaseStore('b', api);
    const rec = await a.save('s', game(1), 1);
    expect(rec.updatedAt).toBe(api.clock);
    expect((await a.load('s'))?.updatedAt).toBe(api.clock);
    expect(await b.load('s')).toBeNull();
    expect(await a.load('other')).toBeNull();
    await a.clear('s');
    expect(await a.load('s')).toBeNull();
  });

  it('пошкоджений рядок → null, збій мережі прокидається', async () => {
    const api = new FakeApi();
    api.rows.set('a/s', { state: 'не об’єкт', updated_at: '2026-01-01T00:00:00Z' });
    const store = new SupabaseStore('a', api);
    expect(await store.load('s')).toBeNull();
    api.fail = true;
    await expect(store.load('s')).rejects.toThrow('мережа');
    await expect(store.save('s', game(1), 1)).rejects.toThrow('мережа');
  });

  it('некоректний час → 0', async () => {
    const api = new FakeApi();
    api.rows.set('a/s', { state: { x: 1 }, updated_at: 'ніколи' });
    expect((await new SupabaseStore('a', api).load('s'))?.updatedAt).toBe(0);
  });
});

describe('reconcile після входу', () => {
  it('збережень немає ніде', async () => {
    const { local, cloud } = setup();
    const r = await reconcile({ storyId: 's', local, cloud, migrate, choose: never });
    expect(r).toEqual({ state: null, outcome: 'none' });
  });

  it('гостьовий прогрес переноситься в акаунт', async () => {
    const { api, local, cloud } = setup();
    await local.save('s', game(3), 500);
    const r = await reconcile({ storyId: 's', local, cloud, migrate, choose: never });
    expect(r.outcome).toBe('uploaded-local');
    expect(r.state?.cases).toHaveLength(3);
    expect((await cloud.load('s'))?.state).toEqual(game(3));
    // локальний час узгоджено з серверним
    expect((await local.load('s'))?.updatedAt).toBe(api.clock);
  });

  it('у акаунті вже є прогрес, локального нема → беремо хмарний', async () => {
    const { local, cloud } = setup();
    await cloud.save('s', game(2), 1);
    const r = await reconcile({ storyId: 's', local, cloud, migrate, choose: never });
    expect(r.outcome).toBe('took-cloud');
    expect(r.state?.cases).toHaveLength(2);
    expect((await local.load('s'))?.state).toEqual(game(2));
  });

  it('новіший перемагає без запитань за малої різниці', async () => {
    const { api, local, cloud } = setup();
    await cloud.save('s', game(2), 1); // серверний час 1_001_000
    await local.save('s', game(3), api.clock + 5000);
    const r = await reconcile({ storyId: 's', local, cloud, migrate, choose: never });
    expect(r.outcome).toBe('uploaded-local');
    expect(r.state?.cases).toHaveLength(3);
  });

  it('велика різниця → питаємо; вибір «акаунт» перезаписує локальне', async () => {
    const { api, local, cloud } = setup();
    await cloud.save('s', game(2 + ASK_DIFF), 1);
    await local.save('s', game(1), api.clock + 10_000); // локальне новіше, але бідніше
    let asked: AskInfo | null = null;
    const r = await reconcile({
      storyId: 's',
      local,
      cloud,
      migrate,
      choose: async (i) => {
        asked = i;
        return 'cloud';
      },
    });
    expect(asked).not.toBeNull();
    expect((asked as unknown as AskInfo).newer).toBe('local');
    expect(r.outcome).toBe('chose-cloud');
    expect(r.state?.cases).toHaveLength(2 + ASK_DIFF);
    expect((await local.load('s'))?.state).toEqual(game(2 + ASK_DIFF));
  });

  it('вибір «цей пристрій» вивантажує локальне й робить його найновішим', async () => {
    const { api, local, cloud } = setup();
    await cloud.save('s', game(1), 1);
    await local.save('s', game(1 + ASK_DIFF + 2), 5);
    // хмара новіша за локальне (5), але бідніша — ні, тут навпаки: локальне багатше й старіше
    const r = await reconcile({
      storyId: 's',
      local,
      cloud,
      migrate,
      choose: async () => 'local',
      now: () => api.clock + 1,
    });
    expect(r.outcome).toBe('chose-local');
    expect((await cloud.load('s'))?.state).toEqual(game(1 + ASK_DIFF + 2));
  });

  it('збій хмари не псує локальне збереження', async () => {
    const { api, local, cloud } = setup();
    await local.save('s', game(3), 5);
    api.fail = true;
    await expect(reconcile({ storyId: 's', local, cloud, migrate, choose: never })).rejects.toThrow(
      'мережа',
    );
    expect((await local.load('s'))?.state).toEqual(game(3));
  });

  it('пошкоджене хмарне збереження ігнорується', async () => {
    const { api, local, cloud } = setup();
    api.rows.set('user-1/s', { state: { stateVersion: 99 }, updated_at: '2026-01-01T00:00:00Z' });
    await local.save('s', game(2), 5);
    const r = await reconcile({ storyId: 's', local, cloud, migrate, choose: never });
    expect(r.outcome).toBe('uploaded-local');
  });
});
