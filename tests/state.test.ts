import { describe, expect, it } from 'vitest';
import { STATE_VERSION, START_SCENE, createInitialState, migrateState } from '../src/engine/state';
import { LocalStore, STORAGE_KEY } from '../src/store/localStore';

const known = (id: string): boolean => id === START_SCENE || id === 'ch02.search';

describe('migrateState: безпечний старт', () => {
  it.each([undefined, null, 5, 'рядок', [], {}])('для сміття %j дає свіжий стан', (raw) => {
    expect(migrateState(raw, known)).toEqual(createInitialState());
  });

  it('стара/відсутня версія → свіжий стан', () => {
    expect(migrateState({ scene: START_SCENE, gate: 2 }, known)).toEqual(createInitialState());
    expect(migrateState({ stateVersion: 99, scene: START_SCENE }, known)).toEqual(
      createInitialState(),
    );
  });

  it('невідома сцена → свіжий стан', () => {
    const raw = { ...createInitialState(), scene: 'ch77.gone', gate: 2 };
    expect(migrateState(raw, known)).toEqual(createInitialState());
  });

  it('валідний стан зберігається', () => {
    const raw = {
      ...createInitialState(),
      gate: 2,
      scene: 'ch02.search',
      items: { candle: true },
      cases: ['c1'],
      pressure: 3,
    };
    const s = migrateState(JSON.parse(JSON.stringify(raw)), known);
    expect(s.scene).toBe('ch02.search');
    expect(s.items.candle).toBe(true);
    expect(s.cases).toEqual(['c1']);
    expect(s.pressure).toBe(3);
    expect(s.stateVersion).toBe(STATE_VERSION);
  });

  it('псує лише некоректні поля, не весь стан', () => {
    const s = migrateState(
      { ...createInitialState(), view: 'nope', cases: [1, 'c2'], pressure: -4, vision: [1] },
      known,
    );
    expect(s.view).toBe('story');
    expect(s.cases).toEqual(['c2']);
    expect(s.pressure).toBe(0);
    expect(s.vision).toEqual([-1, -1, -1, -1]);
  });
});

describe('LocalStore', () => {
  const memory = (): Storage => {
    const m = new Map<string, string>();
    return {
      getItem: (k) => m.get(k) ?? null,
      setItem: (k, v) => void m.set(k, v),
      removeItem: (k) => void m.delete(k),
      clear: () => m.clear(),
      key: () => null,
      length: 0,
    };
  };

  it('зберігає й читає', async () => {
    const st = memory();
    const store = new LocalStore(() => st);
    await store.save({ ...createInitialState(), gate: 2 });
    const raw = (await store.load()) as { gate: number };
    expect(raw.gate).toBe(2);
    await store.clear();
    expect(await store.load()).toBeNull();
  });

  it('не падає, коли localStorage кидає помилки', async () => {
    const broken = (): Storage => {
      throw new Error('заблоковано');
    };
    const store = new LocalStore(broken);
    await expect(store.save(createInitialState())).resolves.toBeUndefined();
    await expect(store.load()).resolves.toBeNull();
    await expect(store.clear()).resolves.toBeUndefined();
  });

  it('битий JSON → null', async () => {
    const st = memory();
    st.setItem(STORAGE_KEY, '{не json');
    expect(await new LocalStore(() => st).load()).toBeNull();
  });
});
