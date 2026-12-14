import type { NeonClient } from './client';

export interface AuthUser {
  id: string;
  email?: string;
  name?: string;
}

/** Вхід необов'язковий: гра працює і без нього. */
export interface AuthService {
  current(): Promise<AuthUser | null>;
  /** Підписка на вхід/вихід; повертає функцію відписки. */
  onChange(cb: (user: AuthUser | null) => void): () => void;
  signInGoogle(): Promise<void>;
  /** Надсилає на пошту одноразовий код входу. */
  sendEmailCode(email: string): Promise<void>;
  /** Підтверджує код і входить. */
  verifyEmailCode(email: string, code: string): Promise<void>;
  signOut(): Promise<void>;
}

interface RawUser {
  id: string;
  email?: string | null;
  name?: string | null;
}

const toUser = (u: RawUser | null | undefined): AuthUser | null =>
  u ? { id: u.id, email: u.email ?? undefined, name: u.name || undefined } : null;

/** Neon Auth (Managed Better Auth) через @neon/neon-js. */
export class NeonAuth implements AuthService {
  private listeners = new Set<(user: AuthUser | null) => void>();

  constructor(private readonly client: NeonClient) {
    // Після OAuth-редіректу сторінка перезавантажується, тож важливо перевіряти й при поверненні на вкладку.
    if (typeof document !== 'undefined')
      document.addEventListener('visibilitychange', () => {
        if (!document.hidden) void this.refresh();
      });
  }

  async current(): Promise<AuthUser | null> {
    const { data } = await this.client.auth.getSession();
    return toUser(data?.user as RawUser | undefined);
  }

  onChange(cb: (user: AuthUser | null) => void): () => void {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  }

  private async refresh(): Promise<void> {
    let user: AuthUser | null;
    try {
      user = await this.current();
    } catch {
      return;
    }
    this.emit(user);
  }

  private emit(user: AuthUser | null): void {
    this.listeners.forEach((cb) => cb(user));
  }

  async signInGoogle(): Promise<void> {
    const { error } = await this.client.auth.signIn.social({
      provider: 'google',
      callbackURL: location.origin + location.pathname,
    });
    if (error) throw new Error(error.message);
  }

  async sendEmailCode(email: string): Promise<void> {
    const { error } = await this.client.auth.emailOtp.sendVerificationOtp({
      email,
      type: 'sign-in',
    });
    if (error) throw new Error(error.message);
  }

  async verifyEmailCode(email: string, code: string): Promise<void> {
    const { error } = await this.client.auth.signIn.emailOtp({ email, otp: code });
    if (error) throw new Error(error.message);
    await this.refresh();
  }

  async signOut(): Promise<void> {
    const { error } = await this.client.auth.signOut();
    if (error) throw new Error(error.message);
    this.emit(null);
  }
}
