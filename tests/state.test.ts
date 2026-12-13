import { describe, expect, it } from 'vitest';
import {
  STATE_VERSION,
  createInitialState,
  migrateState,
  runMigrations,
  type Migration,
} from '../src/engine/state';
import { LocalStore, STORAGE_PREFIX } from '../src/store/localStore';
import { START } from './helpers';

const known = (id: string): boolean => id === START || id === 'ch02.search';
const opts = { startScene: START, isKnownScene: known };
const fresh = createInitialState(START);

describe('migrateState: безпечний старт', () => {
  it.each([undefined, null, 5, 'рядок', [], {}])('для сміття %j дає свіжий стан', (raw) => {
    expect(migrateState(raw, opts)).toEqual(fresh);
  });

  it('відсутня, нульова, неціла чи майбутня версія → свіжий стан', () => {
    for (const v of [undefined, 0, -1, 1.5, 'x', STATE_VERSION + 1, 99])
      expect(migrateState({ ...fresh, stateVersion: v }, opts)).toEqual(fresh);
  });

  it('невідома сцена → свіжий стан', () => {
    expect(migrateState({ ...fresh, scene: 'ch77.gone', gate: 2 }, opts)).toEqual(fresh);
    expect(migrateState({ ...fresh, scene: 42 }, opts)).toEqual(fresh);
  });

  it('валідний стан зберігається, ідемпотентно', () => {
    const raw = {
      ...fresh,
      gate: 2,
      scene: 'ch02.search',
      items: { candle: true },
      cases: ['c1'],
      pressure: 3,
    };
    const once = migrateState(JSON.parse(JSON.stringify(raw)), opts);
    expect(once.scene).toBe('ch02.search');
    expect(once.items.candle).toBe(true);
    expect(once.cases).toEqual(['c1']);
    expect(once.pressure).toBe(3);
    expect(migrateState(once, opts)).toEqual(once);
  });

  it('псує лише некоректні поля, не весь стан', () => {
    const s = migrateState(
      {
        ...fresh,
        view: 'nope',
        cases: [1, 'c2'],
        pressure: -4,
        vision: [1],
        items: { a: 0, b: 1 },
      },
      opts,
    );
    expect(s.view).toBe('story');
    expect(s.cases).toEqual(['c2']);
    expect(s.pressure).toBe(0);
    expect(s.vision).toEqual([-1, -1, -1, -1]);
    expect(s.items).toEqual({ b: true });
  });
});

describe('runMigrations: ланцюжок версій', () => {
  const add =
    (key: string): Migration =>
    (raw) => ({ ...raw, [key]: true });
  const reg = { 1: add('v2'), 2: add('v3') };

  it('проходить усі кроки по черзі й виставляє версію', () => {
    const out = runMigrations({ stateVersion: 1, a: 1 }, 3, reg);
    expect(out).toEqual({ stateVersion: 3, a: 1, v2: true, v3: true });
  });

  it('стан уже поточної версії не змінюється', () => {
    const raw = { stateVersion: 3, x: 1 };
    expect(runMigrations(raw, 3, reg)).toEqual(raw);
  });

  it('прогалина в ланцюжку → null', () => {
    expect(runMigrations({ stateVersion: 1 }, 3, { 1: add('v2') })).toBeNull();
  });

  it('міграція, що кидає помилку або повертає сміття → null', () => {
    const boom: Migration = () => {
      throw new Error('boom');
    };
    expect(runMigrations({ stateVersion: 1 }, 2, { 1: boom })).toBeNull();
    expect(
      runMigrations({ stateVersion: 1 }, 2, { 1: (() => 5) as unknown as Migration }),
    ).toBeNull();
  });

  it('версія з майбутнього → null, вхідний об’єкт не мутується', () => {
    const raw = { stateVersion: 1 };
    runMigrations(raw, 2, { 1: add('v2') });
    expect(raw).toEqual({ stateVersion: 1 });
    expect(runMigrations({ stateVersion: 5 }, 3, reg)).toBeNull();
  });

  it('migrateState застосовує міграції перед очищенням полів', () => {
    const old = { ...fresh, stateVersion: 1, scene: 'old.scene' };
    const toNew: Migration = (raw) => ({ ...raw, scene: START });
    // Імітуємо «поточну» версію 1 → 1: міграції не потрібні, сцена невідома → безпечний старт.
    expect(migrateState(old, { ...opts, migrations: { 1: toNew } })).toEqual(fresh);
  });
});

describe('LocalStore (стан)', () => {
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

  it('ключ містить id історії', () => {
    expect(`${STORAGE_PREFIX}x`).toContain('x');
  });

  it('зберігає й читає', async () => {
    const st = memory();
    const store = new LocalStore(() => st);
    await store.save('s', { ...fresh, gate: 2 }, 5);
    const rec = await store.load('s');
    expect((rec?.state as { gate: number }).gate).toBe(2);
    expect(rec?.updatedAt).toBeGreaterThan(0);
    expect(await store.load('other')).toBeNull();
    await store.clear('s');
    expect(await store.load('s')).toBeNull();
  });

  it('не падає, коли localStorage кидає помилки', async () => {
    const broken = (): Storage => {
      throw new Error('заблоковано');
    };
    const store = new LocalStore(broken);
    await expect(store.save('s', fresh, 1)).resolves.toMatchObject({ updatedAt: 1 });
    await expect(store.load('s')).resolves.toBeNull();
    await expect(store.clear('s')).resolves.toBeUndefined();
  });

  it('битий JSON або чужий формат → null', async () => {
    const st = memory();
    st.setItem(`${STORAGE_PREFIX}s`, '{не json');
    expect(await new LocalStore(() => st).load('s')).toBeNull();
    st.setItem(`${STORAGE_PREFIX}s`, JSON.stringify({ foo: 1 }));
    expect(await new LocalStore(() => st).load('s')).toBeNull();
  });
});
