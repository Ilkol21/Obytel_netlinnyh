import type { VisionPuzzle } from '../types';

export type VisionResult = 'ok' | 'incomplete' | 'wrong';

export const emptyVision = (slots: number): number[] => Array<number>(slots).fill(-1);

/** Наступна фігура в слоті: -1 (порожньо) → 0 → … → n-1 → -1. */
export function cycleSlot(vision: number[], slot: number, figures: number): number[] {
  const next = vision.slice();
  next[slot] = (((next[slot] ?? -1) + 2) % (figures + 1)) - 1;
  return next;
}

export function checkVision(puzzle: VisionPuzzle, vision: number[]): VisionResult {
  if (vision.length !== puzzle.slots.length || vision.some((v) => v < 0)) return 'incomplete';
  if (new Set(vision).size !== vision.length) return 'wrong';
  return puzzle.slots.every((s, i) => s.answer.includes(vision[i] as number)) ? 'ok' : 'wrong';
}
