import { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from '@/components/b2b/rn';
import { MotionPressable } from './motion';
import { radii, shadows, spacing, withAlpha, type ThemeColors, type ThemeMode } from './palette';
import { fonts } from './typography';
import { useLanguage } from '@/state/LanguageContext';
import { useTheme } from '@/state/ThemeContext';

type ThemeSwitchProps = { compact?: boolean };
type ThemeOption = { mode: ThemeMode; label: string; hint: string; icon: string };
const THEME_ORDER: ThemeMode[] = ['light', 'dark'];
const THEME_ICONS: Record<ThemeMode, string> = { light: '☀', dark: '☾' };

export function ThemeSwitch({ compact = false }: ThemeSwitchProps) {
  const { mode, setMode, colors } = useTheme();
  const { t, isRTL } = useLanguage();
  const [open, setOpen] = useState(false);
  const styles = useMemo(() => makeStyles(colors, isRTL), [colors, isRTL]);
  const options = useMemo<ThemeOption[]>(
    () => THEME_ORDER.map((item) => ({
      mode: item,
      label: item === 'dark' ? t('theme.dark') : t('theme.light'),
      hint: item === 'dark' ? t('theme.darkHint') : t('theme.lightHint'),
      icon: THEME_ICONS[item],
    })),
    [t],
  );
  const current = options.find((option) => option.mode === mode) ?? options[0];
  return (
    <View style={styles.wrap}>
      <MotionPressable
        accessibilityRole="button"
        accessibilityLabel={t('theme.menu')}
        accessibilityHint={t('theme.hint')}
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen((value) => !value)}
        style={[styles.button, compact && styles.buttonCompact, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}
        pressedStyle={{ backgroundColor: colors.surfaceAlt, opacity: 0.96 }}
        hoverStyle={{ backgroundColor: colors.surfaceAlt, borderColor: colors.accent }}
      >
        <View style={styles.iconWrap}><Text style={styles.icon}>{current.icon}</Text></View>
        {!compact ? <Text style={styles.label} numberOfLines={1}>{current.label}</Text> : null}
        <Text style={styles.chevron}>{open ? '▴' : '▾'}</Text>
      </MotionPressable>
      {open ? (
        <View accessibilityRole="radiogroup" style={[styles.menu, isRTL ? styles.menuRTL : styles.menuLTR]}>
          <Text style={styles.menuTitle}>{t('theme.menu')}</Text>
          {options.map((option) => {
            const active = option.mode === mode;
            return (
              <MotionPressable
                key={option.mode}
                accessibilityRole="radio"
                accessibilityLabel={option.label}
                accessibilityHint={option.hint}
                accessibilityState={{ checked: active }}
                onPress={() => { setMode(option.mode); setOpen(false); }}
                style={[styles.option, isRTL && styles.optionRTL, active && styles.optionActive]}
                pressedStyle={{ backgroundColor: colors.surfaceAlt }}
                hoverStyle={{ backgroundColor: colors.surfaceAlt }}
              >
                <View style={[styles.swatch, active && styles.swatchActive]}><Text style={[styles.swatchIcon, active && styles.swatchIconActive]}>{option.icon}</Text></View>
                <View style={styles.optionCopy}>
                  <Text style={[styles.optionText, active && styles.optionTextActive]} numberOfLines={1}>{option.label}</Text>
                  <Text style={styles.optionHint} numberOfLines={1}>{option.hint}</Text>
                </View>
                {active ? <Text style={styles.check}>✓</Text> : null}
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
    wrap: { position: 'relative', zIndex: 30 },
    button: { minHeight: 42, minWidth: 42, paddingHorizontal: spacing.md, borderWidth: 1, borderRadius: radii.sm, alignItems: 'center', justifyContent: 'center', gap: spacing.sm, backgroundColor: colors.surface, borderColor: colors.border },
    buttonCompact: { paddingHorizontal: spacing.sm, gap: 4 },
    iconWrap: { width: 24, height: 24, borderRadius: 12, borderWidth: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.accentSoft, borderColor: withAlpha(colors.accent, 0.25) },
    icon: { fontSize: 13, lineHeight: 16, fontFamily: fonts.semiBold, textAlign: 'center', color: colors.accent },
    label: { fontSize: 12, lineHeight: 16, fontFamily: fonts.semiBold, color: colors.text },
    chevron: { fontSize: 12, lineHeight: 16, fontFamily: fonts.medium, textAlign: 'center', color: colors.textMuted },
    menu: { position: 'absolute', top: 48, width: 240, padding: spacing.sm, gap: 4, borderWidth: 1, borderRadius: radii.lg, zIndex: 40, backgroundColor: colors.surface, borderColor: colors.border, ...shadows.soft },
    menuRTL: { insetInlineEnd: 0 } as any,
    menuLTR: { insetInlineStart: 0 } as any,
    menuTitle: { fontFamily: fonts.semiBold, fontSize: 11, lineHeight: 16, paddingHorizontal: spacing.sm, paddingTop: 2, paddingBottom: 4, textAlign: isRTL ? 'right' : 'left', writingDirection: isRTL ? 'rtl' : 'ltr', color: colors.textMuted },
    option: { minHeight: 52, paddingHorizontal: spacing.sm, paddingVertical: 8, borderRadius: radii.sm, borderWidth: 1, borderColor: colors.transparent, flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
    optionRTL: { flexDirection: 'row-reverse' },
    optionActive: { backgroundColor: colors.accentSoft, borderColor: withAlpha(colors.accent, 0.35) },
    swatch: { width: 28, height: 28, borderRadius: 8, borderWidth: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surfaceAlt, borderColor: colors.border },
    swatchActive: { backgroundColor: colors.accent, borderColor: colors.accent },
    swatchIcon: { color: colors.textSoft, fontSize: 13, fontFamily: fonts.semiBold },
    swatchIconActive: { color: colors.buttonPrimaryText },
    optionCopy: { flex: 1, alignItems: isRTL ? 'flex-end' : 'flex-start', gap: 1 },
    optionText: { fontFamily: fonts.semiBold, fontSize: 12, lineHeight: 17, textAlign: isRTL ? 'right' : 'left', writingDirection: isRTL ? 'rtl' : 'ltr', color: colors.text },
    optionTextActive: { fontFamily: fonts.bold, color: colors.accentDark },
    optionHint: { fontFamily: fonts.medium, fontSize: 10, lineHeight: 14, textAlign: isRTL ? 'right' : 'left', writingDirection: isRTL ? 'rtl' : 'ltr', color: colors.textMuted },
    check: { fontFamily: fonts.bold, fontSize: 14, lineHeight: 18, textAlign: 'center', color: colors.accent },
  });
}
