import type { Content, GameState } from '../types';
import type { Store } from '../store/store';
import { ensureScene, chapterOf } from '../engine/loader';
import { createInitialState, migrateState, START_SCENE } from '../engine/state';
import {
  chooseOption,
  currentScene,
  deduce,
  readNote,
  setVision,
  solveVision,
  underlineClue,
  type Outcome,
} from '../engine/engine';
import { cycleSlot } from '../puzzles/vision';
import { GATE_HINT_AFTER, isGateWord } from '../puzzles/gate';
import { esc, byId } from './dom';
import { toast } from './toast';
import { renderTabs, renderView, type Ctx } from './views';
import { shellHtml } from './shell';
import { initEye } from '../fx/eye';
import { initDarkness } from '../fx/darkness';
import { initTitle } from '../fx/title';
import { initFlash } from '../fx/flash';

export class App {
  private state: GameState = createInitialState();
  private gateTries = 0;

  constructor(
    private readonly root: HTMLElement,
    private readonly content: Content,
    private readonly store: Store,
  ) {}

  async boot(): Promise<void> {
    this.root.innerHTML = shellHtml();
    const raw = await this.store.load();
    const sceneId =
      typeof raw === 'object' && raw !== null && 'scene' in raw
        ? String((raw as { scene: unknown }).scene)
        : START_SCENE;
    await this.safeEnsure(sceneId);
    await this.safeEnsure(START_SCENE);
    this.state = migrateState(raw, (id) => Boolean(this.content.scenes[id]));
    this.bind();
    initEye();
    initDarkness(byId('view'));
    initTitle({
      active: () => this.state.gate === 2 && Boolean(this.state.notesSeen.n1),
      alreadyNoticed: () => this.state.awayNoticed,
      onNotice: () => {
        this.state = { ...this.state, awayNoticed: true };
        this.save();
        toast('Поки тебе не було, книга сама перегорнулася на іншу сторінку.');
      },
    });
    initFlash({
      active: () => this.state.gate === 2 && this.state.view === 'story',
      pressure: () => this.state.pressure,
    });
    this.show();
  }

  private async safeEnsure(sceneId: string): Promise<void> {
    try {
      await ensureScene(this.content, sceneId);
    } catch {
      /* невідомі сцени відсіює migrateState */
    }
  }

  private save(): void {
    void this.store.save(this.state);
  }

  private ctx(): Ctx {
    return { content: this.content, state: this.state };
  }

  private show(): void {
    const s = this.state;
    byId('vGate').hidden = s.gate !== 0;
    byId('vCover').hidden = s.gate !== 1;
    byId('vApp').hidden = s.gate !== 2;
    byId('pressure').style.setProperty('--pressure', String(Math.min(0.7, s.pressure * 0.15)));
    if (s.gate === 2) this.render();
    this.save();
  }

  private render(): void {
    byId('tabs').innerHTML = renderTabs(this.ctx());
    byId('view').innerHTML = renderView(this.ctx());
    byId('pressure').style.setProperty(
      '--pressure',
      String(Math.min(0.7, this.state.pressure * 0.15)),
    );
    this.save();
  }

  /** Застосовує результат дії рушія: підвантажує главу нової сцени, тости, записку. */
  private async apply(out: Outcome): Promise<void> {
    this.state = out.state;
    await this.safeEnsure(this.state.scene);
    out.toasts.forEach(toast);
    this.render();
    if (out.moved) scrollTo(0, 0);
    if (out.openNote) this.openNote(out.openNote);
  }

  private openNote(id: string): void {
    const note = this.content.notes[id];
    if (!note) return;
    this.state = readNote(this.state, id);
    const mine = this.content.clues.filter((c) => c.note === id);
    const got = mine.filter((c) => this.state.clues[c.id]).length;
    const parts = note.text
      .replace(/([.!?»])\s+/g, '$1\u0001')
      .split('\u0001')
      .map((t) => {
        const k = mine.find((c) => t.toLowerCase().includes(c.match.toLowerCase()));
        const hl = k && this.state.clues[k.id] ? 'hl' : '';
        return `<span class="s ${hl}" ${k ? `data-k="${esc(k.id)}"` : ''}>${esc(t)}</span>`;
      })
      .join(' ');
    byId('paper').innerHTML =
      `<div class="num">${esc(note.num)} · <span id="clueCount">знайдено доказів: ${got} з ${mine.length}</span></div><p class="how">Торкайся речень, які можуть бути доказами.</p>${parts}<span class="curse">Розплата — не за горами</span>`;
    byId('ovNote').classList.add('on');
    byId('ovNote').scrollTop = 0;
    this.save();
  }

  private closeNote(): void {
    byId('ovNote').classList.remove('on');
    if (this.state.gate === 2) this.render();
  }

  private bind(): void {
    byId('fCode').addEventListener('submit', (e) => {
      e.preventDefault();
      const value = byId<HTMLInputElement>('iCode').value;
      if (isGateWord(value)) {
        this.state = { ...this.state, gate: 1 };
        this.show();
        return;
      }
      this.gateTries += 1;
      if (this.gateTries >= GATE_HINT_AFTER) byId('gatePage').classList.add('reveal');
      byId('eCode').textContent = !value.trim()
        ? 'Впиши слово.'
        : this.gateTries >= GATE_HINT_AFTER
          ? 'Подивись на перші літери рядків — вони складаються в слово.'
          : 'Не те. Читай не рядки, а їхній початок.';
    });
    byId('bTake').onclick = () => {
      this.state = { ...this.state, gate: 2 };
      this.show();
      scrollTo(0, 0);
    };
    byId('tabs').addEventListener('click', (e) => {
      const b = (e.target as Element).closest<HTMLButtonElement>('button[data-v]');
      if (!b) return;
      this.state = { ...this.state, view: b.dataset.v as GameState['view'] };
      this.render();
      scrollTo(0, 0);
    });
    byId('view').addEventListener('click', (e) => void this.onViewClick(e));
    byId('paper').addEventListener('click', (e) => this.onPaperClick(e));
    byId('cNote').onclick = () => this.closeNote();
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') this.closeNote();
    });
    byId('bReset').onclick = () => {
      this.state = { ...createInitialState(), gate: 2 };
      this.render();
      scrollTo(0, 0);
    };
  }

  private async onViewClick(e: MouseEvent): Promise<void> {
    const t = e.target as Element;
    const noteBtn = t.closest<HTMLElement>('[data-note]');
    if (noteBtn?.dataset.note) return this.openNote(noteBtn.dataset.note);

    const ans = t.closest<HTMLElement>('button[data-c]');
    if (ans?.dataset.c) {
      const r = deduce(this.content, this.state, ans.dataset.c, Number(ans.dataset.a));
      this.state = r.state;
      toast(r.message);
      return this.render();
    }

    const slot = t.closest<HTMLElement>('button[data-z]');
    if (slot) {
      const puzzle = currentScene(this.content, this.state)?.puzzle;
      if (!puzzle) return;
      const next = cycleSlot(this.state.vision, Number(slot.dataset.z), puzzle.figures.length);
      this.state = setVision(this.state, next);
      return this.render();
    }

    if (t.closest('#vzGo')) {
      const out = solveVision(this.content, this.state);
      if (out.state.scene !== this.state.scene)
        out.state = { ...out.state, vision: [-1, -1, -1, -1] };
      return this.apply(out);
    }

    const opt = t.closest<HTMLElement>('button[data-i]');
    if (opt) {
      const out = chooseOption(this.content, this.state, Number(opt.dataset.i));
      return this.apply(out);
    }
  }

  private onPaperClick(e: MouseEvent): void {
    const sp = (e.target as Element).closest<HTMLElement>('.s');
    if (!sp) return;
    const k = sp.dataset.k;
    if (!k) {
      sp.classList.remove('miss');
      void sp.offsetWidth;
      sp.classList.add('miss');
      return;
    }
    const r = underlineClue(this.content, this.state, k);
    if (!r.label) return;
    this.state = r.state;
    sp.classList.add('hl');
    byId('clueCount').textContent = `знайдено доказів: ${r.found} з ${r.total}`;
    toast(`Доказ: ${r.label}`);
    this.save();
  }
}

export { chapterOf };
