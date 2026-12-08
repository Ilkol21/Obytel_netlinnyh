import type { GameState } from '../types';

export interface ParsedCondition {
  kind: 'item' | 'case';
  id: string;
}

/** Умова має вигляд "item:candle" або "case:c1". */
export function parseCondition(cond: string): ParsedCondition | null {
  const [kind, id] = cond.split(':');
  if ((kind !== 'item' && kind !== 'case') || !id) return null;
  return { kind, id };
}

export function checkCondition(cond: string | undefined, state: GameState): boolean {
  if (!cond) return true;
  const c = parseCondition(cond);
  if (!c) return false;
  return c.kind === 'item' ? Boolean(state.items[c.id]) : state.cases.includes(c.id);
}
