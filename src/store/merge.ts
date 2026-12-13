import type { GameState } from '../types';
import type { SaveRecord } from './store';
import { tryMigrateState, type MigrateOptions } from '../engine/state';

/** Різниця в прогресі, починаючи з якої програшне збереження «коштує» запитання гравцю. */
export const ASK_DIFF = 3;

/** Грубий показник прогресу: записки, докази, висновки, справи. */
export function progressScore(s: GameState): number {
  return (
    Object.keys(s.notesSeen).length +
    Object.keys(s.clues).length +
    Object.keys(s.deduced).length +
    s.cases.length
  );
}

export interface ParsedSave {
  state: GameState;
  updatedAt: number;
}

/** Розбирає запис зі сховища; пошкоджений або з невідомою сценою → null (вважаємо, що його немає). */
export function parseSave(rec: SaveRecord | null, opts: MigrateOptions): ParsedSave | null {
  if (!rec || !Number.isFinite(rec.updatedAt)) return null;
  const state = tryMigrateState(rec.state, opts);
  return state ? { state, updatedAt: rec.updatedAt } : null;
}

export type Resolution =
  /** Збережень немає ніде. */
  | { action: 'none' }
  /** Беремо локальне; його треба вивантажити в акаунт. */
  | { action: 'use-local'; local: ParsedSave }
  /** Беремо хмарне (локальне перезаписується). */
  | { action: 'use-cloud'; cloud: ParsedSave }
  /** Є розбіжність: програшне збереження має помітно більше прогресу. Питаємо гравця. */
  | { action: 'ask'; newer: 'local' | 'cloud'; local: ParsedSave; cloud: ParsedSave };

/**
 * Злиття локального прогресу з акаунтом після входу.
 * Правило: новіший (updated_at) перемагає; якщо старіший має більше прогресу
 * на `askDiff` і більше — питаємо гравця, нічого не видаляючи.
 */
export function resolveSaves(
  local: ParsedSave | null,
  cloud: ParsedSave | null,
  askDiff: number = ASK_DIFF,
): Resolution {
  if (!local && !cloud) return { action: 'none' };
  if (!cloud) return { action: 'use-local', local: local as ParsedSave };
  if (!local) return { action: 'use-cloud', cloud };

  const same = JSON.stringify(local.state) === JSON.stringify(cloud.state);
  if (same) return { action: 'use-cloud', cloud };

  const newer = local.updatedAt > cloud.updatedAt ? 'local' : 'cloud';
  const winner = newer === 'local' ? local : cloud;
  const loser = newer === 'local' ? cloud : local;
  if (progressScore(loser.state) - progressScore(winner.state) >= askDiff)
    return { action: 'ask', newer, local, cloud };
  return newer === 'local' ? { action: 'use-local', local } : { action: 'use-cloud', cloud };
}
