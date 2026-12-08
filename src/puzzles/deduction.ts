import type { CaseDef, Clue, GameState } from '../types';

export function cluesOfCase(clues: Clue[], caseId: string): Clue[] {
  return clues.filter((c) => c.case === caseId);
}

/** Висновок закритий, доки не підкреслено всі потрібні докази (need[]). */
export function conclusionReady(def: CaseDef, state: GameState): boolean {
  return def.conclusion.need.every((id) => state.clues[id]);
}

export function isCorrect(def: CaseDef, answer: number): boolean {
  return def.conclusion.answer === answer;
}

/** Шкала «нитки до розплати»: уже відомі докази + підкреслені + висновок. */
export function threadProgress(
  def: CaseDef,
  clues: Clue[],
  state: GameState,
): { have: number; total: number } {
  const own = cluesOfCase(clues, def.id);
  const known = def.evidence.filter((e) => e.kind !== 'unknown').length;
  const found = own.filter((c) => state.clues[c.id]).length;
  const solved = state.deduced[def.conclusion.id] ? 1 : 0;
  return { have: known + found + solved, total: def.evidence.length + own.length + 1 };
}
