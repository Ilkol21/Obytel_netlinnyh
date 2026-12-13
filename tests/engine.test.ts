import { describe, expect, it } from 'vitest';
import {
  chooseOption,
  deduce,
  readNote,
  setVision,
  solveVision,
  underlineClue,
} from '../src/engine/engine';
import { createInitialState } from '../src/engine/state';
import { checkCondition } from '../src/engine/conditions';
import { START, loadContent } from './helpers';
import type { GameState } from '../src/types';

const content = loadContent();
const at = (scene: string, patch: Partial<GameState> = {}): GameState => ({
  ...createInitialState(START),
  gate: 2,
  scene,
  ...patch,
});

describe('умови', () => {
  it('item і case', () => {
    const s = at('ch00.snow', { items: { candle: true }, cases: ['c1'] });
    expect(checkCondition('item:candle', s)).toBe(true);
    expect(checkCondition('item:key', s)).toBe(false);
    expect(checkCondition('case:c1', s)).toBe(true);
    expect(checkCondition('case:c2', s)).toBe(false);
    expect(checkCondition(undefined, s)).toBe(true);
    expect(checkCondition('сміття', s)).toBe(false);
  });
});

describe('переходи', () => {
  it('проста опція веде до наступної сцени', () => {
    const out = chooseOption(content, at('ch00.snow'), 0);
    expect(out.state.scene).toBe('ch01.enter');
    expect(out.moved).toBe(true);
  });

  it('не мутує вихідний стан', () => {
    const s = at('ch01.social');
    chooseOption(content, s, 0);
    expect(s.calls).toEqual([]);
    expect(s.scene).toBe('ch01.social');
  });

  it('відповідь Сергію відкриває дзвінок і людину', () => {
    const out = chooseOption(content, at('ch01.social'), 0);
    expect(out.state.calls).toEqual(['sergey']);
    expect(out.state.people).toEqual(['sergey']);
  });

  it('опція з невідомим індексом нічого не робить', () => {
    const s = at('ch00.snow');
    expect(chooseOption(content, s, 9).state).toBe(s);
  });
});

describe('предмети та заблоковані опції', () => {
  it('книжкова шафа закрита без свічки', () => {
    const out = chooseOption(content, at('ch02.search'), 4);
    expect(out.state.scene).toBe('ch02.search');
    expect(out.toasts).toEqual(['Надто темно. Спершу потрібне світло.']);
  });

  it('свічка береться один раз і відкриває шафу', () => {
    let s = at('ch02.search');
    s = chooseOption(content, s, 1).state;
    expect(s.items.candle).toBe(true);
    const again = chooseOption(content, s, 1);
    expect(again.toasts).toEqual([]);
    const out = chooseOption(content, s, 4);
    expect(out.state.scene).toBe('ch02.wardrobe');
  });

  it('відкриття книги знайомить з Оксаною Владимирівною', () => {
    const out = chooseOption(content, at('ch02.wardrobe'), 0);
    expect(out.state.people).toContain('oksana');
  });
});

describe('справи й сцени глав 3–5', () => {
  it('перша записка відкривається разом із переходом', () => {
    const out = chooseOption(content, at('ch03.handwriting'), 0);
    expect(out.openNote).toBe('n1');
    expect(out.state.scene).toBe('ch03.curse');
  });

  it('до книги не повернутись, доки не заведено справу', () => {
    const s = at('ch04.painted');
    expect(chooseOption(content, s, 1).state.scene).toBe('ch04.painted');
    const opened = chooseOption(content, s, 0).state;
    expect(opened.cases).toEqual(['c1']);
    expect(opened.view).toBe('cases');
    expect(chooseOption(content, opened, 1).state.scene).toBe('ch05.read');
  });

  it('справу не заводять двічі', () => {
    const once = chooseOption(content, at('ch04.painted'), 0);
    const twice = chooseOption(content, once.state, 0);
    expect(twice.state.cases).toEqual(['c1']);
  });

  it('«Почати спочатку» повертає на старт', () => {
    const s = at('ch05.end', { cases: ['c1'], items: { candle: true } });
    const out = chooseOption(content, s, 1);
    expect(out.state.scene).toBe('ch00.snow');
    expect(out.state.cases).toEqual([]);
    expect(out.state.gate).toBe(2);
  });
});

describe('докази та висновки', () => {
  const withNote = (s: GameState): GameState => readNote(s, 'n1');

  it('підкреслення доказу рахує знайдене по записці', () => {
    const r = underlineClue(content, withNote(at('ch04.painted')), 'sister');
    expect(r.label).toBe('У авторки є сестра');
    expect(r.found).toBe(1);
    expect(r.total).toBe(5);
    expect(underlineClue(content, r.state, 'sister').label).toBeUndefined();
  });

  it('висновок закритий без потрібних доказів', () => {
    const s = at('ch04.painted', { cases: ['c1'] });
    const r = deduce(content, s, 'c1', 2);
    expect(r.correct).toBe(false);
    expect(r.message).toContain('Замало доказів');
    expect(r.state.deduced).toEqual({});
  });

  it('правильний висновок натягує нитку', () => {
    const s = at('ch04.painted', { cases: ['c1'], clues: { sister: true, dad: true } });
    const r = deduce(content, s, 'c1', 2);
    expect(r.correct).toBe(true);
    expect(r.state.deduced.d1).toBe(true);
    expect(r.state.pressure).toBe(0);
  });

  it('хибний висновок підвищує тиск, але game over немає', () => {
    let s = at('ch04.painted', { cases: ['c1'], clues: { sister: true, dad: true } });
    s = deduce(content, s, 'c1', 0).state;
    s = deduce(content, s, 'c1', 1).state;
    expect(s.pressure).toBe(2);
    expect(s.gate).toBe(2);
    expect(deduce(content, s, 'c1', 2).correct).toBe(true);
  });
});

describe('видіння', () => {
  const s0 = at('ch04.vision');

  it('неповна розстановка не пускає далі', () => {
    const out = solveVision(content, setVision(s0, [0, 2, -1, -1]));
    expect(out.state.scene).toBe('ch04.vision');
    expect(out.toasts).toEqual(['Не всі постаті на місці.']);
  });

  it('хибна розстановка не пускає далі', () => {
    const out = solveVision(content, setVision(s0, [2, 0, 1, 3]));
    expect(out.state.scene).toBe('ch04.vision');
  });

  it('мати й сестра взаємозамінні', () => {
    expect(solveVision(content, setVision(s0, [0, 2, 1, 3])).state.scene).toBe('ch04.painted');
    expect(solveVision(content, setVision(s0, [0, 2, 3, 1])).state.scene).toBe('ch04.painted');
  });

  it('одна фігура у двох слотах — хибно', () => {
    expect(solveVision(content, setVision(s0, [0, 2, 1, 1])).state.scene).toBe('ch04.vision');
  });
});

describe('наскрізний проход', () => {
  it('від початку до кінця фрагмента лише за допомогою опцій', () => {
    let s = at('ch00.snow');
    const pick = (i: number): void => {
      s = chooseOption(content, s, i).state;
    };
    pick(0); // у під'їзд
    pick(0); // соцмережі
    pick(0); // відповісти
    pick(0); // покласти телефон
    pick(0); // за ноутбук
    pick(0); // шукати свічку
    pick(1); // нижні шафки
    pick(4); // книжкова шафа
    pick(0); // відкрити книгу
    pick(0); // перша сторінка
    pick(0);
    pick(0);
    pick(0);
    pick(0); // → ch03.blackout
    pick(0); // → ch04.morning
    expect(s.scene).toBe('ch04.morning');
    pick(2); // фарби → видіння
    s = solveVision(content, setVision(s, [0, 2, 1, 3])).state;
    pick(0); // відкрити справу
    pick(1); // повернутися до книги
    pick(0); // наступна сторінка
    pick(0); // завести справу c2
    pick(1); // далі
    expect(s.scene).toBe('ch05.steps');
    expect(s.cases).toEqual(['c1', 'c2']);
    expect(s.mysteries).toEqual(['m1', 'm2', 'm3']);
  });
});
