import { useMemo, type ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { Text } from '@/components/b2b/rn';
import { MotionPressable } from '../motion';
import { radii, shadows, spacing, type ThemeColors } from '../palette';
import { fonts } from '../typography';
import { useTheme } from '@/state/ThemeContext';

export type CardProps = {
  title?: string;
  subtitle?: string;
  children?: ReactNode;
  footer?: ReactNode;
  onPress?: () => void;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  contentStyle?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
};

/** Themed surface used by dashboards, lists and detail screens. */
export function Card({
  title,
  subtitle,
  children,
  footer,
  onPress,
  disabled = false,
  style,
  contentStyle,
  accessibilityLabel,
}: CardProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const inner = (
    <>
      {title ? <Text style={styles.title}>{title}</Text> : null}
      {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
      {children ? <View style={[styles.content, contentStyle]}>{children}</View> : null}
      {footer ? <View style={styles.footer}>{footer}</View> : null}
    </>
  );

  if (onPress) {
    return (
      <MotionPressable
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel ?? title}
        accessibilityState={{ disabled }}
        disabled={disabled}
        onPress={onPress}
        style={[styles.card, disabled && styles.disabled, style]}
        pressedStyle={styles.pressed}
        hoverStyle={styles.hover}
        glow={false}
      >
        {inner}
      </MotionPressable>
    );
  }

  return (
    <View accessible={accessibilityLabel ? true : undefined} accessibilityLabel={accessibilityLabel} style={[styles.card, style]}>
      {inner}
    </View>
  );
}

function makeStyles(colors: ThemeColors) {
  return StyleSheet.create({
    card: {
      backgroundColor: colors.cardBg,
      borderRadius: radii.lg,
      borderWidth: 1,
      borderColor: colors.cardBorder,
      padding: spacing.lg,
      gap: spacing.sm,
      ...shadows.soft,
    },
    title: { fontFamily: fonts.semiBold, fontSize: 15, color: colors.textHeading, writingDirection: 'rtl' },
    subtitle: { fontFamily: fonts.regular, fontSize: 12, color: colors.textSecondary, writingDirection: 'rtl' },
    content: { gap: spacing.sm },
    footer: {
      marginTop: spacing.xs,
      paddingTop: spacing.md,
      borderTopWidth: 1,
      borderTopColor: colors.border,
    },
    disabled: { opacity: 0.6 },
    hover: { borderColor: colors.accent },
    pressed: { opacity: 0.96 },
  });
}
