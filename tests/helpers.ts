import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import type { ChapterFile, Content } from '../src/types';

export const STORY = 'obitel';
export const storyDir = join(__dirname, '..', 'content', 'stories', STORY);
const read = <T>(path: string): T => JSON.parse(readFileSync(join(storyDir, path), 'utf8')) as T;

/** Повний контент із диска (без fetch). */
export function loadContent(): Content {
  const notes = read<Content['notes'][string][]>('notes.json');
  const cases = read<Content['cases'][string][]>('cases.json');
  const content: Content = {
    story: read('story.json'),
    index: read('chapters.json'),
    scenes: {},
    notes: Object.fromEntries(notes.map((n) => [n.id, n])),
    cases: Object.fromEntries(cases.map((c) => [c.id, c])),
    clues: read('clues.json'),
    people: read('people.json'),
    phone: read('phone.json'),
    mysteries: read('mysteries.json'),
  };
  for (const f of readdirSync(join(storyDir, 'chapters'))) {
    const ch = read<ChapterFile>(`chapters/${f}`);
    for (const s of ch.scenes) content.scenes[s.id] = s;
  }
  return content;
}

export const START: string = loadContent().story.startScene;
