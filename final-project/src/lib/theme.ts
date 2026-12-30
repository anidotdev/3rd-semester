export type Theme = 'dark' | 'light';

const KEY = 'tw-theme';

export function currentTheme(): Theme {
  if (typeof document === 'undefined') return 'dark';
  return document.documentElement.dataset.theme === 'light' ? 'light' : 'dark';
}

export function toggleTheme(): void {
  const next: Theme = currentTheme() === 'light' ? 'dark' : 'light';
  document.documentElement.dataset.theme = next;
  try {
    localStorage.setItem(KEY, next);
  } catch {
    /* storage can be unavailable; the theme still applies for this session */
  }
  window.dispatchEvent(new CustomEvent('tw-theme', { detail: next }));
}