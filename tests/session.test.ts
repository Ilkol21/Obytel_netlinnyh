import { describe, expect, it } from 'vitest';
import { CloudSession } from '../src/sync/session';
import type { AuthService, AuthUser } from '../src/auth/auth';
import { NeonStore, type SaveRow, type SavesApi } from '../src/store/neonStore';
import { LocalStore } from '../src/store/localStore';
import { createInitialState } from '../src/engine/state';
import type { GameState } from '../src/types';
import { START } from './helpers';

const game = (n: number): GameState => ({
  ...createInitialState(START),
  gate: 2,
  cases: Array.from({ length: n }, (_, i) => `c${i}`),
});

class FakeAuth implements AuthService {
  user: AuthUser | null = null;
  cb: ((u: AuthUser | null) => void) | null = null;
  async current(): Promise<AuthUser | null> {
    return this.user;
  }
  onChange(cb: (u: AuthUser | null) => void): () => void {
    this.cb = cb;
    return () => (this.cb = null);
  }
  async signInGoogle(): Promise<void> {}
  async sendEmailCode(): Promise<void> {}
  async verifyEmailCode(): Promise<void> {}
  async signOut(): Promise<void> {
    this.user = null;
  }
}

class FakeApi implements SavesApi {
  rows = new Map<string, SaveRow>();
  fail = false;
  upserts = 0;
  clock = 2_000_000;
  async fetch(u: string, s: string): Promise<SaveRow | null> {
    if (this.fail) throw new Error('мережа');
    return this.rows.get(`${u}/${s}`) ?? null;
  }
  async upsert(u: string, s: string, state: GameState): Promise<SaveRow> {
    if (this.fail) throw new Error('мережа');
    this.upserts += 1;
    this.clock += 1000;
    const row = { state, updated_at: new Date(this.clock).toISOString() };
    this.rows.set(`${u}/${s}`, row);
    return row;
  }
  async remove(): Promise<void> {}
}

function setup() {
  const m = new Map<string, string>();
  const storage = {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k),
  } as unknown as Storage;
  const local = new LocalStore(() => storage);
  const api = new FakeApi();
  const auth = new FakeAuth();
  const applied: GameState[] = [];
  let changes = 0;
  const session = new CloudSession({
    auth,
    makeStore: (id) => new NeonStore(id, api),
    local,
    storyId: 's',
    migrate: () => ({ startScene: START }),
    choose: async () => 'cloud',
    apply: async (s) => void applied.push(s),
    flushLocal: async () => {},
    onChange: () => void (changes += 1),
  });
  return { api, auth, local, session, applied, changes: () => changes };
}
const alice: AuthUser = { id: 'alice', email: 'a@x.ua' };

describe('CloudSession', () => {
  it('гість: хмарного сховища немає', async () => {
    const { session } = setup();
    await session.start();
    expect(session.store()).toBeNull();
    expect(session.status).toBe('idle');
  });

  it('вхід переносить локальний прогрес і лише потім відкриває хмару для автозбереження', async () => {
    const { api, auth, local, session, applied } = setup();
    await local.save('s', game(2), 10);
    auth.user = alice;
    await session.start();
    expect(session.status).toBe('saved');
    expect(api.upserts).toBe(1);
    expect(session.store()).not.toBeNull();
    expect(applied).toHaveLength(1);
    expect(applied[0]?.cases).toHaveLength(2);
  });

  it('прогрес в акаунті застосовується до гри', async () => {
    const { api, auth, session, applied } = setup();
    api.rows.set('alice/s', { state: game(4), updated_at: new Date(1_000_000).toISOString() });
    auth.user = alice;
    await session.start();
    expect(applied[0]?.cases).toHaveLength(4);
  });

  it('збій мережі: хмара не відкривається, статус offline, повтор працює', async () => {
    const { api, auth, local, session } = setup();
    await local.save('s', game(2), 10);
    api.fail = true;
    auth.user = alice;
    await session.start();
    expect(session.status).toBe('offline');
    expect(session.store()).toBeNull();
    expect(api.upserts).toBe(0);
    api.fail = false;
    await session.retry();
    expect(session.status).toBe('saved');
    expect(session.store()).not.toBeNull();
  });

  it('повторна подія сесії того ж користувача не запускає друге злиття', async () => {
    const { api, auth, local, session } = setup();
    await local.save('s', game(1), 10);
    auth.user = alice;
    await session.start();
    auth.cb?.(alice);
    await session.retry().catch(() => undefined);
    expect(api.upserts).toBeGreaterThanOrEqual(1);
    const before = api.upserts;
    auth.cb?.(alice);
    await Promise.resolve();
    expect(api.upserts).toBe(before);
  });

  it('вихід повертає в режим гостя й закриває хмару', async () => {
    const { auth, session } = setup();
    auth.user = alice;
    await session.start();
    await session.signOut();
    expect(session.user).toBeNull();
    expect(session.store()).toBeNull();
    expect(session.status).toBe('idle');
  });
});
