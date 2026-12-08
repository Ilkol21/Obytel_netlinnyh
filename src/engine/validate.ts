import type { Content } from '../types';
import { parseCondition } from './conditions';
import { START_SCENE } from './state';

const TABS = ['story', 'book', 'cases', 'people', 'phone', 'board'];

/**
 * Перевіряє посилання в контенті. Повертає список помилок; порожній — усе гаразд.
 * `artIds` — зареєстровані SVG-ескізи.
 */
export function validateContent(content: Content, artIds: string[]): string[] {
  const errors: string[] = [];
  const err = (m: string): number => errors.push(m);
  const scenes = content.scenes;
  const chapterIds = new Set(content.index.map((c) => c.id));
  const noteIds = new Set(Object.keys(content.notes));
  const personIds = new Set(content.people.map((p) => p.id));
  const callIds = new Set(content.phone.map((p) => p.id));
  const mysteryIds = new Set(content.mysteries.map((m) => m.id));
  const items = new Set<string>();
  for (const s of Object.values(scenes)) for (const o of s.options) if (o.give) items.add(o.give);

  if (!scenes[START_SCENE]) err(`немає стартової сцени ${START_SCENE}`);

  for (const [id, s] of Object.entries(scenes)) {
    const where = `сцена ${id}`;
    if (s.id !== id) err(`${where}: id не збігається з ключем`);
    if (!chapterIds.has(id.split('.')[0] ?? '')) err(`${where}: невідома глава в префіксі id`);
    if (!artIds.includes(s.art.id)) err(`${where}: невідомий ескіз «${s.art.id}»`);
    if (!s.text.length) err(`${where}: порожній текст`);
    s.options.forEach((o, i) => {
      const w = `${where}, опція ${i}`;
      if (!o.reset && !scenes[o.to]) err(`${w}: веде до неіснуючої сцени «${o.to}»`);
      if (o.need) {
        const c = parseCondition(o.need);
        if (!c) err(`${w}: некоректна умова «${o.need}»`);
        else if (c.kind === 'item' && !items.has(c.id)) err(`${w}: предмет «${c.id}» ніхто не дає`);
        else if (c.kind === 'case' && !content.cases[c.id]) err(`${w}: неіснуюча справа «${c.id}»`);
        if (!o.lockMsg) err(`${w}: умова без lockMsg`);
      }
      if (o.openCase && !content.cases[o.openCase]) err(`${w}: неіснуюча справа «${o.openCase}»`);
      if (o.note && !noteIds.has(o.note)) err(`${w}: неіснуюча записка «${o.note}»`);
      if (o.person && !personIds.has(o.person)) err(`${w}: неіснуюча людина «${o.person}»`);
      if (o.call && !callIds.has(o.call)) err(`${w}: неіснуючий дзвінок «${o.call}»`);
      if (o.mystery && !mysteryIds.has(o.mystery)) err(`${w}: неіснуюча загадка «${o.mystery}»`);
      if (o.openTab && !TABS.includes(o.openTab)) err(`${w}: невідома вкладка «${o.openTab}»`);
    });
    for (const sp of s.spots ?? []) {
      if (!s.options[sp.option]) err(`${where}: точка вказує на неіснуючу опцію ${sp.option}`);
      if (sp.x < 0 || sp.x > 100 || sp.y < 0 || sp.y > 100) err(`${where}: точка поза 0–100%`);
    }
    const p = s.puzzle;
    if (p) {
      if (!scenes[p.next]) err(`${where}: пазл веде до неіснуючої сцени «${p.next}»`);
      if (!noteIds.has(p.note)) err(`${where}: пазл посилається на неіснуючу записку «${p.note}»`);
      if (p.figures.length !== p.slots.length) err(`${where}: фігур і слотів різна кількість`);
      for (const slot of p.slots)
        for (const a of slot.answer)
          if (!Number.isInteger(a) || a < 0 || a >= p.figures.length)
            err(`${where}: хибний індекс фігури ${a}`);
    }
  }

  const clueIds = new Set<string>();
  for (const c of content.clues) {
    const w = `доказ ${c.id}`;
    if (clueIds.has(c.id)) err(`${w}: дубль id`);
    clueIds.add(c.id);
    const note = content.notes[c.note];
    if (!note) err(`${w}: неіснуюча записка «${c.note}»`);
    else if (!note.text.includes(c.match))
      err(`${w}: «${c.match}» не знайдено в записці ${c.note}`);
    if (!content.cases[c.case]) err(`${w}: неіснуюча справа «${c.case}»`);
  }

  const conclusionIds = new Set<string>();
  for (const [id, def] of Object.entries(content.cases)) {
    const w = `справа ${id}`;
    if (def.id !== id) err(`${w}: id не збігається з ключем`);
    const q = def.conclusion;
    if (conclusionIds.has(q.id)) err(`${w}: дубль id висновку`);
    conclusionIds.add(q.id);
    if (q.answer < 0 || q.answer >= q.options.length) err(`${w}: answer поза варіантами`);
    for (const n of q.need) {
      const c = content.clues.find((x) => x.id === n);
      if (!c) err(`${w}: need посилається на неіснуючий доказ «${n}»`);
      else if (c.case !== id) err(`${w}: доказ «${n}» належить іншій справі`);
    }
    for (const e of def.evidence)
      if (e.ref && !noteIds.has(e.ref))
        err(`${w}: доказ посилається на неіснуючу записку «${e.ref}»`);
  }

  // Усі сцени мають бути досяжні зі старту.
  const seen = new Set<string>();
  const stack = scenes[START_SCENE] ? [START_SCENE] : [];
  while (stack.length) {
    const id = stack.pop() as string;
    if (seen.has(id)) continue;
    seen.add(id);
    const s = scenes[id];
    if (!s) continue;
    for (const o of s.options) if (!o.reset) stack.push(o.to);
    if (s.puzzle) stack.push(s.puzzle.next);
  }
  for (const id of Object.keys(scenes)) if (!seen.has(id)) err(`сцена ${id} недосяжна зі старту`);

  return errors;
}
