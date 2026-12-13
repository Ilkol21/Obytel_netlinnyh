import type { Content, GameState, Scene, TabId } from '../types';
import { artSvg, caseThumb } from '../art/sketches';
import { esc } from './dom';
import { t } from './text';
import { isOptionDone, isOptionLocked } from '../engine/engine';
import { conclusionReady, cluesOfCase, threadProgress } from '../puzzles/deduction';
import { boardUnlocked, threadsPulled } from '../puzzles/board';
import { lightRadius } from '../fx/darkness';

export interface Ctx {
  content: Content;
  state: GameState;
}

export const TAB_ORDER: TabId[] = ['story', 'book', 'cases', 'people', 'phone', 'board'];

const MAG =
  '<svg viewBox="0 0 20 20"><circle cx="8" cy="8" r="5.5" fill="none" stroke="#e9c27a" stroke-width="2"/><path d="M12 12l5 5" stroke="#e9c27a" stroke-width="2.4" stroke-linecap="round"/></svg>';
const TICK =
  '<svg viewBox="0 0 20 20"><path d="M4 10l4 4 8-8" fill="none" stroke="#cfd6de" stroke-width="2.4"/></svg>';

export function renderTabs({ content, state }: Ctx): string {
  const unsolved = state.cases.filter((id) => {
    const def = content.cases[id];
    return def && !state.deduced[def.conclusion.id];
  }).length;
  const badge: Partial<Record<TabId, number>> = { cases: unsolved };
  return TAB_ORDER.map((k) => {
    const n = badge[k];
    return `<button data-v="${k}" aria-current="${state.view === k}" class="${k === 'board' ? 'locked' : ''}">${esc(content.story.tabs[k])}${n ? `<b>${n}</b>` : ''}</button>`;
  }).join('');
}

const paragraphs = (scene: Scene): string =>
  scene.text
    .map((p) => (typeof p === 'string' ? `<p>${esc(p)}</p>` : `<p class="say">${esc(p.say)}</p>`))
    .join('');

export function viewStory(ctx: Ctx): string {
  const { content, state } = ctx;
  const scene = content.scenes[state.scene];
  if (!scene) return `<p>${esc(t(content, 'sceneMissing'))}</p>`;
  if (scene.puzzle) return viewVision(ctx, scene);

  const spotted = new Set((scene.spots ?? []).map((s) => s.option));
  const button = (i: number): string => {
    const o = scene.options[i];
    if (!o) return '';
    const locked = isOptionLocked(o, state);
    const done = isOptionDone(scene, i, state);
    return `<button data-i="${i}" class="${locked ? 'lock' : ''} ${o.hot ? 'hot' : ''}">${esc(o.text)}${done ? ' ✓' : ''}</button>`;
  };
  const list = scene.options.map((_, i) => (spotted.has(i) ? '' : button(i))).join('');

  if (scene.spots) {
    const spots = scene.spots
      .map((sp) => {
        const o = scene.options[sp.option];
        if (!o) return '';
        const seen = state.visited[`${scene.id}:${sp.option}`];
        const locked = isOptionLocked(o, state);
        return `<button class="spot ${seen ? 'done' : ''} ${locked && seen ? 'lock' : ''}" style="left:${sp.x}%;top:${sp.y}%" data-i="${sp.option}" aria-label="${esc(o.text)}">${seen ? TICK : MAG}</button>`;
      })
      .join('');
    const lit = Boolean(state.items[content.story.fx.lightItem]);
    const tip = t(content, scene.dark ? 'darkTip' : 'lookTip');
    return `<div class="art big" id="artBox" style="--lr:${lightRadius(lit)}px">${artSvg(scene.art)}${spots}${scene.dark ? '<div class="dark"></div>' : ''}</div><p class="tip">${esc(tip)}</p><div class="chap">${esc(scene.chapter)}</div><div class="txt">${paragraphs(scene)}</div><div class="ch">${list}</div>`;
  }
  return `<div class="art">${artSvg(scene.art)}</div><div class="chap">${esc(scene.chapter)}</div><div class="txt">${paragraphs(scene)}</div><div class="ch">${list}</div>`;
}

const FIGURE_COLORS = ['#3b3036', '#6e3940', '#45546b', '#8a6a3b'];

function viewVision({ content, state }: Ctx, scene: Scene): string {
  const p = scene.puzzle;
  if (!p) return '';
  const fig = (v: number): string => {
    const h = [118, 104, 92, 70][v] ?? 86;
    const c = FIGURE_COLORS[v] ?? '#55505a';
    const o = v < 0 ? 0.25 : 1;
    return `<svg viewBox="0 0 80 150" width="60" height="112"><circle cx="40" cy="${150 - h - 12}" r="12" fill="${c}" opacity="${o}"/><path d="M22 150 Q40 ${150 - h} 58 150Z" fill="${c}" opacity="${o}"/></svg>`;
  };
  const slots = p.slots
    .map((s, i) => {
      const v = state.vision[i] ?? -1;
      return `<button class="vz" data-z="${i}">${fig(v)}<b>${v < 0 ? esc(t(content, 'visionWho')) : esc(p.figures[v] ?? '')}</b><i>${esc(s.hint)}</i></button>`;
    })
    .join('');
  return `<div class="art">${artSvg(scene.art)}</div><div class="chap">${esc(scene.chapter)}</div><div class="txt">${paragraphs(scene)}</div><p class="tip">${esc(t(content, 'visionTip'))}</p><div class="vzr">${slots}</div><div class="ch"><button class="hot" id="vzGo">${esc(t(content, 'visionGo'))}</button><button data-note="${esc(p.note)}">${esc(t(content, 'rereadNote'))}</button></div>`;
}

export function viewBook({ content, state }: Ctx): string {
  const pages = Object.values(content.notes)
    .map((n) =>
      state.notesSeen[n.id]
        ? `<button class="item btn" data-note="${esc(n.id)}"><span class="av" style="border-radius:6px;background:#e8dcc4"></span><span><h4>${esc(n.num)}</h4><p>${esc(n.text.slice(0, 70))}…</p></span></button>`
        : `<div class="item ghost"><span class="av" style="border-radius:6px"></span><span><h4>${esc(t(content, 'bookUnreadTitle'))}</h4><p>${esc(t(content, 'bookUnreadSub'))}</p></span></div>`,
    )
    .join('');
  return `<h2 class="vh">${esc(t(content, 'bookTitle'))}</h2><p class="sub">${esc(t(content, 'bookSub'))}</p><div class="list">${pages}<div class="item ghost"><span class="av" style="border-radius:6px"></span><span><h4>${esc(t(content, 'bookMoreTitle'))}</h4><p>${esc(t(content, 'bookMoreSub'))}</p></span></div></div>`;
}

export function viewCases({ content, state }: Ctx): string {
  const list = state.cases
    .map((id) => {
      const def = content.cases[id];
      if (!def) return '';
      const q = def.conclusion;
      const solved = state.deduced[q.id];
      const ev = def.evidence
        .map((e) =>
          e.kind === 'unknown'
            ? `<div class="no">${esc(e.title)}<i>${esc(e.sub)}</i></div>`
            : `<div ${e.kind === 'note' ? `data-note="${esc(e.ref ?? '')}" role="button" tabindex="0"` : ''}>${esc(e.title)}<i>${esc(e.sub)}</i></div>`,
        )
        .join('');
      const own = cluesOfCase(content.clues, id);
      const got = own.filter((c) => state.clues[c.id]);
      const found =
        got.map((c) => `<div class="found">${esc(c.label)}<i>${esc(c.detail)}</i></div>`).join('') +
        (got.length < own.length
          ? `<div class="no">${esc(t(content, 'moreInNote', { n: own.length - got.length }))}<i>${esc(t(content, 'reread'))}</i></div>`
          : '');
      const label = esc(t(content, 'conclusion'));
      const ready = conclusionReady(def, state);
      const concl = solved
        ? `<div class="q ok"><p><b>${esc(q.question)}</b></p><p>${esc(q.ok)}</p></div>`
        : !ready
          ? `<div class="q"><p><b>${label}</b> ${esc(q.question)}</p><p style="color:var(--dim)">${esc(q.hintNeed)}</p></div>`
          : `<div class="q"><p><b>${label}</b> ${esc(q.question)}</p><div class="opts">${q.options.map((o, i) => `<button data-c="${esc(id)}" data-a="${i}">${esc(o)}</button>`).join('')}</div></div>`;
      const { have, total } = threadProgress(def, content.clues, state);
      return `<div class="case"><div class="pic">${caseThumb(def.thumb)}</div><div><h4>${esc(def.title)}</h4><p class="vic">${esc(def.victims)}</p><div class="ev">${ev}${found}</div>${concl}<div class="theory"><span>${esc(t(content, 'threads'))}</span><div class="meter"><span style="width:${Math.round((have / total) * 100)}%"></span></div><span>${have}/${total}</span></div></div></div>`;
    })
    .join('');
  return `<h2 class="vh">${esc(t(content, 'casesTitle'))}</h2><p class="sub">${esc(t(content, 'casesSub'))}</p>${list || `<p>${esc(t(content, 'casesEmpty'))}</p>`}`;
}

const avatar = (c: string): string =>
  `<svg viewBox="0 0 56 56" width="56" height="56"><circle cx="28" cy="21" r="10" fill="${esc(c)}"/><path d="M8 56 Q28 26 48 56Z" fill="${esc(c)}"/></svg>`;

export function viewPeople({ content, state }: Ctx): string {
  const got = content.people.filter((p) => state.people.includes(p.id));
  return `<h2 class="vh">${esc(t(content, 'peopleTitle'))}</h2><p class="sub">${esc(t(content, 'peopleSub'))}</p><div class="list">${got.map((p) => `<div class="item"><span class="av">${avatar(p.color)}</span><span><h4>${esc(p.name)}</h4><p>${esc(p.desc)}</p></span></div>`).join('')}<div class="item ghost"><span class="av"></span><span><h4>${esc(t(content, 'peopleMoreTitle'))}</h4><p>${esc(t(content, 'peopleMoreSub'))}</p></span></div></div>`;
}

/** Вкладка дзвінків: лише ті, що є в сюжеті. */
export function viewPhone({ content, state }: Ctx): string {
  const calls = content.phone.filter((c) => state.calls.includes(c.id));
  const body = calls.length
    ? calls
        .map(
          (c) =>
            `<h3 class="chap">${esc(c.who)} · ${esc(c.chapter)}</h3>${c.lines.map((m) => `<div class="msg ${m.me ? 'me' : ''}">${esc(m.text)}</div>`).join('')}`,
        )
        .join('')
    : `<p class="sub">${esc(t(content, 'phoneEmpty'))}</p>`;
  return `<h2 class="vh">${esc(t(content, 'phoneTitle'))}</h2><p class="sub">${esc(t(content, 'phoneSub'))}</p>${body}`;
}

function silhouettes(n: number): string {
  return Array.from(
    { length: n },
    (_, i) =>
      `<g transform="translate(${470 + i * 55} 120)"><circle cx="0" cy="-34" r="14" fill="#000"/><path d="M-20 40 Q0 -26 20 40Z" fill="#000"/></g>`,
  ).join('');
}

export function viewBoard(ctx: Ctx): string {
  const { content, state } = ctx;
  const four = silhouettes(content.story.board.silhouettes);
  const question = `<text x="560" y="205" text-anchor="middle" fill="#8f7d7d" font-size="16">${esc(t(content, 'boardQuestion'))}</text>`;
  const head = `<h2 class="vh">${esc(t(content, 'boardTitle'))}</h2>`;
  if (!boardUnlocked(state)) {
    return `${head}<p class="sub">${esc(t(content, 'boardLockedSub'))}</p><div class="board"><svg viewBox="0 0 720 220"><rect width="720" height="220" fill="#1b1311"/>${four}${question}</svg><p>${esc(t(content, 'boardLockedNote'))}</p></div>${mysteries(ctx)}`;
  }
  const pins = state.cases
    .map(
      (_, i) =>
        `<rect x="${40 + i * 130}" y="40" width="90" height="110" fill="#cbb89a" stroke="#3a2a1c" stroke-width="4"/><circle cx="${85 + i * 130}" cy="44" r="6" fill="#c3141b"/>`,
    )
    .join('');
  const threads = state.cases
    .map((id, i) => {
      const def = content.cases[id];
      const on = def && state.deduced[def.conclusion.id];
      return `<path d="M${85 + i * 130} 44 Q330 ${170 + i * 20} ${520 + i * 40} 90" stroke="#c3141b" stroke-width="2" fill="none" opacity="${on ? 0.9 : 0.25}"/>`;
    })
    .join('');
  return `${head}<div class="board"><svg viewBox="0 0 720 220"><rect width="720" height="220" fill="#1b1311"/>${pins}${threads}${four}${question}</svg><p>${esc(t(content, 'boardPulled', { n: threadsPulled(state) }))}</p></div>${mysteries(ctx)}`;
}

function mysteries({ content, state }: Ctx): string {
  const list = content.mysteries.filter((m) => state.mysteries.includes(m.id));
  if (!list.length) return '';
  return `<h3 class="chap">${esc(t(content, 'mysteries'))}</h3><div class="list">${list.map((m) => `<div class="item"><span class="av" style="background:#2a1215"></span><span><p style="color:var(--ink)">${esc(m.text)}</p></span></div>`).join('')}</div>`;
}

export function renderView(ctx: Ctx): string {
  const map: Record<TabId, (c: Ctx) => string> = {
    story: viewStory,
    book: viewBook,
    cases: viewCases,
    people: viewPeople,
    phone: viewPhone,
    board: viewBoard,
  };
  return map[ctx.state.view](ctx);
}
