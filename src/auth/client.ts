import { createClient } from '@neon/neon-js';

export type NeonClient = ReturnType<typeof createClient>;

/**
 * Ключі — лише через .env. Без них хмара вимкнена, а гра працює як гість.
 * Достатньо VITE_NEON_DATABASE_URL (HTTPS-адреса без облікових даних і параметрів);
 * адреси Auth і Data API виводяться з неї. Для нестандартних налаштувань
 * можна задати обидві VITE_NEON_AUTH_URL та VITE_NEON_DATA_API_URL.
 */
export function createNeon(): NeonClient | null {
  const authUrl: string | undefined = import.meta.env.VITE_NEON_AUTH_URL;
  const dataApiUrl: string | undefined = import.meta.env.VITE_NEON_DATA_API_URL;
  if (authUrl && dataApiUrl) {
    return createClient({ auth: { url: authUrl }, dataApi: { url: dataApiUrl } });
  }
  const baseUrl: string | undefined = import.meta.env.VITE_NEON_DATABASE_URL;
  return baseUrl ? createClient(baseUrl) : null;
}
