import { useMemo, type ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { Text } from '@/components/b2b/rn';
import { radii, spacing, withAlpha, type ThemeColors } from '../palette';
import { fonts } from '../typography';
import { useTheme } from '@/state/ThemeContext';

export type BadgeTone = 'neutral' | 'accent' | 'success' | 'warning' | 'danger' | 'info';

export type BadgeProps = {
  label: ReactNode;
  tone?: BadgeTone;
  small?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
};

/** Compact status label with AA-compliant foreground/background pairs. */
export function Badge({ label, tone = 'neutral', small = false, style, accessibilityLabel }: BadgeProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const toneStyle = {
    neutral: { view: styles.neutral, text: styles.neutralText },
    accent: { view: styles.accent, text: styles.accentText },
    success: { view: styles.success, text: styles.successText },
    warning: { view: styles.warning, text: styles.warningText },
    danger: { view: styles.danger, text: styles.dangerText },
    info: { view: styles.info, text: styles.infoText },
  }[tone];

  return (
    <View
      accessible
      accessibilityLabel={accessibilityLabel ?? (typeof label === 'string' ? label : undefined)}
      accessibilityRole="text"
      style={[styles.badge, small && styles.small, toneStyle.view, style]}
    >
      <Text style={[styles.label, small && styles.smallLabel, toneStyle.text]}>{label}</Text>
    </View>
  );
}

function makeStyles(colors: ThemeColors) {
  return StyleSheet.create({
    badge: {
      alignSelf: 'flex-start',
      borderWidth: 1,
      borderRadius: radii.pill,
      paddingHorizontal: spacing.md,
      paddingVertical: 5,
    },
    small: { paddingHorizontal: spacing.sm, paddingVertical: 3 },
    label: { fontFamily: fonts.semiBold, fontSize: 11, writingDirection: 'rtl' },
    smallLabel: { fontSize: 10 },
    neutral: { backgroundColor: colors.section, borderColor: colors.border },
    neutralText: { color: colors.textSecondary },
    accent: { backgroundColor: colors.accentSoft, borderColor: withAlpha(colors.accent, 0.24) },
    accentText: { color: colors.accentDark },
    success: { backgroundColor: colors.successBg, borderColor: withAlpha(colors.success, 0.2) },
    successText: { color: colors.successText },
    warning: { backgroundColor: colors.warningBg, borderColor: withAlpha(colors.warning, 0.22) },
    warningText: { color: colors.warningText },
    danger: { backgroundColor: colors.dangerBg, borderColor: withAlpha(colors.danger, 0.2) },
    dangerText: { color: colors.dangerText },
    info: { backgroundColor: colors.infoBg, borderColor: withAlpha(colors.info, 0.2) },
    infoText: { color: colors.infoText },
  });
}
