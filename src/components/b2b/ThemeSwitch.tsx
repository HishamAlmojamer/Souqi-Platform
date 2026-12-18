import { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from '@/components/b2b/rn';

import { MotionPressable } from './motion';
import {
  blackGoldColors,
  darkColors,
  lightColors,
  radii,
  shadows,
  spacing,
  withAlpha,
  type ThemeColors,
  type ThemeMode,
} from './palette';
import { fonts } from './typography';
import { useLanguage } from '@/state/LanguageContext';
import { useTheme } from '@/state/ThemeContext';

type ThemeSwitchProps = {
  compact?: boolean;
};

type ThemeOption = {
  mode: ThemeMode;
  label: string;
  hint: string;
  icon: string;
  background: string;
  accent: string;
};

const THEME_ORDER: ThemeMode[] = ['light', 'dark', 'blackGold'];

const THEME_ICONS: Record<ThemeMode, string> = {
  light: '☀',
  dark: '☾',
  blackGold: '◆',
};

const THEME_PALETTES: Record<ThemeMode, ThemeColors> = {
  light: lightColors,
  dark: darkColors,
  blackGold: blackGoldColors,
};

export function ThemeSwitch({ compact = false }: ThemeSwitchProps) {
  const { mode, setMode, colors } = useTheme();
  const { t, isRTL } = useLanguage();
  const [open, setOpen] = useState(false);
  const styles = useMemo(() => makeStyles(colors, isRTL), [colors, isRTL]);

  const options = useMemo<ThemeOption[]>(() => THEME_ORDER.map((item) => {
    const palette = THEME_PALETTES[item];
    return {
      mode: item,
      label: t(`theme.${item}`),
      hint: t(`theme.${item}Hint`),
      icon: THEME_ICONS[item],
      background: palette.pageBg,
      accent: palette.accent,
    };
  }), [t]);

  const current = options.find((option) => option.mode === mode) ?? options[0];

  return (
    <View style={styles.wrap}>
      <MotionPressable
        accessibilityRole="button"
        accessibilityLabel={t('theme.menu')}
        accessibilityHint={t('theme.hint')}
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen((value) => !value)}
        style={[
          styles.button,
          compact && styles.buttonCompact,
          {
            borderColor: colors.border,
            backgroundColor: colors.surface,
            flexDirection: isRTL ? 'row-reverse' : 'row',
          },
        ]}
        pressedStyle={{ backgroundColor: colors.surfaceAlt, opacity: 0.96 }}
        hoverStyle={{ backgroundColor: colors.surfaceAlt, borderColor: colors.accent }}
      >
        <View
          style={[
            styles.iconWrap,
            {
              backgroundColor: colors.accentSoft,
              borderColor: withAlpha(colors.accent, 0.35),
            },
          ]}
        >
          <Text style={[styles.icon, { color: colors.accentDark }]}>{current.icon}</Text>
        </View>
        {!compact ? (
          <Text style={[styles.label, { color: colors.textSoft }]} numberOfLines={1}>
            {current.label}
          </Text>
        ) : null}
        <Text style={[styles.chevron, { color: colors.textMuted }]}>{open ? '⌃' : '⌄'}</Text>
      </MotionPressable>

      {open ? (
        <View
          accessibilityRole="radiogroup"
          style={[
            styles.menu,
            isRTL ? styles.menuRTL : styles.menuLTR,
            {
              backgroundColor: colors.surface,
              borderColor: withAlpha(colors.accent, 0.35),
            },
          ]}
        >
          <Text style={[styles.menuTitle, { color: colors.textMuted }]}>{t('theme.menu')}</Text>
          {options.map((option) => {
            const active = option.mode === mode;
            return (
              <MotionPressable
                key={option.mode}
                accessibilityRole="radio"
                accessibilityLabel={option.label}
                accessibilityHint={option.hint}
                accessibilityState={{ checked: active }}
                onPress={() => {
                  setMode(option.mode);
                  setOpen(false);
                }}
                style={[
                  styles.option,
                  isRTL && styles.optionRTL,
                  active && {
                    backgroundColor: colors.accentSoft,
                    borderColor: withAlpha(colors.accent, 0.5),
                  },
                ]}
                pressedStyle={{ backgroundColor: colors.surfaceAlt }}
                hoverStyle={{ backgroundColor: colors.surfaceAlt }}
              >
                <View
                  style={[
                    styles.swatch,
                    {
                      backgroundColor: option.background,
                      borderColor: option.accent,
                    },
                  ]}
                >
                  <View style={[styles.swatchDot, { backgroundColor: option.accent }]} />
                </View>
                <View style={styles.optionCopy}>
                  <Text
                    style={[
                      styles.optionText,
                      { color: active ? colors.accentDark : colors.text },
                      active && styles.optionTextActive,
                    ]}
                    numberOfLines={1}
                  >
                    {option.label}
                  </Text>
                  <Text style={[styles.optionHint, { color: colors.textMuted }]} numberOfLines={1}>
                    {option.hint}
                  </Text>
                </View>
                {active ? (
                  <Text style={[styles.check, { color: colors.accentDark }]}>✓</Text>
                ) : null}
              </MotionPressable>
            );
          })}
        </View>
      ) : null}
    </View>
  );
}

function makeStyles(colors: ThemeColors, isRTL: boolean) {
  return StyleSheet.create({
    wrap: {
      position: 'relative',
      zIndex: 30,
    },
    button: {
      minHeight: 42,
      minWidth: 42,
      paddingHorizontal: spacing.md,
      borderWidth: 1,
      borderRadius: radii.sm,
      alignItems: 'center',
      justifyContent: 'center',
      gap: spacing.sm,
      backgroundColor: colors.surface,
      borderColor: colors.border,
    },
    buttonCompact: {
      paddingHorizontal: spacing.sm,
      gap: 4,
    },
    iconWrap: {
      width: 24,
      height: 24,
      borderRadius: 12,
      borderWidth: 1,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.surfaceAlt,
    },
    icon: {
      fontSize: 13,
      lineHeight: 16,
      fontFamily: fonts.semiBold,
      textAlign: 'center',
      color: colors.text,
    },
    label: {
      fontSize: 11,
      lineHeight: 16,
      fontFamily: fonts.semiBold,
      color: colors.textSoft,
    },
    chevron: {
      fontSize: 12,
      lineHeight: 16,
      fontFamily: fonts.medium,
      textAlign: 'center',
    },
    menu: {
      position: 'absolute',
      top: 48,
      width: 238,
      padding: spacing.sm,
      gap: 4,
      borderWidth: 1,
      borderRadius: radii.md,
      zIndex: 40,
      ...shadows.soft,
    },
    menuRTL: { right: 0 },
    menuLTR: { left: 0 },
    menuTitle: {
      fontFamily: fonts.semiBold,
      fontSize: 10,
      lineHeight: 15,
      paddingHorizontal: spacing.sm,
      paddingTop: 2,
      paddingBottom: 4,
      textAlign: isRTL ? 'right' : 'left',
      writingDirection: isRTL ? 'rtl' : 'ltr',
    },
    option: {
      minHeight: 50,
      paddingHorizontal: spacing.sm,
      paddingVertical: 6,
      borderRadius: radii.sm,
      borderWidth: 1,
      borderColor: 'transparent',
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
    },
    optionRTL: { flexDirection: 'row-reverse' },
    swatch: {
      width: 28,
      height: 28,
      borderRadius: 9,
      borderWidth: 1,
      alignItems: 'center',
      justifyContent: 'center',
    },
    swatchDot: {
      width: 8,
      height: 8,
      borderRadius: 4,
    },
    optionCopy: {
      flex: 1,
      alignItems: isRTL ? 'flex-end' : 'flex-start',
      gap: 1,
    },
    optionText: {
      fontFamily: fonts.semiBold,
      fontSize: 12,
      lineHeight: 17,
      textAlign: isRTL ? 'right' : 'left',
      writingDirection: isRTL ? 'rtl' : 'ltr',
    },
    optionTextActive: {
      fontFamily: fonts.bold,
    },
    optionHint: {
      fontFamily: fonts.medium,
      fontSize: 9,
      lineHeight: 13,
      textAlign: isRTL ? 'right' : 'left',
      writingDirection: isRTL ? 'rtl' : 'ltr',
    },
    check: {
      fontFamily: fonts.bold,
      fontSize: 13,
      lineHeight: 17,
      textAlign: 'center',
    },
  });
}
