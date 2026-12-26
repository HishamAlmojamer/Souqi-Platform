export type AppFontLanguage = 'ar' | 'en' | 'zh' | 'fr';

/**
 * Native font families. Web loads the same families through Google Fonts in
 * src/app/+html.tsx and switches between Cairo/Inter with the `dir` attribute.
 */
export const fontFamilies = {
  ar: {
    regular: 'Cairo_400Regular',
    medium: 'Cairo_500Medium',
    semiBold: 'Cairo_600SemiBold',
    bold: 'Cairo_700Bold',
  },
  en: {
    regular: 'Inter_400Regular',
    medium: 'Inter_500Medium',
    semiBold: 'Inter_600SemiBold',
    bold: 'Inter_700Bold',
  },
} as const;

/** Default font set used by existing styles (Arabic-first UI). */
export const fonts = fontFamilies.ar;

type FontWeightKey = keyof typeof fontFamilies.ar;
const familyToWeight = new Map<string, FontWeightKey>(
  Object.keys(fontFamilies.ar).map((weight) => [fontFamilies.ar[weight as FontWeightKey], weight as FontWeightKey]),
);

/** Swap Arabic/Inter families on native based on the active UI language. */
export function resolveFontFamily(family: string | undefined, language: AppFontLanguage) {
  if (!family) return undefined;
  const weight = familyToWeight.get(family);
  if (!weight) return family;
  return language === 'ar' ? fontFamilies.ar[weight] : fontFamilies.en[weight];
}

const rtl = { writingDirection: 'rtl' as const };

export const typeScale = {
  display: {
    ...rtl,
    fontFamily: fonts.bold,
    fontSize: 56,
    lineHeight: 60,
    letterSpacing: -0.8,
  },
  displayMedium: {
    ...rtl,
    fontFamily: fonts.bold,
    fontSize: 46,
    lineHeight: 51,
    letterSpacing: -0.6,
  },
  displaySmall: {
    ...rtl,
    fontFamily: fonts.bold,
    fontSize: 37,
    lineHeight: 45,
    letterSpacing: -0.4,
  },
  heading: {
    ...rtl,
    fontFamily: fonts.semiBold,
    fontSize: 30,
    lineHeight: 40,
    letterSpacing: -0.2,
  },
  headingSmall: {
    ...rtl,
    fontFamily: fonts.semiBold,
    fontSize: 22,
    lineHeight: 31,
    letterSpacing: -0.1,
  },
  body: {
    ...rtl,
    fontFamily: fonts.medium,
    fontSize: 15,
    lineHeight: 26,
  },
  bodySmall: {
    ...rtl,
    fontFamily: fonts.medium,
    fontSize: 13,
    lineHeight: 23,
  },
  label: {
    ...rtl,
    fontFamily: fonts.semiBold,
    fontSize: 12,
    lineHeight: 18,
    letterSpacing: 0.2,
  },
  eyebrow: {
    ...rtl,
    fontFamily: fonts.semiBold,
    fontSize: 11,
    lineHeight: 16,
    letterSpacing: 1.4,
  },
  caption: {
    ...rtl,
    fontFamily: fonts.regular,
    fontSize: 10,
    lineHeight: 16,
  },
  numeric: {
    fontFamily: fonts.semiBold,
    letterSpacing: 1.2,
    fontVariant: ['tabular-nums'] as ('tabular-nums')[],
  },
};

export const typography = typeScale;
