/** Пляма світла за пальцем: без джерела світла маленька, з ним — велика. */
export const LIGHT_RADIUS = { bare: 48, candle: 130 };

export const lightRadius = (hasCandle: boolean): number =>
  hasCandle ? LIGHT_RADIUS.candle : LIGHT_RADIUS.bare;

export function initDarkness(root: HTMLElement): void {
  const move = (e: PointerEvent | TouchEvent): void => {
    const box = (e.target as Element | null)?.closest?.('#artBox') as HTMLElement | null;
    if (!box) return;
    const r = box.getBoundingClientRect();
    const p = 'touches' in e ? e.touches[0] : e;
    if (!p) return;
    box.style.setProperty('--lx', `${p.clientX - r.left}px`);
    box.style.setProperty('--ly', `${p.clientY - r.top}px`);
  };
  root.addEventListener('pointermove', move);
  root.addEventListener('pointerdown', move);
  root.addEventListener('touchmove', move, { passive: true });
}
