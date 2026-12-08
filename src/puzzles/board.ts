import type { GameState } from '../types';

/** Дошка закрита до фіналу. */
export const boardUnlocked = (state: GameState): boolean => state.finale;

/** Скільки ниток уже натягнуто (правильні висновки). */
export const threadsPulled = (state: GameState): number => Object.keys(state.deduced).length;
