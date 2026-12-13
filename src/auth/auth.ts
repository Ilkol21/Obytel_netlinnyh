import type { SupabaseClient, User } from '@supabase/supabase-js';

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
  /** Лист із посиланням для входу (без пароля). */
  signInEmail(email: string): Promise<void>;
  signOut(): Promise<void>;
}

const toUser = (u: User | null | undefined): AuthUser | null =>
  u
    ? {
        id: u.id,
        email: u.email ?? undefined,
        name: (u.user_metadata?.full_name as string | undefined) ?? undefined,
      }
    : null;

export class SupabaseAuth implements AuthService {
  constructor(private readonly client: SupabaseClient) {}

  async current(): Promise<AuthUser | null> {
    const { data } = await this.client.auth.getSession();
    return toUser(data.session?.user);
  }

  onChange(cb: (user: AuthUser | null) => void): () => void {
    const { data } = this.client.auth.onAuthStateChange((_event, session) =>
      cb(toUser(session?.user)),
    );
    return () => data.subscription.unsubscribe();
  }

  async signInGoogle(): Promise<void> {
    const { error } = await this.client.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: location.origin + location.pathname },
    });
    if (error) throw new Error(error.message);
  }

  async signInEmail(email: string): Promise<void> {
    const { error } = await this.client.auth.signInWithOtp({
      email,
      options: { emailRedirectTo: location.origin + location.pathname },
    });
    if (error) throw new Error(error.message);
  }

  async signOut(): Promise<void> {
    const { error } = await this.client.auth.signOut();
    if (error) throw new Error(error.message);
  }
}
