import type { Content, UiKey } from '../types';

/** Рядок інтерфейсу з story.json; {name} замінюється значеннями з vars. */
export function t(
  content: Content,
  key: UiKey,
  vars: Record<string, string | number> = {},
): string {
  const raw = content.story.ui[key] ?? key;
  return raw.replace(/\{(\w+)\}/g, (m, name: string) => (name in vars ? String(vars[name]) : m));
}
