import type { ProfileApi } from '../settings/profileApi';
import {
  mergeSettings,
  sanitizeSettings,
  type Settings,
  type StampedSettings,
} from '../settings/settings';

const toMs = (iso: string): number => {
  const ms = Date.parse(iso);
  return Number.isFinite(ms) ? ms : 0;
};

/**
 * Після входу зводить налаштування: новіші перемагають, порожній акаунт отримує локальні.
 * Повертає налаштування, які треба застосувати, і їхній час.
 */
export async function pullSettings(
  api: ProfileApi,
  userId: string,
  local: StampedSettings | null,
  fallback: Settings,
): Promise<StampedSettings | null> {
  const row = await api.fetch(userId);
  const hasCloud =
    row !== null &&
    typeof row.settings === 'object' &&
    row.settings !== null &&
    Object.keys(row.settings).length > 0;
  const cloud: StampedSettings | null = hasCloud
    ? { settings: sanitizeSettings(row.settings, fallback), updatedAt: toMs(row.updated_at) }
    : null;
  const m = mergeSettings(local, cloud);
  if (m.take === 'none') return null;
  if (m.take === 'cloud') return cloud;
  const saved = await api.save(userId, (local as StampedSettings).settings);
  return { settings: (local as StampedSettings).settings, updatedAt: toMs(saved.updated_at) };
}

/** Вивантаження після зміни налаштувань; повертає час, зафіксований сервером. */
export async function pushSettings(
  api: ProfileApi,
  userId: string,
  settings: Settings,
): Promise<number> {
  const saved = await api.save(userId, settings);
  return toMs(saved.updated_at);
}
