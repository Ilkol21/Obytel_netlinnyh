/** Око в шапці стежить за курсором. */
export function initEye(): void {
  document.addEventListener('pointermove', (e) => {
    const pupil = document.getElementById('pupil');
    if (!pupil) return;
    const dx = Math.max(-5, Math.min(5, (e.clientX / innerWidth - 0.5) * 12));
    const dy = Math.max(-2, Math.min(2, (e.clientY / innerHeight - 0.5) * 6));
    pupil.setAttribute('cx', String(17 + dx));
    pupil.setAttribute('cy', String(10 + dy));
  });
}
