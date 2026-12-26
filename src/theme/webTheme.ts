import { darkTokenCss, lightTokenCss } from './tokens';

const THEME_KEY = 'safeer.theme.mode.v2';
const STYLE_ID = 'safeer-theme-tokens';

/**
 * Expo Router's `web.output: "single"` uses its own HTML shell and ignores
 * app/+html.tsx. Inject the same generated token CSS at runtime so the web app
 * gets the light/dark custom properties from the canonical token file.
 */
export function injectWebTheme() {
  if (typeof document === 'undefined') return;

  // Mirror the pre-hydration boot step from +html.tsx so there is no light flash.
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === 'dark') {
      document.documentElement.dataset.theme = 'dark';
      document.documentElement.style.colorScheme = 'dark';
    }
  } catch {
    // Storage may be unavailable (private mode); fall back to light tokens.
  }

  if (document.getElementById(STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = `${lightTokenCss}\n${darkTokenCss}`;
  document.head.appendChild(style);
}
