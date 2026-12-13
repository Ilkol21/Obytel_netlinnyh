import type { GameState, TabId } from '../types';

export const STATE_VERSION = 1;

const TABS: TabId[] = ['story', 'book', 'cases', 'people', 'phone', 'board'];

export function createInitialState(startScene: string): GameState {
  return {
    stateVersion: STATE_VERSION,
    gate: 0,
    view: 'story',
    scene: startScene,
    items: {},
    cases: [],
    deduced: {},
    mysteries: [],
    notesSeen: {},
    clues: {},
    people: [],
    calls: [],
    visited: {},
    vision: [-1, -1, -1, -1],
    pressure: 0,
    awayNoticed: false,
    finale: false,
  };
}

export type RawState = Record<string, unknown>;
/** Міграція піднімає стан рівно на одну версію: ключ реєстру — версія, З якої мігруємо. */
export type Migration = (raw: RawState) => RawState;

/** Реєстр міграцій. Порожній, доки схема стану не змінювалася після v1. */
export const MIGRATIONS: Record<number, Migration> = {};

export const isRecord = (v: unknown): v is RawState =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

/**
 * Піднімає сирий стан до версії `target` ланцюжком міграцій.
 * null — стан не можна мігрувати (немає версії, прогалина в ланцюжку, версія з майбутнього,
 * міграція кинула помилку або повернула сміття).
 */
export function runMigrations(
  raw: unknown,
  target: number = STATE_VERSION,
  migrations: Record<number, Migration> = MIGRATIONS,
): RawState | null {
  if (!isRecord(raw)) return null;
  let version = raw.stateVersion;
  if (typeof version !== 'number' || !Number.isInteger(version) || version < 1) return null;
  if (version > target) return null;
  let cur: RawState = raw;
  while (version < target) {
    const step = migrations[version];
    if (!step) return null;
    try {
      const next = step(cur);
      if (!isRecord(next)) return null;
      cur = { ...next, stateVersion: version + 1 };
    } catch {
      return null;
    }
    version += 1;
  }
  return cur;
}

const strArray = (v: unknown): string[] =>
  Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];

const flags = (v: unknown): Record<string, true> => {
  const out: Record<string, true> = {};
  if (isRecord(v)) for (const k of Object.keys(v)) if (v[k]) out[k] = true;
  return out;
};

export interface MigrateOptions {
  startScene: string;
  /** Чи існує сцена в контенті (захист від збережених id зниклих сцен). */
  isKnownScene?: (id: string) => boolean;
  migrations?: Record<number, Migration>;
}

/** Будь-який невалідний або застарілий стан дає безпечний старт, а не порожній екран. */
export function migrateState(raw: unknown, opts: MigrateOptions): GameState {
  return tryMigrateState(raw, opts) ?? createInitialState(opts.startScene);
}

/** Як migrateState, але для непридатного стану повертає null (потрібно для злиття збережень). */
export function tryMigrateState(raw: unknown, opts: MigrateOptions): GameState | null {
  const fresh = createInitialState(opts.startScene);
  const cur = runMigrations(raw, STATE_VERSION, opts.migrations);
  if (!cur) return null;

  const known = opts.isKnownScene ?? (() => true);
  const scene = typeof cur.scene === 'string' && known(cur.scene) ? cur.scene : null;
  if (!scene) return null;

  const gate = cur.gate === 1 || cur.gate === 2 ? cur.gate : 0;
  const view = TABS.includes(cur.view as TabId) ? (cur.view as TabId) : 'story';
  const vision =
    Array.isArray(cur.vision) && cur.vision.length === 4 && cur.vision.every(Number.isInteger)
      ? (cur.vision as number[])
      : fresh.vision;

  return {
    stateVersion: STATE_VERSION,
    gate,
    view,
    scene,
    items: flags(cur.items),
    cases: strArray(cur.cases),
    deduced: flags(cur.deduced),
    mysteries: strArray(cur.mysteries),
    notesSeen: flags(cur.notesSeen),
    clues: flags(cur.clues),
    people: strArray(cur.people),
    calls: strArray(cur.calls),
    visited: flags(cur.visited),
    vision,
    pressure: typeof cur.pressure === 'number' && cur.pressure >= 0 ? Math.floor(cur.pressure) : 0,
    awayNoticed: cur.awayNoticed === true,
    finale: cur.finale === true,
  };
}
