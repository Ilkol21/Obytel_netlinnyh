import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { NeonAuth, type AuthUser } from '../src/auth/auth';
import type { NeonClient } from '../src/auth/client';

type Result = { error: { message: string } | null };

function fakeClient(opts: { user?: Record<string, unknown> | null; fail?: boolean } = {}) {
  const calls: string[] = [];
  let user = opts.user ?? null;
  const res = (name: string): Result => {
    calls.push(name);
    return opts.fail ? { error: { message: 'збій' } } : { error: null };
  };
  const client = {
    auth: {
      getSession: async () => ({ data: user ? { user } : null }),
      signIn: {
        social: async (a: { provider: string }) => res(`social:${a.provider}`),
        emailOtp: async (a: { email: string; otp: string }) => {
          const r = res(`otp:${a.email}:${a.otp}`);
          if (!r.error) user = { id: 'u1', email: a.email };
          return r;
        },
      },
      emailOtp: {
        sendVerificationOtp: async (a: { email: string; type: string }) =>
          res(`send:${a.email}:${a.type}`),
      },
      signOut: async () => {
        const r = res('signout');
        if (!r.error) user = null;
        return r;
      },
    },
  } as unknown as NeonClient;
  return { client, calls };
}

describe('NeonAuth', () => {
  it('current: користувач або null, порожні поля прибираються', async () => {
    const guest = new NeonAuth(fakeClient().client);
    expect(await guest.current()).toBeNull();
    const u = new NeonAuth(fakeClient({ user: { id: 'a', email: null, name: '' } }).client);
    expect(await u.current()).toEqual({ id: 'a', email: undefined, name: undefined });
  });

  it('код на пошту: надсилання з type=sign-in, потім вхід і сповіщення підписників', async () => {
    const { client, calls } = fakeClient();
    const auth = new NeonAuth(client);
    const seen: (AuthUser | null)[] = [];
    auth.onChange((u) => seen.push(u));
    await auth.sendEmailCode('a@x.ua');
    await auth.verifyEmailCode('a@x.ua', '123456');
    expect(calls).toEqual(['send:a@x.ua:sign-in', 'otp:a@x.ua:123456']);
    expect(seen.at(-1)?.id).toBe('u1');
  });

  it('Google: provider=google', async () => {
    const { client, calls } = fakeClient();
    // у Node немає location — підставляємо мінімум
    (globalThis as { location?: unknown }).location = { origin: 'https://x.app', pathname: '/' };
    await new NeonAuth(client).signInGoogle();
    expect(calls).toEqual(['social:google']);
  });

  it('вихід сповіщає null; помилки сервера стають винятками, відписка працює', async () => {
    const ok = fakeClient({ user: { id: 'a' } });
    const auth = new NeonAuth(ok.client);
    const seen: (AuthUser | null)[] = [];
    const off = auth.onChange((u) => seen.push(u));
    await auth.signOut();
    expect(seen).toEqual([null]);
    off();
    await auth.signOut();
    expect(seen).toHaveLength(1);

    const bad = new NeonAuth(fakeClient({ fail: true }).client);
    await expect(bad.sendEmailCode('a@x.ua')).rejects.toThrow('збій');
    await expect(bad.verifyEmailCode('a@x.ua', '1')).rejects.toThrow('збій');
    await expect(bad.signOut()).rejects.toThrow('збій');
  });
});

describe('міграції Neon', () => {
  const dir = join(__dirname, '..', 'neon', 'migrations');
  const sql = readdirSync(dir)
    .filter((f) => f.endsWith('.sql'))
    .map((f) => readFileSync(join(dir, f), 'utf8'))
    .join('\n')
    .replace(/^--.*$/gm, '');

  it('RLS спирається на auth.user_id() і ніде не на auth.uid()', () => {
    expect(sql).toContain('auth.user_id()');
    expect(sql).not.toMatch(/auth\.uid\(\)/);
  });

  it('ідентифікатор користувача — text, без посилань на auth.users', () => {
    expect(sql).toMatch(/user_id text not null/);
    expect(sql).toMatch(/id text primary key/);
    expect(sql).not.toMatch(/auth\.users/);
    expect(sql).not.toMatch(/\buuid\b/);
  });

  it('обидві таблиці під RLS, гранти лише для authenticated, політики на всі дії', () => {
    for (const t of ['profiles', 'saves']) {
      expect(sql).toContain(`alter table public.${t} enable row level security`);
      expect(sql).toContain(`on public.${t} to authenticated`);
      for (const op of ['select', 'insert', 'update', 'delete'])
        expect(sql).toContain(`create policy "${t}: ${op} own"`);
    }
    expect(sql).not.toMatch(/to anon\b|to anonymous|to public/i);
  });
});
