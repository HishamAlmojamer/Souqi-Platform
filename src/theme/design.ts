/**
 * Safeer design system primitives.
 *
 * These tokens are the shared source for spacing, radii, shadows, typography
 * scale and motion durations. Color tokens live in `./tokens.ts` and are
 * re-exported here so screens can import everything from one place.
 */

import { themeTokens, withAlpha, type ThemeMode, type ThemeTokens } from './tokens';

export type { ThemeMode, ThemeTokens };
export { themeTokens, withAlpha };

/** 4px grid used across web and native. */
export const spacing = {
  none: 0,
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  xxxl: 48,
} as const;

/** Corner radii: compact controls, cards and pills. */
export const radii = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  pill: 999,
} as const;

/** Minimum accessible touch target (WCAG 2.5.8 / platform guidance). */
export const minTouchTarget = 44;

export type ShadowToken = {
  shadowColor: string;
  shadowOffset: { width: number; height: number };
  shadowOpacity: number;
  shadowRadius: number;
  elevation: number;
};

function shadow(color: string, height: number, opacity: number, radius: number, elevation: number): ShadowToken {
  return {
    shadowColor: color,
    shadowOffset: { width: 0, height },
    shadowOpacity: opacity,
    shadowRadius: radius,
    elevation,
  };
}

/** Elevation tokens derived from the active theme. */
export function shadowsFor(tokens: ThemeTokens) {
  return {
    none: shadow(tokens.textHeading, 0, 0, 0, 0),
    xs: shadow(tokens.textHeading, 1, 0.04, 2, 1),
    soft: shadow(tokens.textHeading, 1, 0.06, 3, 1),
    medium: shadow(tokens.textHeading, 6, 0.08, 16, 3),
    accent: shadow(tokens.accent, 4, 0.14, 12, 3),
  };
}

export const shadows = shadowsFor(themeTokens.light);

/** Typography scale. Cairo for Arabic/RTL, Inter for Latin/LTR. */
export const fontSizes = {
  caption: 10,
  eyebrow: 11,
  label: 12,
  bodySmall: 13,
  body: 14,
  subtitle: 16,
  title: 20,
  heading: 24,
  display: 32,
} as const;

export const lineHeights = {
  caption: 16,
  eyebrow: 16,
  label: 18,
  bodySmall: 20,
  body: 24,
  subtitle: 24,
  title: 28,
  heading: 32,
  display: 40,
} as const;

/** Calm, short motion durations used by the design system. */
export const durations = {
  instant: 100,
  fast: 180,
  normal: 240,
  slow: 300,
} as const;

/** Delay between items in staggered lists and card grids. */
export const staggerStep = 45;

/** Named easing curves mirrored by the native and web motion layers. */
export const easing = {
  standard: [0.22, 1, 0.36, 1],
  entrance: [0.16, 1, 0.3, 1],
  press: [0.4, 0, 0.2, 1],
} as const;

/** Standard opacity/emphasis levels. */
export const emphasis = {
  disabled: 0.48,
  secondary: 0.72,
  hover: 0.96,
  pressed: 0.9,
} as const;

export const layout = {
  contentMaxWidth: 1180,
  formMaxWidth: 560,
  gutter: spacing.lg,
} as const;

export function semanticColorPair(tokens: ThemeTokens) {
  return {
    primary: [tokens.accent, tokens.accentContrast] as const,
    success: [tokens.successBg, tokens.successText] as const,
    warning: [tokens.warningBg, tokens.warningText] as const,
    danger: [tokens.dangerBg, tokens.dangerText] as const,
    info: [tokens.infoBg, tokens.infoText] as const,
    neutral: [tokens.section, tokens.textSecondary] as const,
  };
}

/** CSS alpha helper for borders/focus rings derived from theme colors. */
export const alpha = withAlpha;
