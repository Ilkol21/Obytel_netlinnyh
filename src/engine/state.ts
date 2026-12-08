import type { GameState, TabId } from '../types';

export const STATE_VERSION = 1;
export const START_SCENE = 'ch00.snow';

const TABS: TabId[] = ['story', 'book', 'cases', 'people', 'phone', 'board'];

export function createInitialState(): GameState {
  return {
    stateVersion: STATE_VERSION,
    gate: 0,
    view: 'story',
    scene: START_SCENE,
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

/** Міграції зі старих версій стану: ключ — версія, з якої мігруємо. */
const MIGRATIONS: Record<number, (raw: Record<string, unknown>) => Record<string, unknown>> = {};

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

const strArray = (v: unknown): string[] =>
  Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];

const flags = (v: unknown): Record<string, true> => {
  const out: Record<string, true> = {};
  if (isRecord(v)) for (const k of Object.keys(v)) if (v[k]) out[k] = true;
  return out;
};

/**
 * Будь-який невалідний або застарілий стан дає безпечний старт, а не порожній екран.
 * `isKnownScene` — чи існує сцена в контенті (захист від збережених id зниклих сцен).
 */
export function migrateState(
  raw: unknown,
  isKnownScene: (id: string) => boolean = () => true,
): GameState {
  const fresh = createInitialState();
  if (!isRecord(raw)) return fresh;

  let cur: Record<string, unknown> = raw;
  let version = typeof cur.stateVersion === 'number' ? cur.stateVersion : 0;
  while (version < STATE_VERSION) {
    const step = MIGRATIONS[version];
    if (!step) return fresh;
    cur = step(cur);
    version += 1;
  }
  if (version !== STATE_VERSION) return fresh;

  const scene = typeof cur.scene === 'string' && isKnownScene(cur.scene) ? cur.scene : null;
  if (!scene) return fresh;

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
