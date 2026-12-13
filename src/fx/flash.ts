/** Зрідка спалах червоного напису. Частішає з тиском антагоніста; у спокійному режимі його немає. */
export const flashChance = (pressure: number, calm = false): number =>
  calm ? 0 : Math.min(0.8, 0.35 + pressure * 0.1);

/** Затемнення країв екрана від тиску; у спокійному режимі вимкнено. */
export const pressureOpacity = (pressure: number, calm = false): number =>
  calm ? 0 : Math.min(0.7, pressure * 0.15);

export function initFlash(opts: {
  active: () => boolean;
  pressure: () => number;
  calm: () => boolean;
}): void {
  const el = document.getElementById('flash');
  setInterval(() => {
    if (!el || !opts.active()) return;
    if (Math.random() < flashChance(opts.pressure(), opts.calm())) {
      el.classList.add('on');
      setTimeout(() => el.classList.remove('on'), 180);
    }
  }, 12000);
}
