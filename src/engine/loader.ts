import type {
  CaseDef,
  ChapterFile,
  ChapterIndexEntry,
  Clue,
  Content,
  Mystery,
  Note,
  Person,
  PhoneCall,
} from '../types';

/** Контент вантажимо через fetch по главах: платні глави потім переїдуть у захищене сховище. */
const urls = import.meta.glob('/content/**/*.json', {
  query: '?url',
  import: 'default',
  eager: true,
}) as Record<string, string>;

async function getJson<T>(path: string): Promise<T> {
  const url = urls[`/content/${path}`];
  if (!url) throw new Error(`Немає файлу контенту: ${path}`);
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Не вдалося завантажити ${path}: ${res.status}`);
  return (await res.json()) as T;
}

export const emptyContent = (): Content => ({
  index: [],
  scenes: {},
  notes: {},
  cases: {},
  clues: [],
  people: [],
  phone: [],
  mysteries: [],
});

export async function loadBase(): Promise<Content> {
  const [index, notes, cases, clues, people, phone, mysteries] = await Promise.all([
    getJson<ChapterIndexEntry[]>('chapters.json'),
    getJson<Note[]>('notes.json'),
    getJson<CaseDef[]>('cases.json'),
    getJson<Clue[]>('clues.json'),
    getJson<Person[]>('people.json'),
    getJson<PhoneCall[]>('phone.json'),
    getJson<Mystery[]>('mysteries.json'),
  ]);
  return {
    index,
    scenes: {},
    notes: Object.fromEntries(notes.map((n) => [n.id, n])),
    cases: Object.fromEntries(cases.map((c) => [c.id, c])),
    clues,
    people,
    phone,
    mysteries,
  };
}

export async function loadChapter(content: Content, chapterId: string): Promise<void> {
  const file = await getJson<ChapterFile>(`chapters/${chapterId}.json`);
  for (const s of file.scenes) content.scenes[s.id] = s;
}

export const chapterOf = (sceneId: string): string => sceneId.split('.')[0] ?? '';

/** Гарантує, що глава сцени завантажена. */
export async function ensureScene(content: Content, sceneId: string): Promise<void> {
  if (content.scenes[sceneId]) return;
  await loadChapter(content, chapterOf(sceneId));
}
