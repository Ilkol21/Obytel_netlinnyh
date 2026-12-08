let timer: ReturnType<typeof setTimeout> | undefined;

/** Тости мають pointer-events:none (див. .toast), щоб не перекривати кнопки. */
export function toast(message: string): void {
  let el = document.querySelector<HTMLElement>('.toast');
  if (!el) {
    el = document.createElement('div');
    el.className = 'toast';
    el.setAttribute('role', 'status');
    document.body.appendChild(el);
  }
  el.textContent = message;
  el.style.opacity = '1';
  clearTimeout(timer);
  timer = setTimeout(() => {
    if (el) el.style.opacity = '0';
  }, 2800);
}
