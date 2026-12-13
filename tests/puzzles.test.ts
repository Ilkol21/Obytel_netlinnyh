import { describe, expect, it } from 'vitest';
import { cycleSlot, emptyVision } from '../src/puzzles/vision';
import { isGateWord as isWord, normalizeGateWord } from '../src/puzzles/gate';
import { boardUnlocked, threadsPulled } from '../src/puzzles/board';
import { conclusionReady, threadProgress } from '../src/puzzles/deduction';
import { createInitialState } from '../src/engine/state';
import { START, loadContent } from './helpers';

const ACCEPTED = loadContent().story.gate.accepted;
const isGateWord = (w: string): boolean => isWord(w, ACCEPTED);

describe('вхід-акровірш', () => {
  it.each([
    'свічка',
    'Свічка',
    'свiчка',
    'свичка',
    'свїчка',
    'свеча',
    'свечка',
    ' свічка ',
    "свіч'ка",
  ])('приймає «%s»', (w) => expect(isGateWord(w)).toBe(true));
  it.each(['', 'свіча', 'книга', 'світ'])('відхиляє «%s»', (w) =>
    expect(isGateWord(w)).toBe(false),
  );
  it('нормалізація приводить i/и/ї до і', () => {
    expect(normalizeGateWord('Свiчка')).toBe('свічка');
  });
});

describe('цикл слота видіння', () => {
  it('проходить усі фігури й повертається до порожнього', () => {
    let v = emptyVision(4);
    const seen: number[] = [];
    for (let i = 0; i < 5; i++) {
      v = cycleSlot(v, 0, 4);
      seen.push(v[0] as number);
    }
    expect(seen).toEqual([0, 1, 2, 3, -1]);
  });
});

describe('дошка', () => {
  it('закрита до фіналу', () => {
    const s = createInitialState(START);
    expect(boardUnlocked(s)).toBe(false);
    expect(boardUnlocked({ ...s, finale: true })).toBe(true);
    expect(threadsPulled({ ...s, deduced: { d1: true } })).toBe(1);
  });
});

describe('шкала ниток', () => {
  const content = loadContent();
  const c1 = content.cases.c1!;
  it('росте з доказами та висновком', () => {
    const s = createInitialState(START);
    expect(threadProgress(c1, content.clues, s)).toEqual({ have: 2, total: 11 });
    const more = {
      ...s,
      clues: { dad: true as const, sister: true as const },
      deduced: { d1: true as const },
    };
    expect(threadProgress(c1, content.clues, more)).toEqual({ have: 5, total: 11 });
    expect(conclusionReady(c1, more)).toBe(true);
    expect(conclusionReady(c1, s)).toBe(false);
  });
});
