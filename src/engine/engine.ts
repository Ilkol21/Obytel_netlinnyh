import type { Content, GameState, Scene, SceneOption } from '../types';
import { checkCondition } from './conditions';
import { createInitialState } from './state';
import { t } from '../ui/text';
import { checkVision } from '../puzzles/vision';
import { conclusionReady, isCorrect } from '../puzzles/deduction';

export interface Outcome {
  state: GameState;
  toasts: string[];
  openNote?: string;
  /** Чи перейшли до іншої сцени (для прокрутки вгору) */
  moved: boolean;
}

const clone = (s: GameState): GameState => structuredClone(s);

const push = (list: string[], id: string): void => {
  if (!list.includes(id)) list.push(id);
};

export function currentScene(content: Content, state: GameState): Scene | undefined {
  return content.scenes[state.scene];
}

export function isOptionLocked(opt: SceneOption, state: GameState): boolean {
  return !checkCondition(opt.need, state);
}

export function isOptionDone(scene: Scene, index: number, state: GameState): boolean {
  return Boolean(scene.options[index]?.once && state.visited[`${scene.id}:${index}`]);
}

export function chooseOption(content: Content, state: GameState, index: number): Outcome {
  const scene = currentScene(content, state);
  const opt = scene?.options[index];
  if (!scene || !opt) return { state, toasts: [], moved: false };

  if (opt.reset) {
    return {
      state: { ...createInitialState(content.story.startScene), gate: 2 },
      toasts: [],
      moved: true,
    };
  }
  if (isOptionLocked(opt, state)) {
    return { state, toasts: opt.lockMsg ? [opt.lockMsg] : [], moved: false };
  }

  const key = `${scene.id}:${index}`;
  if (opt.once && state.visited[key]) return { state, toasts: [], moved: false };

  const next = clone(state);
  const toasts: string[] = [];
  next.visited[key] = true;
  if (opt.give) next.items[opt.give] = true;
  if (opt.person) push(next.people, opt.person);
  if (opt.call) push(next.calls, opt.call);
  if (opt.mystery) push(next.mysteries, opt.mystery);
  if (opt.openCase) push(next.cases, opt.openCase);
  if (opt.msg) toasts.push(opt.msg);
  const moved = opt.to !== state.scene;
  next.scene = opt.to;
  if (opt.openTab) next.view = opt.openTab;
  return { state: next, toasts, openNote: opt.note, moved };
}

/** Складання видіння: перевіряємо розстановку й за успіху йдемо далі. */
export function solveVision(content: Content, state: GameState): Outcome {
  const puzzle = currentScene(content, state)?.puzzle;
  if (!puzzle) return { state, toasts: [], moved: false };
  const result = checkVision(puzzle, state.vision);
  if (result === 'incomplete') return { state, toasts: [puzzle.incompleteMsg], moved: false };
  if (result === 'wrong') return { state, toasts: [puzzle.failMsg], moved: false };
  const next = clone(state);
  next.scene = puzzle.next;
  return { state: next, toasts: [puzzle.successMsg], moved: true };
}

export function setVision(state: GameState, vision: number[]): GameState {
  return { ...state, vision };
}

export interface DeduceResult {
  state: GameState;
  correct: boolean;
  message: string;
}

/** Хибний висновок підвищує тиск Чорного Ангела; game over немає. */
export function deduce(
  content: Content,
  state: GameState,
  caseId: string,
  answer: number,
): DeduceResult {
  const def = content.cases[caseId];
  if (!def || !state.cases.includes(caseId) || !conclusionReady(def, state)) {
    return { state, correct: false, message: def?.conclusion.hintNeed ?? '' };
  }
  const next = clone(state);
  if (isCorrect(def, answer)) {
    next.deduced[def.conclusion.id] = true;
    return { state: next, correct: true, message: t(content, 'deducedOk') };
  }
  next.pressure += 1;
  return { state: next, correct: false, message: def.conclusion.no };
}

export function readNote(state: GameState, noteId: string): GameState {
  if (state.notesSeen[noteId]) return state;
  return { ...state, notesSeen: { ...state.notesSeen, [noteId]: true } };
}

export interface ClueResult {
  state: GameState;
  label?: string;
  found: number;
  total: number;
}

/** Гравець підкреслює речення; повертаємо оновлений стан і підрахунок по записці. */
export function underlineClue(content: Content, state: GameState, clueId: string): ClueResult {
  const clue = content.clues.find((c) => c.id === clueId);
  if (!clue) return { state, found: 0, total: 0 };
  const mine = content.clues.filter((c) => c.note === clue.note);
  const count = (s: GameState): number => mine.filter((c) => s.clues[c.id]).length;
  if (state.clues[clueId]) return { state, found: count(state), total: mine.length };
  const next = { ...state, clues: { ...state.clues, [clueId]: true as const } };
  return { state: next, label: clue.label, found: count(next), total: mine.length };
}

export function openTab(state: GameState, tab: GameState['view']): GameState {
  const next = { ...state, view: tab };
  return next;
}
