import type { GameState } from '../types';
import type { Store } from '../store/store';
import type { MigrateOptions } from '../engine/state';
import { parseSave, resolveSaves, ASK_DIFF, type ParsedSave } from '../store/merge';

export interface AskInfo {
  /** Яке з двох збережень новіше */
  newer: 'local' | 'cloud';
  local: ParsedSave;
  cloud: ParsedSave;
}

export interface ReconcileResult {
  /** Стан, з яким треба продовжити гру; null — збережень немає, лишаємо поточний. */
  state: GameState | null;
  /** Що сталося: для статусу й тестів */
  outcome: 'none' | 'uploaded-local' | 'took-cloud' | 'chose-local' | 'chose-cloud';
}

/**
 * Після входу переносить локальний прогрес в акаунт.
 * Новіший (updated_at) перемагає; при великій різниці в прогресі питаємо гравця (`choose`),
 * нічого не видаляючи без відповіді. Помилки хмари прокидаються до викликача.
 */
export async function reconcile(args: {
  storyId: string;
  local: Store;
  cloud: Store;
  migrate: MigrateOptions;
  choose: (info: AskInfo) => Promise<'local' | 'cloud'>;
  now?: () => number;
  askDiff?: number;
}): Promise<ReconcileResult> {
  const { storyId, local, cloud, migrate, choose } = args;
  const now = args.now ?? Date.now;
  const parsedLocal = parseSave(await local.load(storyId), migrate);
  const parsedCloud = parseSave(await cloud.load(storyId), migrate);
  const res = resolveSaves(parsedLocal, parsedCloud, args.askDiff ?? ASK_DIFF);

  const uploadLocal = async (s: ParsedSave): Promise<void> => {
    const rec = await cloud.save(storyId, s.state, s.updatedAt);
    await local.save(storyId, s.state, rec.updatedAt);
  };
  const takeCloud = async (s: ParsedSave): Promise<void> => {
    await local.save(storyId, s.state, s.updatedAt);
  };

  switch (res.action) {
    case 'none':
      return { state: null, outcome: 'none' };
    case 'use-local':
      await uploadLocal(res.local);
      return { state: res.local.state, outcome: 'uploaded-local' };
    case 'use-cloud':
      await takeCloud(res.cloud);
      return { state: res.cloud.state, outcome: 'took-cloud' };
    case 'ask': {
      const pick = await choose({ newer: res.newer, local: res.local, cloud: res.cloud });
      const chosen = pick === 'local' ? res.local : res.cloud;
      // Обране збереження стає найновішим і вивантажується в акаунт.
      const rec = await cloud.save(storyId, chosen.state, now());
      await local.save(storyId, chosen.state, rec.updatedAt);
      return { state: chosen.state, outcome: pick === 'local' ? 'chose-local' : 'chose-cloud' };
    }
  }
}
