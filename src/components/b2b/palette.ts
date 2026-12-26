import {
  radii as designRadii,
  shadows as designShadows,
  shadowsFor,
  spacing as designSpacing,
  themeTokens,
  withAlpha as withTokenAlpha,
  type ThemeMode,
  type ThemeTokens,
} from '@/theme/design';

export type { ThemeMode } from '@/theme/tokens';
export { withAlpha } from '@/theme/tokens';

export type ThemeColors = {
  // Legacy keys kept for compatibility with existing screens.
  obsidian: string;
  obsidianSoft: string;
  obsidianDeep: string;
  gold: string;
  goldDeep: string;
  goldLight: string;
  stone: string;
  ink: string;
  inkSoft: string;
  green: string;
  greenDark: string;
  greenLight: string;
  cream: string;
  paper: string;
  line: string;
  muted: string;
  amber: string;
  amberLight: string;
  blue: string;
  blueLight: string;
  red: string;
  redLight: string;
  mint: string;
  highlight: string;
  clay: string;

  navy: string;
  navySoft: string;
  navyLight: string;
  navyLightest: string;
  navyAccent: string;
  navyHighlight: string;

  primary: string;
  primaryDark: string;
  primarySoft: string;
  accent: string;
  accentDark: string;
  accentActive: string;
  accentSoft: string;
  accentContrast: string;
  surface: string;
  surfaceAlt: string;
  page: string;
  section: string;
  text: string;
  textHeading: string;
  textSecondary: string;
  textSoft: string;
  textMuted: string;
  textDisabled: string;
  border: string;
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
  onDark: string;

  navyBackground: string;
  navyCard: string;
  navyBorder: string;

  // Semantic aliases used by screens.
  pageBg: string;
  heroBg: string;
  heroText: string;
  heroMuted: string;
  cardBg: string;
  cardBorder: string;
  inputBg: string;
  inputBorder: string;
  buttonPrimaryBg: string;
  buttonPrimaryText: string;
  buttonSecondaryBg: string;
  buttonSecondaryText: string;
  sheen: string;

  sidebarBg: string;
  sidebarText: string;
  sidebarMuted: string;
  sidebarHoverBg: string;
  sidebarActiveBg: string;
  sidebarActiveText: string;
  sidebarBorder: string;
  backdrop: string;
  shadowColor: string;
  scrollbarThumb: string;
  scrollbarThumbHover: string;
  transparent: string;
};

/** Map the canonical tokens onto the color names used throughout the app. */
function paletteFromTokens(t: ThemeTokens): ThemeColors {
  return {
    obsidian: t.sidebarBg,
    obsidianSoft: t.sidebarHoverBg,
    obsidianDeep: t.sidebarBg,
    gold: t.accent,
    goldDeep: t.accentHover,
    goldLight: t.accentSoft,
    stone: t.section,
    ink: t.textHeading,
    inkSoft: t.textPrimary,
    green: t.success,
    greenDark: t.success,
    greenLight: t.successBg,
    cream: t.page,
    paper: t.card,
    line: t.border,
    muted: t.textSecondary,
    amber: t.warning,
    amberLight: t.warningBg,
    blue: t.accent,
    blueLight: t.accentSoft,
    red: t.danger,
    redLight: t.dangerBg,
    mint: t.section,
    highlight: t.accentHover,
    clay: t.textSecondary,

    navy: t.textHeading,
    navySoft: t.textPrimary,
    navyLight: t.textSecondary,
    navyLightest: t.section,
    navyAccent: t.accent,
    navyHighlight: t.accentSoft,

    primary: t.card,
    primaryDark: t.page,
    primarySoft: t.section,
    accent: t.accent,
    accentDark: t.accentHover,
    accentActive: t.accentActive,
    accentSoft: t.accentSoft,
    accentContrast: t.accentContrast,
    surface: t.card,
    surfaceAlt: t.section,
    page: t.page,
    section: t.section,
    text: t.textPrimary,
    textHeading: t.textHeading,
    textSecondary: t.textSecondary,
    textSoft: t.textSecondary,
    textMuted: t.textSecondary,
    textDisabled: t.textDisabled,
    border: t.border,
    success: t.success,
    successBg: t.successBg,
    successText: t.successText,
    warning: t.warning,
    warningBg: t.warningBg,
    warningText: t.warningText,
    danger: t.danger,
    dangerBg: t.dangerBg,
    dangerText: t.dangerText,
    info: t.info,
    infoBg: t.infoBg,
    infoText: t.infoText,
    onDark: t.sidebarText,

    navyBackground: t.page,
    navyCard: t.card,
    navyBorder: t.border,

    pageBg: t.page,
    heroBg: t.section,
    heroText: t.textHeading,
    heroMuted: t.textSecondary,
    cardBg: t.card,
    cardBorder: t.border,
    inputBg: t.input,
    inputBorder: t.borderStrong,
    buttonPrimaryBg: t.accent,
    buttonPrimaryText: t.accentContrast,
    buttonSecondaryBg: t.card,
    buttonSecondaryText: t.accent,
    sheen: t.card,

    sidebarBg: t.sidebarBg,
    sidebarText: t.sidebarText,
    sidebarMuted: t.sidebarMuted,
    sidebarHoverBg: t.sidebarHoverBg,
    sidebarActiveBg: t.sidebarActiveBg,
    sidebarActiveText: t.sidebarActiveText,
    sidebarBorder: withTokenAlpha(t.textInverse, 0.06),
    backdrop: withTokenAlpha(t.sidebarBg, 0.45),
    shadowColor: t.textHeading,
    scrollbarThumb: t.scrollbarThumb,
    scrollbarThumbHover: t.scrollbarThumbHover,
    transparent: t.transparent,
  };
}

export const lightColors: ThemeColors = paletteFromTokens(themeTokens.light);
export const darkColors: ThemeColors = paletteFromTokens(themeTokens.dark);

export const themePalettes: Record<ThemeMode, ThemeColors> = {
  light: lightColors,
  dark: darkColors,
};

// Mutable singleton so existing `import { colors }` consumers see theme updates.
export const colors: ThemeColors = { ...lightColors };

let activeMode: ThemeMode = 'light';
export function getThemeMode() {
  return activeMode;
}

/** Re-exported design tokens for backward compatibility with existing screens. */
export const spacing = designSpacing;
export const radii = designRadii;
export const shadows = {
  ...designShadows,
  header: designShadows.soft,
  gold: designShadows.accent,
};

function applyShadowTokens(t: ThemeTokens) {
  const themed = shadowsFor(t);
  Object.assign(shadows, themed);
  shadows.header = themed.soft;
  shadows.gold = themed.accent;
}

export function applyThemeColors(mode: ThemeMode) {
  activeMode = mode;
  const next = themePalettes[mode];
  (Object.keys(next) as (keyof ThemeColors)[]).forEach((key) => {
    colors[key] = next[key];
  });
  applyShadowTokens(themeTokens[mode]);
}

export type GradientStops = [string, string, ...string[]];

function gradientsFromTokens(t: ThemeTokens): Record<string, GradientStops> {
  return {
    page: [t.page, t.section, t.section],
    hero: [t.sidebarBg, t.accentActive, t.accent],
    heroSoft: [t.page, t.section, t.accentSoft],
    card: [t.card, t.page],
    accent: [t.accent, t.accentHover],
    accentWarm: [t.accent, t.accentHover],
    cta: [t.sidebarBg, t.accentActive, t.accent],
    redSoft: [t.dangerBg, t.dangerBg],
  };
}

export const gradients: Record<ThemeMode, Record<string, GradientStops>> = {
  light: gradientsFromTokens(themeTokens.light),
  dark: gradientsFromTokens(themeTokens.dark),
};
