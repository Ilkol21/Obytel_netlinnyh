import type { GameState } from '../types';
import type { Store } from '../store/store';
import type { AuthService, AuthUser } from '../auth/auth';
import type { MigrateOptions } from '../engine/state';
import type { SyncStatus } from '../store/autosave';
import { reconcile, type AskInfo } from './reconcile';

export interface SessionDeps {
  auth: AuthService;
  makeStore: (userId: string) => Store;
  local: Store;
  storyId: string;
  migrate: () => MigrateOptions;
  /** Питає гравця, яке з двох збережень залишити */
  choose: (info: AskInfo) => Promise<'local' | 'cloud'>;
  /** Застосовує стан із акаунта в запущеній грі */
  apply: (state: GameState) => Promise<void>;
  /** Дописує на диск усе, що ще в черзі автозбереження, перед злиттям */
  flushLocal: () => Promise<void>;
  /** Після успішного входу (налаштування тощо); його збій не впливає на синхронізацію прогресу */
  afterLogin?: (user: AuthUser) => Promise<void>;
  onChange: () => void;
}

/**
 * Хмарна сесія: вхід → злиття прогресу → автозбереження в акаунт.
 * Хмарне сховище віддається автозбереженню лише ПІСЛЯ успішного злиття,
 * щоб свіжий гостьовий стан ніколи не затер прогрес в акаунті.
 */
export class CloudSession {
  user: AuthUser | null = null;
  status: SyncStatus = 'idle';
  private cloud: Store | null = null;
  private unsubscribe: (() => void) | null = null;
  private busy: Promise<void> = Promise.resolve();

  constructor(private readonly d: SessionDeps) {}

  /** Хмарне сховище для Autosaver; null — гість або злиття ще не завершилось. */
  store(): Store | null {
    return this.cloud;
  }

  setStatus(s: SyncStatus): void {
    this.status = s;
    this.d.onChange();
  }

  async start(): Promise<void> {
    this.unsubscribe = this.d.auth.onChange((u) => void this.handle(u));
    await this.handle(await this.d.auth.current());
  }

  stop(): void {
    this.unsubscribe?.();
  }

  /** Повторити злиття після збою мережі. */
  async retry(): Promise<void> {
    const u = this.user;
    this.user = null;
    await this.handle(u);
  }

  async signOut(): Promise<void> {
    await this.d.auth.signOut();
    await this.handle(null);
  }

  private handle(u: AuthUser | null): Promise<void> {
    this.busy = this.busy.then(() => this.apply(u));
    return this.busy;
  }

  private async apply(u: AuthUser | null): Promise<void> {
    if (!u) {
      this.user = null;
      this.cloud = null;
      this.setStatus('idle');
      return;
    }
    if (this.user?.id === u.id && this.cloud) return; // повторні події сесії
    this.user = u;
    this.cloud = null;
    this.setStatus('saving');
    try {
      await this.d.flushLocal();
      const cloud = this.d.makeStore(u.id);
      const r = await reconcile({
        storyId: this.d.storyId,
        local: this.d.local,
        cloud,
        migrate: this.d.migrate(),
        choose: this.d.choose,
      });
      if (r.state) await this.d.apply(r.state);
      this.cloud = cloud;
      this.setStatus('saved');
    } catch {
      this.setStatus('offline');
      return;
    }
    try {
      await this.d.afterLogin?.(u);
    } catch {
      /* налаштування синхронізуються пізніше */
    }
  }
}
