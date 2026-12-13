import { describe, expect, it } from 'vitest';
import { ASK_DIFF, parseSave, progressScore, resolveSaves } from '../src/store/merge';
import { createInitialState } from '../src/engine/state';
import type { GameState } from '../src/types';
import { START } from './helpers';

const opts = { startScene: START };
const base = (): GameState => ({ ...createInitialState(START), gate: 2 });
const withProgress = (n: number): GameState => {
  const s = base();
  s.cases = Array.from({ length: n }, (_, i) => `c${i}`);
  return s;
};
const save = (state: GameState, updatedAt: number) => ({ state, updatedAt });

describe('progressScore', () => {
  it('рахує записки, докази, висновки й справи', () => {
    const s = base();
    s.notesSeen = { n1: true };
    s.clues = { a: true, b: true };
    s.deduced = { d1: true };
    s.cases = ['c1', 'c2'];
    expect(progressScore(s)).toBe(6);
    expect(progressScore(base())).toBe(0);
  });
});

describe('parseSave', () => {
  it('null, сміття, нескінченний час і невідома сцена → null', () => {
    expect(parseSave(null, opts)).toBeNull();
    expect(parseSave({ state: 'x', updatedAt: 1 }, opts)).toBeNull();
    expect(parseSave({ state: base(), updatedAt: NaN }, opts)).toBeNull();
    expect(
      parseSave({ state: base(), updatedAt: 1 }, { ...opts, isKnownScene: () => false }),
    ).toBeNull();
  });

  it('валідний запис мігрується', () => {
    expect(parseSave({ state: base(), updatedAt: 5 }, opts)?.updatedAt).toBe(5);
  });
});

describe('resolveSaves', () => {
  it('нічого немає', () => {
    expect(resolveSaves(null, null)).toEqual({ action: 'none' });
  });

  it('лише локальне → вивантажити в акаунт', () => {
    const local = save(withProgress(2), 10);
    expect(resolveSaves(local, null)).toEqual({ action: 'use-local', local });
  });

  it('лише хмарне → взяти його', () => {
    const cloud = save(withProgress(2), 10);
    expect(resolveSaves(null, cloud)).toEqual({ action: 'use-cloud', cloud });
  });

  it('однакові стани → нічого питати', () => {
    const a = save(withProgress(2), 10);
    const b = save(withProgress(2), 99);
    expect(resolveSaves(a, b).action).toBe('use-cloud');
  });

  it('новіше перемагає за малої різниці в прогресі', () => {
    const local = save(withProgress(3), 200);
    const cloud = save(withProgress(2), 100);
    expect(resolveSaves(local, cloud).action).toBe('use-local');
    const newerCloud = save(withProgress(2), 300);
    expect(resolveSaves(local, newerCloud).action).toBe('use-cloud');
  });

  it('новіше, але з меншим прогресом на ASK_DIFF і більше → питаємо', () => {
    const local = save(withProgress(1), 200);
    const cloud = save(withProgress(1 + ASK_DIFF), 100);
    const r = resolveSaves(local, cloud);
    expect(r.action).toBe('ask');
    if (r.action === 'ask') expect(r.newer).toBe('local');
  });

  it('різниця на одиницю нижче порогу — не питаємо', () => {
    const local = save(withProgress(1), 200);
    const cloud = save(withProgress(ASK_DIFF), 100);
    expect(resolveSaves(local, cloud).action).toBe('use-local');
  });

  it('новіший акаунт із меншим прогресом, ніж гостьовий, → питаємо', () => {
    const local = save(withProgress(8), 100);
    const cloud = save(withProgress(2), 200);
    const r = resolveSaves(local, cloud);
    expect(r.action).toBe('ask');
    if (r.action === 'ask') expect(r.newer).toBe('cloud');
  });

  it('рівний час: перемагає хмара (стабільний результат)', () => {
    const local = save(withProgress(2), 100);
    const cloud = save(withProgress(3), 100);
    expect(resolveSaves(local, cloud).action).toBe('use-cloud');
  });

  it('власний поріг', () => {
    const local = save(withProgress(1), 200);
    const cloud = save(withProgress(2), 100);
    expect(resolveSaves(local, cloud, 1).action).toBe('ask');
  });
});
