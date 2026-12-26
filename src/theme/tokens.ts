/**
 * Safeer design tokens — single source of truth for the Gold & Black identity.
 *
 * Change the accent in one place: `accent`, `accentHover`, `accentActive`,
 * `accentSoft` and `accentContrast` below. Both web CSS custom properties
 * (injected by src/app/+html.tsx) and the React Native palette are derived
 * from these values.
 */

export type ThemeMode = 'light' | 'dark';

export type ThemeTokens = {
  page: string;
  section: string;
  card: string;
  input: string;
  border: string;
  borderStrong: string;

  textPrimary: string;
  textSecondary: string;
  textDisabled: string;
  textHeading: string;
  textInverse: string;

  sidebarBg: string;
  sidebarText: string;
  sidebarMuted: string;
  sidebarHoverBg: string;
  sidebarActiveBg: string;
  sidebarActiveText: string;

  accent: string;
  accentHover: string;
  accentActive: string;
  accentSoft: string;
  accentContrast: string;

  success: string;
  successBg: string;
  successText: string;
  warning: string;
  warningBg: string;
  warningText: string;
  danger: string;
  dangerBg: string;
  dangerText: string;
  info: string;
  infoBg: string;
  infoText: string;

  scrollbarThumb: string;
  scrollbarThumbHover: string;
  transparent: string;
};

export const themeTokens: Record<ThemeMode, ThemeTokens> = {
  light: {
    // Premium Gold & Black (requested)
    page: '#F7F6F2',
    section: '#F1EEE8',
    card: '#FFFFFF',
    input: '#FFFFFF',
    border: '#EAE7DF',
    borderStrong: '#D8D1C2',

    textPrimary: '#202020',
    textSecondary: '#777777',
    textDisabled: '#A39E93',
    textHeading: '#171717',
    textInverse: '#FFFFFF',

    sidebarBg: '#171717',
    sidebarText: '#F7F6F2',
    sidebarMuted: '#CFC7B8',
    sidebarHoverBg: '#242424',
    sidebarActiveBg: '#2E2A22',
    sidebarActiveText: '#E5C77D',

    // Deep gold accent — meets WCAG AA for large text on white cards while
    // keeping the dark-on-gold primary button contrast above 4.5:1.
    accent: '#A47D2E',
    accentHover: '#8F6B24',
    accentActive: '#7A5B1E',
    accentSoft: '#FBF6EA',
    accentContrast: '#171717',

    success: '#25865A',
    successBg: '#EDF7F2',
    successText: '#1E6D49',
    warning: '#D99A35',
    warningBg: '#FBF4E8',
    warningText: '#8A5B12',
    danger: '#C64D4D',
    dangerBg: '#FBEFEF',
    dangerText: '#A83E3E',
    info: '#A47D2E',
    infoBg: '#FBF6EA',
    infoText: '#8A6722',

    scrollbarThumb: '#D8D1C2',
    scrollbarThumbHover: '#A47D2E',
    transparent: 'transparent',
  },
  dark: {
    page: '#171717',
    section: '#1D1D1D',
    card: '#242424',
    input: '#1F1F1F',
    border: '#3A342B',
    borderStrong: '#5A4D36',

    textPrimary: '#F3F1EC',
    textSecondary: '#C9C2B6',
    textDisabled: '#8E887F',
    textHeading: '#FAF8F4',
    textInverse: '#171717',

    sidebarBg: '#121212',
    sidebarText: '#F3F1EC',
    sidebarMuted: '#B8AEA0',
    sidebarHoverBg: '#242424',
    sidebarActiveBg: '#332B1D',
    sidebarActiveText: '#E5C77D',

    accent: '#C9A34D',
    accentHover: '#E5C77D',
    accentActive: '#A47D2E',
    accentSoft: '#2D261A',
    accentContrast: '#171717',

    success: '#4FA882',
    successBg: '#1B2A24',
    successText: '#7DCCA8',
    warning: '#E0AE57',
    warningBg: '#2D2618',
    warningText: '#F0CA7A',
    danger: '#D96A6A',
    dangerBg: '#2E1D1D',
    dangerText: '#F09A9A',
    info: '#E5C77D',
    infoBg: '#2D261A',
    infoText: '#E5C77D',

    scrollbarThumb: '#4A4338',
    scrollbarThumbHover: '#C9A34D',
    transparent: 'transparent',
  },
};

export function withAlpha(hex: string, alpha: number) {
  const value = hex.replace('#', '');
  const full = value.length === 3 ? value.split('').map((char) => char + char).join('') : value;
  const r = Number.parseInt(full.slice(0, 2), 16);
  const g = Number.parseInt(full.slice(2, 4), 16);
  const b = Number.parseInt(full.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/** CSS custom properties consumed by src/theme.css. */
export function tokenDeclarations(t: ThemeTokens): string {
  return [
    `--color-bg-page:${t.page}`,
    `--color-bg-section:${t.section}`,
    `--color-bg-card:${t.card}`,
    `--color-bg-input:${t.input}`,
    `--color-border:${t.border}`,
    `--color-border-strong:${t.borderStrong}`,

    `--color-text-primary:${t.textPrimary}`,
    `--color-text-secondary:${t.textSecondary}`,
    `--color-text-disabled:${t.textDisabled}`,
    `--color-text-heading:${t.textHeading}`,
    `--color-text-inverse:${t.textInverse}`,

    `--color-sidebar-bg:${t.sidebarBg}`,
    `--color-sidebar-text:${t.sidebarText}`,
    `--color-sidebar-muted:${t.sidebarMuted}`,
    `--color-sidebar-hover-bg:${t.sidebarHoverBg}`,
    `--color-sidebar-active-bg:${t.sidebarActiveBg}`,
    `--color-sidebar-active-text:${t.sidebarActiveText}`,
    `--color-sidebar-border:${withAlpha(t.accent, 0.18)}`,

    `--color-accent:${t.accent}`,
    `--color-accent-hover:${t.accentHover}`,
    `--color-accent-active:${t.accentActive}`,
    `--color-accent-soft:${t.accentSoft}`,
    `--color-accent-active-soft:${withAlpha(t.accent, 0.16)}`,
    `--color-accent-contrast:${t.accentContrast}`,

    `--color-success:${t.success}`,
    `--color-success-bg:${t.successBg}`,
    `--color-success-text:${t.successText}`,
    `--color-success-border:${withAlpha(t.success, 0.18)}`,
    `--color-warning:${t.warning}`,
    `--color-warning-bg:${t.warningBg}`,
    `--color-warning-text:${t.warningText}`,
    `--color-warning-border:${withAlpha(t.warning, 0.18)}`,
    `--color-danger:${t.danger}`,
    `--color-danger-bg:${t.dangerBg}`,
    `--color-danger-text:${t.dangerText}`,
    `--color-danger-border:${withAlpha(t.danger, 0.18)}`,
    `--color-info:${t.info}`,
    `--color-info-bg:${t.infoBg}`,
    `--color-info-text:${t.infoText}`,
    `--color-info-border:${withAlpha(t.info, 0.18)}`,

    `--color-row-hover:${withAlpha(t.section, 0.65)}`,
    `--color-backdrop:${withAlpha(t.sidebarBg, 0.45)}`,
    `--color-scrollbar-thumb:${t.scrollbarThumb}`,
    `--color-scrollbar-thumb-hover:${t.scrollbarThumbHover}`,
    `--color-transparent:${t.transparent}`,

    `--shadow-xs:0 1px 2px ${withAlpha(t.textHeading, 0.04)}`,
    `--shadow-sm:0 2px 8px ${withAlpha(t.textHeading, 0.06)}, 0 1px 2px ${withAlpha(t.textHeading, 0.03)}`,
    `--shadow-md:0 10px 28px ${withAlpha(t.textHeading, 0.08)}`,
    `--focus-ring:0 0 0 3px ${withAlpha(t.accent, 0.2)}`,
    `--focus-ring-color:${t.accent}`,
  ].join(';');
}

export const lightTokenCss = `:root{${tokenDeclarations(themeTokens.light)}}`;
export const darkTokenCss = `[data-theme="dark"]{${tokenDeclarations(themeTokens.dark)}}`;
