export type TabId = 'story' | 'book' | 'cases' | 'people' | 'phone' | 'board';

/** Абзац сцени: звичайний рядок або репліка. */
export type TextBlock = string | { say: string };

export interface ArtRef {
  id: string;
  params?: Record<string, boolean | number | string>;
}

export interface SceneOption {
  text: string;
  to: string;
  /** Умова: "item:<id>" або "case:<id>" */
  need?: string;
  lockMsg?: string;
  give?: string;
  /** Одноразова дія: повторне натискання нічого не дає. */
  once?: boolean;
  msg?: string;
  note?: string;
  openCase?: string;
  openTab?: TabId;
  person?: string;
  call?: string;
  mystery?: string;
  hot?: boolean;
  reset?: boolean;
}

export interface Spot {
  /** Позиція в % поверх SVG 16:9 */
  x: number;
  y: number;
  /** Індекс опції сцени, яку відкриває точка */
  option: number;
}

export interface VisionSlot {
  hint: string;
  /** Індекси фігур, які тут правильні */
  answer: number[];
}

export interface VisionPuzzle {
  type: 'vision';
  note: string;
  figures: string[];
  slots: VisionSlot[];
  next: string;
  successMsg: string;
  incompleteMsg: string;
  failMsg: string;
}

export type Puzzle = VisionPuzzle;

export interface Scene {
  id: string;
  /** Підпис над текстом («Глава 3») */
  chapter: string;
  art: ArtRef;
  dark?: boolean;
  spots?: Spot[];
  text: TextBlock[];
  options: SceneOption[];
  puzzle?: Puzzle;
}

export interface ChapterFile {
  chapter: string;
  title: string;
  scenes: Scene[];
}

export interface ChapterIndexEntry {
  id: string;
  title: string;
}

export interface Note {
  id: string;
  num: string;
  text: string;
}

export interface Clue {
  id: string;
  note: string;
  /** Підрядок речення в записці, яке гравець підкреслює */
  match: string;
  case: string;
  label: string;
  detail: string;
}

export interface EvidenceItem {
  kind: 'note' | 'painting' | 'unknown';
  ref?: string;
  title: string;
  sub: string;
}

export interface Conclusion {
  id: string;
  question: string;
  need: string[];
  hintNeed: string;
  options: string[];
  answer: number;
  ok: string;
  no: string;
}

export interface CaseDef {
  id: string;
  title: string;
  victims: string;
  evidence: EvidenceItem[];
  conclusion: Conclusion;
}

export interface Person {
  id: string;
  name: string;
  desc: string;
  color: string;
}

export interface PhoneLine {
  me: boolean;
  text: string;
}

export interface PhoneCall {
  id: string;
  who: string;
  chapter: string;
  lines: PhoneLine[];
}

export interface Mystery {
  id: string;
  text: string;
}

export interface Content {
  index: ChapterIndexEntry[];
  scenes: Record<string, Scene>;
  notes: Record<string, Note>;
  cases: Record<string, CaseDef>;
  clues: Clue[];
  people: Person[];
  phone: PhoneCall[];
  mysteries: Mystery[];
}

export interface GameState {
  stateVersion: number;
  /** 0 — сторінка-загадка, 1 — обкладинка, 2 — гра */
  gate: 0 | 1 | 2;
  view: TabId;
  scene: string;
  items: Record<string, true>;
  cases: string[];
  deduced: Record<string, true>;
  mysteries: string[];
  notesSeen: Record<string, true>;
  clues: Record<string, true>;
  people: string[];
  calls: string[];
  visited: Record<string, true>;
  vision: number[];
  /** Тиск Чорного Ангела: росте від хибних висновків */
  pressure: number;
  awayNoticed: boolean;
  /** Дошка відкривається лише у фіналі */
  finale: boolean;
}
