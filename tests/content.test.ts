import { describe, expect, it } from 'vitest';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { validateContent } from '../src/engine/validate';
import { ART_IDS } from '../src/art/sketches';
import { loadContent } from './helpers';

describe('контент вступу і глав 1–5', () => {
  const content = loadContent();

  it('проходить валідацію без помилок', () => {
    expect(validateContent(content, ART_IDS)).toEqual([]);
  });

  it('кожна глава з chapters.json має файл і навпаки', () => {
    const files = readdirSync(join(__dirname, '..', 'content', 'chapters')).map((f) =>
      f.replace('.json', ''),
    );
    expect(files.sort()).toEqual(content.index.map((c) => c.id).sort());
  });

  it('кожна записка закінчується повним текстом, а не уривком', () => {
    for (const n of Object.values(content.notes)) expect(n.text.length).toBeGreaterThan(500);
  });

  it('телефон містить лише дзвінок Сергія з гл. 1', () => {
    expect(content.phone.map((p) => p.id)).toEqual(['sergey']);
  });
});

describe('валідація ловить зламані посилання', () => {
  const broken = (mutate: (c: ReturnType<typeof loadContent>) => void): string[] => {
    const c = structuredClone(loadContent());
    mutate(c);
    return validateContent(c, ART_IDS);
  };

  it('перехід до неіснуючої сцени', () => {
    const errs = broken((c) => {
      const s = c.scenes['ch00.snow'];
      if (s?.options[0]) s.options[0].to = 'ch99.nope';
    });
    expect(errs.some((e) => e.includes('ch99.nope'))).toBe(true);
  });

  it('неіснуюча справа в openCase', () => {
    const errs = broken((c) => {
      const o = c.scenes['ch04.painted']?.options[0];
      if (o) o.openCase = 'c99';
    });
    expect(errs.some((e) => e.includes('c99'))).toBe(true);
  });

  it('доказ, якого немає в записці', () => {
    const errs = broken((c) => {
      const clue = c.clues[0];
      if (clue) clue.match = 'цього тексту в записці немає';
    });
    expect(errs.some((e) => e.includes('не знайдено в записці'))).toBe(true);
  });

  it('need висновку посилається на неіснуючий доказ', () => {
    const errs = broken((c) => {
      const def = c.cases.c1;
      if (def) def.conclusion.need = ['ghost'];
    });
    expect(errs.some((e) => e.includes('ghost'))).toBe(true);
  });

  it('предмет в умові, який ніхто не дає', () => {
    const errs = broken((c) => {
      const o = c.scenes['ch02.search']?.options[4];
      if (o) o.need = 'item:nothing';
    });
    expect(errs.some((e) => e.includes('nothing'))).toBe(true);
  });

  it('недосяжна сцена', () => {
    const errs = broken((c) => {
      c.scenes['ch00.orphan'] = { ...structuredClone(c.scenes['ch00.snow']!), id: 'ch00.orphan' };
    });
    expect(errs.some((e) => e.includes('недосяжна'))).toBe(true);
  });

  it('невідомий ескіз', () => {
    const errs = broken((c) => {
      const s = c.scenes['ch00.snow'];
      if (s) s.art = { id: 'nowhere' };
    });
    expect(errs.some((e) => e.includes('nowhere'))).toBe(true);
  });
});
