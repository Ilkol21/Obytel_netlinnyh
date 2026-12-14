import type { Content, GameState } from '../types';
import type { Store } from '../store/store';
import { Autosaver } from '../store/autosave';
import { ensureScene, chapterOf } from '../engine/loader';
import { createInitialState, migrateState } from '../engine/state';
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
import { cycleSlot, emptyVision } from '../puzzles/vision';
import { isGateWord } from '../puzzles/gate';
import { t as uiText } from './text';
import { esc, byId } from './dom';
import { toast } from './toast';
import { renderTabs, renderView, type Ctx } from './views';
import { shellHtml } from './shell';
import { CHROME } from './chrome';
import { renderAsk, renderProfile } from './profile';
import type { AuthService } from '../auth/auth';
import { CloudSession } from '../sync/session';
import type { AskInfo } from '../sync/reconcile';
import { initEye } from '../fx/eye';
import { initDarkness } from '../fx/darkness';
import { initTitle } from '../fx/title';
import { initFlash, pressureOpacity } from '../fx/flash';
import {
  LocalSettings,
  TEXT_SCALES,
  applySettings,
  defaultSettings,
  type Settings,
} from '../settings/settings';
import { pullSettings, pushSettings } from '../sync/settingsSync';
import type { ProfileApi } from '../settings/profileApi';

export interface CloudDeps {
  auth: AuthService;
  makeStore: (userId: string) => Store;
  profiles: ProfileApi;
}

export class App {
  private state: GameState;
  private gateTries = 0;
  private readonly saver: Autosaver;
  private session: CloudSession | null = null;
  private notice = '';
  /** Пошта, на яку надіслано код входу (другий крок) */
  private codeFor: string | null = null;
  private readonly localSettings = new LocalSettings();
  private settings: Settings = defaultSettings();
  private settingsAt = 0;
  private askResolve: ((pick: 'local' | 'cloud') => void) | null = null;

  constructor(
    private readonly root: HTMLElement,
    private readonly content: Content,
    private readonly store: Store,
    private readonly cloud: CloudDeps | null = null,
  ) {
    this.state = createInitialState(content.story.startScene);
    this.saver = new Autosaver({
      storyId: content.story.id,
      local: store,
      cloud: () => this.session?.store() ?? null,
      onStatus: (s) => {
        if (this.session?.user) this.session.setStatus(s);
      },
    });
  }

  private get story(): Content['story'] {
    return this.content.story;
  }

  async boot(): Promise<void> {
    this.loadSettings();
    document.title = this.story.title;
    this.root.innerHTML = shellHtml(this.story, { profile: CHROME.guest });
    const rec = await this.store.load(this.story.id);
    const raw = rec?.state;
    const sceneId =
      typeof raw === 'object' && raw !== null && 'scene' in raw
        ? String((raw as { scene: unknown }).scene)
        : this.story.startScene;
    await this.safeEnsure(sceneId);
    await this.safeEnsure(this.story.startScene);
    this.state = migrateState(raw, {
      startScene: this.story.startScene,
      isKnownScene: (id) => Boolean(this.content.scenes[id]),
    });
    this.bind();
    initEye();
    initDarkness(byId('view'));
    initTitle({
      title: this.story.title,
      awayTitle: this.story.fx.awayTitle,
      active: () =>
        this.state.gate === 2 && Boolean(this.state.notesSeen[this.story.fx.startAfterNote]),
      alreadyNoticed: () => this.state.awayNoticed,
      onNotice: () => {
        this.state = { ...this.state, awayNoticed: true };
        this.save();
        toast(this.story.fx.awayToast);
      },
    });
    initFlash({
      active: () => this.state.gate === 2 && this.state.view === 'story',
      pressure: () => this.state.pressure,
      calm: () => this.settings.calm,
    });
    window.addEventListener('pagehide', () => void this.saver.flush());
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) void this.saver.flush();
    });
    this.show();
    await this.startCloud();
  }

  /** Вхід необов'язковий: без ключів Neon гра працює як гість. */
  private async startCloud(): Promise<void> {
    if (!this.cloud) return;
    this.session = new CloudSession({
      auth: this.cloud.auth,
      makeStore: this.cloud.makeStore,
      local: this.store,
      storyId: this.story.id,
      migrate: () => ({
        startScene: this.story.startScene,
        isKnownScene: (id) => Boolean(this.content.scenes[id]),
      }),
      choose: (info) => this.askPlayer(info),
      apply: async (state) => {
        await this.safeEnsure(state.scene);
        this.state = state;
        this.show();
      },
      flushLocal: () => this.saver.flush(),
      afterLogin: (user) => this.syncSettings(user.id),
      onChange: () => this.refreshProfile(),
    });
    await this.session.start();
  }

  private askPlayer(info: AskInfo): Promise<'local' | 'cloud'> {
    byId('profile').innerHTML = renderAsk(info);
    byId('ovProfile').classList.add('on');
    return new Promise((resolve) => {
      this.askResolve = resolve;
    });
  }

  private refreshProfile(): void {
    const user = this.session?.user ?? null;
    const btn = document.getElementById('bProfile');
    if (btn) btn.textContent = user ? (user.name ?? user.email ?? CHROME.profile) : CHROME.guest;
    if (byId('ovProfile').classList.contains('on') && !this.askResolve) this.openProfile();
  }

  private openProfile(): void {
    byId('profile').innerHTML = renderProfile({
      cloudAvailable: this.cloud !== null,
      user: this.session?.user ?? null,
      status: this.session?.status ?? 'idle',
      notice: this.notice,
      codeFor: this.codeFor,
      settingsHtml: this.settingsHtml(),
    });
    byId('ovProfile').classList.add('on');
  }

  private prefersReduced(): boolean {
    try {
      return matchMedia('(prefers-reduced-motion: reduce)').matches;
    } catch {
      return false;
    }
  }

  private loadSettings(): void {
    const fallback = defaultSettings(this.prefersReduced());
    const saved = this.localSettings.load(fallback);
    this.settings = saved?.settings ?? fallback;
    this.settingsAt = saved?.updatedAt ?? 0;
    applySettings(this.settings, document.documentElement);
  }

  private paintPressure(): void {
    const v = pressureOpacity(this.state.pressure, this.settings.calm);
    byId('pressure').style.setProperty('--pressure', String(v));
  }

  private setSettings(next: Settings): void {
    this.settings = next;
    this.settingsAt = Date.now();
    applySettings(next, document.documentElement);
    this.localSettings.save({ settings: next, updatedAt: this.settingsAt });
    this.paintPressure();
    const user = this.session?.user;
    if (user && this.cloud) {
      void pushSettings(this.cloud.profiles, user.id, next)
        .then((at) => {
          this.settingsAt = at;
          this.localSettings.save({ settings: this.settings, updatedAt: at });
        })
        .catch(() => undefined);
    }
    if (!this.askResolve) this.openProfile();
  }

  /** Після входу зводить налаштування з профілем; збій не впливає на синхронізацію прогресу. */
  private async syncSettings(userId: string): Promise<void> {
    if (!this.cloud) return;
    const fallback = defaultSettings(this.prefersReduced());
    const local = this.localSettings.load(fallback);
    const res = await pullSettings(this.cloud.profiles, userId, local, fallback);
    if (!res) return;
    this.settings = res.settings;
    this.settingsAt = res.updatedAt;
    applySettings(res.settings, document.documentElement);
    this.localSettings.save(res);
    this.paintPressure();
  }

  private settingsHtml(): string {
    const sizes = TEXT_SCALES.map(
      (_, i) =>
        `<button data-size="${i}" aria-pressed="${this.settings.textScale === i}">${esc(CHROME.textSizes[i] ?? '')}</button>`,
    ).join('');
    return `<h3 class="chap">${esc(CHROME.settings)}</h3><p>${esc(CHROME.textSize)}</p><div class="sizes">${sizes}</div><label class="opt"><input type="checkbox" id="cCalm"${this.settings.calm ? ' checked' : ''}><span>${esc(CHROME.calm)}</span></label><p class="sub">${esc(CHROME.calmHint)}</p>`;
  }

  private async onProfileClick(e: Event): Promise<void> {
    const el = e.target as Element;
    const pick = el.closest<HTMLElement>('[data-pick]');
    if (pick && this.askResolve) {
      const done = this.askResolve;
      this.askResolve = null;
      byId('ovProfile').classList.remove('on');
      done(pick.dataset.pick === 'local' ? 'local' : 'cloud');
      return;
    }
    const size = el.closest<HTMLElement>('[data-size]');
    if (size) return this.setSettings({ ...this.settings, textScale: Number(size.dataset.size) });
    const act = el.closest<HTMLElement>('[data-act]')?.dataset.act;
    if (act === 'close') return byId('ovProfile').classList.remove('on');
    try {
      if (act === 'google') await this.cloud?.auth.signInGoogle();
      else if (act === 'signout') await this.session?.signOut();
      else if (act === 'retry') await this.session?.retry();
    } catch {
      this.notice = CHROME.authFail;
      this.openProfile();
    }
  }

  /** Вхід листом у два кроки: пошта → код із листа. */
  private async onEmailSubmit(e: Event): Promise<void> {
    e.preventDefault();
    const auth = this.cloud?.auth;
    if (!auth) return;
    if (this.codeFor === null) {
      const email = byId<HTMLInputElement>('iEmail').value.trim();
      if (!/^\S+@\S+\.\S+$/.test(email)) this.notice = CHROME.emailBad;
      else
        try {
          await auth.sendEmailCode(email);
          this.codeFor = email;
          this.notice = CHROME.emailSent;
        } catch {
          this.notice = CHROME.authFail;
        }
    } else {
      const code = byId<HTMLInputElement>('iOtp').value.trim();
      if (!code) this.notice = CHROME.codeBad;
      else
        try {
          await auth.verifyEmailCode(this.codeFor, code);
          this.codeFor = null;
          this.notice = '';
          return; // подальше оновлення профілю зробить CloudSession
        } catch {
          this.notice = CHROME.codeWrong;
        }
    }
    this.openProfile();
  }

  private async safeEnsure(sceneId: string): Promise<void> {
    try {
      await ensureScene(this.content, sceneId);
    } catch {
      /* невідомі сцени відсіює migrateState */
    }
  }

  private save(): void {
    this.saver.schedule(this.state);
  }

  private ctx(): Ctx {
    return { content: this.content, state: this.state };
  }

  private show(): void {
    const s = this.state;
    byId('vGate').hidden = s.gate !== 0;
    byId('vCover').hidden = s.gate !== 1;
    byId('vApp').hidden = s.gate !== 2;
    this.paintPressure();
    if (s.gate === 2) this.render();
    this.save();
  }

  private render(): void {
    byId('tabs').innerHTML = renderTabs(this.ctx());
    byId('view').innerHTML = renderView(this.ctx());
    this.paintPressure();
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
      `<div class="num">${esc(note.num)} · <span id="clueCount">${esc(uiText(this.content, 'noteCount', { found: got, total: mine.length }))}</span></div><p class="how">${esc(uiText(this.content, 'noteHow'))}</p>${parts}<span class="curse">${esc(uiText(this.content, 'noteCurse'))}</span>`;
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
      const g = this.story.gate;
      if (isGateWord(value, g.accepted)) {
        this.state = { ...this.state, gate: 1 };
        this.show();
        return;
      }
      this.gateTries += 1;
      if (this.gateTries >= g.hintAfter) byId('gatePage').classList.add('reveal');
      byId('eCode').textContent = !value.trim()
        ? g.emptyMsg
        : this.gateTries >= g.hintAfter
          ? g.revealMsg
          : g.wrongMsg;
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
    document.getElementById('bProfile')?.addEventListener('click', () => {
      this.notice = '';
      this.codeFor = null;
      this.openProfile();
    });
    byId('profile').addEventListener('click', (e) => void this.onProfileClick(e));
    byId('profile').addEventListener('change', (e) => {
      const box = (e.target as Element).closest<HTMLInputElement>('#cCalm');
      if (box) this.setSettings({ ...this.settings, calm: box.checked });
    });
    byId('profile').addEventListener('submit', (e) => void this.onEmailSubmit(e));
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        this.closeNote();
        if (!this.askResolve) byId('ovProfile').classList.remove('on');
      }
    });
    byId('bReset').onclick = () => {
      this.state = { ...createInitialState(this.story.startScene), gate: 2 };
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
        out.state = { ...out.state, vision: emptyVision(out.state.vision.length) };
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
    byId('clueCount').textContent = uiText(this.content, 'noteCount', {
      found: r.found,
      total: r.total,
    });
    toast(uiText(this.content, 'clueToast', { label: r.label }));
    this.save();
  }
}

export { chapterOf };
