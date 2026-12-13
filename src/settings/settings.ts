/** Налаштування гравця: не частина стану гри, переживають перезапуск гри. */
export interface Settings {
  /** Індекс у TEXT_SCALES */
  textScale: number;
  /** «Без спалахів і різких ефектів» */
  calm: boolean;
}

export const TEXT_SCALES = [0.9, 1, 1.15, 1.3] as const;
export const DEFAULT_TEXT_SCALE = 1;

/** За замовчуванням «спокійний режим» вмикається, якщо система просить менше руху. */
export const defaultSettings = (prefersReducedMotion = false): Settings => ({
  textScale: DEFAULT_TEXT_SCALE,
  calm: prefersReducedMotion,
});

/** Сміття з localStorage чи хмари не має ламати гру: некоректні поля замінюються типовими. */
export function sanitizeSettings(raw: unknown, fallback: Settings): Settings {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return fallback;
  const r = raw as Record<string, unknown>;
  const scale = r.textScale;
  return {
    textScale:
      typeof scale === 'number' &&
      Number.isInteger(scale) &&
      scale >= 0 &&
      scale < TEXT_SCALES.length
        ? scale
        : fallback.textScale,
    calm: typeof r.calm === 'boolean' ? r.calm : fallback.calm,
  };
}

/** Мінімум, потрібний від кореневого елемента (у тестах — підміна). */
export interface RootLike {
  style: { setProperty(name: string, value: string): void };
  setAttribute(name: string, value: string): void;
  removeAttribute(name: string): void;
}

export function applySettings(s: Settings, root: RootLike): void {
  root.style.setProperty('--text-scale', String(TEXT_SCALES[s.textScale] ?? 1));
  if (s.calm) root.setAttribute('data-calm', '');
  else root.removeAttribute('data-calm');
}

export interface StampedSettings {
  settings: Settings;
  /** Unix-час останньої зміни, мс */
  updatedAt: number;
}

export type SettingsMerge =
  | { take: 'local'; upload: true }
  | { take: 'cloud'; upload: false }
  | { take: 'none'; upload: false };

/** Після входу: новіші налаштування перемагають; якщо в акаунті порожньо — вивантажуємо локальні. */
export function mergeSettings(
  local: StampedSettings | null,
  cloud: StampedSettings | null,
): SettingsMerge {
  if (!local && !cloud) return { take: 'none', upload: false };
  if (!cloud) return { take: 'local', upload: true };
  if (!local) return { take: 'cloud', upload: false };
  return local.updatedAt > cloud.updatedAt
    ? { take: 'local', upload: true }
    : { take: 'cloud', upload: false };
}

const KEY = 'settings';

/** Локальне сховище налаштувань (try/catch: localStorage може бути недоступним). */
export class LocalSettings {
  constructor(private readonly storage: () => Storage = () => localStorage) {}

  load(fallback: Settings): StampedSettings | null {
    try {
      const raw = this.storage().getItem(KEY);
      if (!raw) return null;
      const p = JSON.parse(raw) as { settings?: unknown; updatedAt?: unknown };
      if (typeof p.updatedAt !== 'number') return null;
      return { settings: sanitizeSettings(p.settings, fallback), updatedAt: p.updatedAt };
    } catch {
      return null;
    }
  }

  save(value: StampedSettings): void {
    try {
      this.storage().setItem(KEY, JSON.stringify(value));
    } catch {
      /* без збереження налаштування діють до перезавантаження */
    }
  }
}
