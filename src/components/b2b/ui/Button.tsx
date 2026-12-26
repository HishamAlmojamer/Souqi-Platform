import { useMemo, type ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { LoadingDots, MotionPressable } from '../motion';
import { radii, spacing, withAlpha, type ThemeColors } from '../palette';
import { fonts } from '../typography';
import { Text } from '@/components/b2b/rn';
import { useTheme } from '@/state/ThemeContext';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';

export type ButtonProps = {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  disabled?: boolean;
  loading?: boolean;
  icon?: ReactNode;
  compact?: boolean;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
};

/**
 * Shared touch target (min 44px) with hover/press/disabled states and haptic-free
 * scale feedback. All colors come from the theme palette.
 */
export function Button({
  label,
  onPress,
  variant = 'primary',
  disabled = false,
  loading = false,
  icon,
  compact = false,
  accessibilityLabel,
  style,
}: ButtonProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const inactive = disabled || loading;

  const toneStyle = {
    primary: styles.primary,
    secondary: styles.secondary,
    ghost: styles.ghost,
    danger: styles.danger,
  }[variant];
  const toneText = {
    primary: styles.primaryText,
    secondary: styles.secondaryText,
    ghost: styles.ghostText,
    danger: styles.dangerText,
  }[variant];

  return (
    <MotionPressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: inactive, busy: loading }}
      disabled={inactive}
      onPress={onPress}
      style={[styles.base, compact && styles.compact, toneStyle, inactive && styles.disabled, style]}
      pressedStyle={styles.pressed}
      hoverStyle={styles.hover}
      glow={false}
      hapticsEnabled={false}
    >
      <View style={styles.content}>
        {loading ? (
          <LoadingDots color={variant === 'primary' ? colors.buttonPrimaryText : colors.accent} />
        ) : (
          <>
            {icon ? <View style={styles.icon}>{icon}</View> : null}
            <Text style={[styles.label, toneText]}>{label}</Text>
          </>
        )}
      </View>
    </MotionPressable>
  );
}

function makeStyles(colors: ThemeColors) {
  return StyleSheet.create({
    base: {
      minHeight: 44,
      borderRadius: radii.sm,
      paddingHorizontal: spacing.lg,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1,
      borderColor: colors.transparent,
    },
    compact: { minHeight: 38, paddingHorizontal: spacing.md },
    content: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm },
    icon: { width: 18, height: 18, alignItems: 'center', justifyContent: 'center' },
    label: { fontFamily: fonts.semiBold, fontSize: 13, textAlign: 'center' },
    primary: { backgroundColor: colors.buttonPrimaryBg, borderColor: colors.buttonPrimaryBg },
    primaryText: { color: colors.buttonPrimaryText },
    secondary: { backgroundColor: colors.accentSoft, borderColor: withAlpha(colors.accent, 0.2) },
    secondaryText: { color: colors.accentDark },
    ghost: { backgroundColor: colors.cardBg, borderColor: colors.border },
    ghostText: { color: colors.text },
    danger: { backgroundColor: colors.dangerBg, borderColor: withAlpha(colors.danger, 0.24) },
    dangerText: { color: colors.dangerText },
    hover: { opacity: 0.96 },
    pressed: { opacity: 0.9 },
    disabled: { opacity: 0.55 },
  });
}
