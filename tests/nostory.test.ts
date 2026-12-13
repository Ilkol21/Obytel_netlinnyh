import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { loadContent } from './helpers';

const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });

/** Рядки з story.json, які не мають траплятися в коді. */
function storyStrings(): string[] {
  const out: string[] = [];
  const visit = (v: unknown): void => {
    if (typeof v === 'string') {
      if (v.length >= 6 && /[А-Яа-яІіЇїЄє]/.test(v)) out.push(v);
    } else if (Array.isArray(v)) v.forEach(visit);
    else if (v && typeof v === 'object') Object.values(v).forEach(visit);
  };
  visit(loadContent().story);
  return out;
}

describe('у src/ немає текстів історії', () => {
  const files = walk(join(__dirname, '..', 'src')).filter((f) => /\.(ts|css)$/.test(f));
  const sources = files.map((f) => ({ f, text: readFileSync(f, 'utf8') }));

  it('жоден рядок зі story.json не зустрічається в коді', () => {
    for (const s of storyStrings())
      for (const { f, text } of sources) expect(text.includes(s), `«${s}» у ${f}`).toBe(false);
  });

  it('у коді немає id контенту історії (предметів, записок, сцен)', () => {
    const content = loadContent();
    const ids = [...Object.keys(content.scenes), 'candle'];
    for (const id of ids)
      for (const { f, text } of sources)
        expect(text.includes(`'${id}'`), `'${id}' у ${f}`).toBe(false);
  });
});
