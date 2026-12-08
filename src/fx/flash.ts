/** Зрідка спалах червоного напису. Частішає з тиском Чорного Ангела. */
export const flashChance = (pressure: number): number => Math.min(0.8, 0.35 + pressure * 0.1);

export function initFlash(opts: { active: () => boolean; pressure: () => number }): void {
  const el = document.getElementById('flash');
  setInterval(() => {
    if (!el || !opts.active()) return;
    if (Math.random() < flashChance(opts.pressure())) {
      el.classList.add('on');
      setTimeout(() => el.classList.remove('on'), 180);
    }
  }, 12000);
}
