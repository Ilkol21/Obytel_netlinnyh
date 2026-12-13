import { describe, expect, it } from 'vitest';
import {
  LocalSettings,
  TEXT_SCALES,
  applySettings,
  defaultSettings,
  mergeSettings,
  sanitizeSettings,
  type RootLike,
  type Settings,
} from '../src/settings/settings';
import { pullSettings, pushSettings } from '../src/sync/settingsSync';
import type { ProfileApi, ProfileRow } from '../src/settings/profileApi';
import { flashChance, pressureOpacity } from '../src/fx/flash';

const def = defaultSettings();
const stamp = (settings: Settings, updatedAt: number) => ({ settings, updatedAt });

describe('налаштування: типові значення й очищення', () => {
  it('спокійний режим за замовчуванням слідує prefers-reduced-motion', () => {
    expect(defaultSettings(false).calm).toBe(false);
    expect(defaultSettings(true).calm).toBe(true);
  });

  it('сміття → типові значення; хороші поля зберігаються', () => {
    for (const raw of [null, undefined, 5, 'x', [], {}])
      expect(sanitizeSettings(raw, def)).toEqual(def);
    expect(sanitizeSettings({ textScale: 2, calm: true }, def)).toEqual({
      textScale: 2,
      calm: true,
    });
    expect(sanitizeSettings({ textScale: 9, calm: 'так' }, def)).toEqual(def);
    expect(sanitizeSettings({ textScale: 1.5 }, def).textScale).toBe(def.textScale);
    expect(sanitizeSettings({ textScale: -1 }, def).textScale).toBe(def.textScale);
    expect(sanitizeSettings({ calm: true }, def)).toEqual({ ...def, calm: true });
  });
});

describe('applySettings', () => {
  const fakeRoot = () => {
    const vars: Record<string, string> = {};
    const attrs = new Set<string>();
    const root: RootLike = {
      style: { setProperty: (k, v) => void (vars[k] = v) },
      setAttribute: (k) => void attrs.add(k),
      removeAttribute: (k) => void attrs.delete(k),
    };
    return { root, vars, attrs };
  };

  it('виставляє масштаб тексту й прапорець спокою', () => {
    const { root, vars, attrs } = fakeRoot();
    applySettings({ textScale: 3, calm: true }, root);
    expect(vars['--text-scale']).toBe(String(TEXT_SCALES[3]));
    expect(attrs.has('data-calm')).toBe(true);
    applySettings({ textScale: 1, calm: false }, root);
    expect(vars['--text-scale']).toBe('1');
    expect(attrs.has('data-calm')).toBe(false);
  });
});

describe('ефекти у спокійному режимі', () => {
  it('спалахів і затемнення немає, без нього — є й ростуть із тиском', () => {
    expect(flashChance(5, true)).toBe(0);
    expect(pressureOpacity(9, true)).toBe(0);
    expect(flashChance(0)).toBeGreaterThan(0);
    expect(flashChance(3)).toBeGreaterThan(flashChance(0));
    expect(flashChance(100)).toBeLessThanOrEqual(0.8);
    expect(pressureOpacity(2)).toBeGreaterThan(0);
    expect(pressureOpacity(100)).toBeLessThanOrEqual(0.7);
  });
});

describe('LocalSettings', () => {
  const mem = (): Storage => {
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

  it('зберігає й читає', () => {
    const st = mem();
    const s = new LocalSettings(() => st);
    expect(s.load(def)).toBeNull();
    s.save(stamp({ textScale: 2, calm: true }, 77));
    expect(s.load(def)).toEqual(stamp({ textScale: 2, calm: true }, 77));
  });

  it('битий JSON, чужий формат і недоступне сховище → null без винятків', () => {
    const st = mem();
    st.setItem('settings', '{не json');
    expect(new LocalSettings(() => st).load(def)).toBeNull();
    st.setItem('settings', JSON.stringify({ settings: {} }));
    expect(new LocalSettings(() => st).load(def)).toBeNull();
    const broken = new LocalSettings(() => {
      throw new Error('заблоковано');
    });
    expect(broken.load(def)).toBeNull();
    expect(() => broken.save(stamp(def, 1))).not.toThrow();
  });
});

describe('mergeSettings', () => {
  const a = stamp({ textScale: 0, calm: false }, 100);
  const b = stamp({ textScale: 3, calm: true }, 200);
  it('порожньо / одне / новіше', () => {
    expect(mergeSettings(null, null).take).toBe('none');
    expect(mergeSettings(a, null)).toEqual({ take: 'local', upload: true });
    expect(mergeSettings(null, b)).toEqual({ take: 'cloud', upload: false });
    expect(mergeSettings(a, b).take).toBe('cloud');
    expect(mergeSettings(b, a)).toEqual({ take: 'local', upload: true });
    expect(mergeSettings(a, a).take).toBe('cloud');
  });
});

class FakeProfiles implements ProfileApi {
  row: ProfileRow | null = null;
  saved: unknown[] = [];
  fail = false;
  async fetch(): Promise<ProfileRow | null> {
    if (this.fail) throw new Error('мережа');
    return this.row;
  }
  async save(_u: string, settings: unknown): Promise<ProfileRow> {
    if (this.fail) throw new Error('мережа');
    this.saved.push(settings);
    this.row = { settings, updated_at: new Date(9_000_000).toISOString() };
    return this.row;
  }
}

describe('синхронізація налаштувань із профілем', () => {
  it('порожній профіль отримує локальні налаштування', async () => {
    const api = new FakeProfiles();
    const local = stamp({ textScale: 2, calm: true }, 100);
    const r = await pullSettings(api, 'u', local, def);
    expect(api.saved).toEqual([local.settings]);
    expect(r?.settings).toEqual(local.settings);
    expect(r?.updatedAt).toBe(9_000_000);
  });

  it('нові налаштування з акаунта застосовуються, нічого не вивантажується', async () => {
    const api = new FakeProfiles();
    api.row = { settings: { textScale: 3, calm: true }, updated_at: new Date(500).toISOString() };
    const r = await pullSettings(api, 'u', stamp(def, 100), def);
    expect(r?.settings).toEqual({ textScale: 3, calm: true });
    expect(api.saved).toHaveLength(0);
  });

  it('локальні новіші → вивантажуються', async () => {
    const api = new FakeProfiles();
    api.row = { settings: { textScale: 0, calm: false }, updated_at: new Date(100).toISOString() };
    const local = stamp({ textScale: 2, calm: true }, 5000);
    const r = await pullSettings(api, 'u', local, def);
    expect(r?.settings).toEqual(local.settings);
    expect(api.saved).toHaveLength(1);
  });

  it('сміття в профілі не ламає: чистяться поля', async () => {
    const api = new FakeProfiles();
    api.row = { settings: { textScale: 99, calm: 'так' }, updated_at: new Date(500).toISOString() };
    const r = await pullSettings(api, 'u', null, def);
    expect(r?.settings).toEqual(def);
  });

  it('збій мережі прокидається; push повертає серверний час', async () => {
    const api = new FakeProfiles();
    api.fail = true;
    await expect(pullSettings(api, 'u', null, def)).rejects.toThrow('мережа');
    api.fail = false;
    expect(await pushSettings(api, 'u', def)).toBe(9_000_000);
  });
});
