export const TITLE = 'Обитель нетлінних';
export const AWAY_TITLE = 'Розплата — не за горами';
const AWAY_NOTICE_MS = 4000;

/** Назва вкладки при відході; повертає true, якщо варто показати повідомлення про повернення. */
export function initTitle(opts: {
  active: () => boolean;
  alreadyNoticed: () => boolean;
  onNotice: () => void;
}): void {
  let hiddenAt = 0;
  document.addEventListener('visibilitychange', () => {
    if (!opts.active()) return;
    if (document.hidden) {
      hiddenAt = Date.now();
      document.title = AWAY_TITLE;
    } else {
      document.title = TITLE;
      if (Date.now() - hiddenAt > AWAY_NOTICE_MS && !opts.alreadyNoticed()) opts.onNotice();
    }
  });
}
