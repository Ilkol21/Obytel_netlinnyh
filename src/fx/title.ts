const AWAY_NOTICE_MS = 4000;

/** Назва вкладки при відході; після довгої відсутності показуємо повідомлення. */
export function initTitle(opts: {
  title: string;
  awayTitle: string;
  active: () => boolean;
  alreadyNoticed: () => boolean;
  onNotice: () => void;
}): void {
  let hiddenAt = 0;
  document.addEventListener('visibilitychange', () => {
    if (!opts.active()) return;
    if (document.hidden) {
      hiddenAt = Date.now();
      document.title = opts.awayTitle;
    } else {
      document.title = opts.title;
      if (Date.now() - hiddenAt > AWAY_NOTICE_MS && !opts.alreadyNoticed()) opts.onNotice();
    }
  });
}
