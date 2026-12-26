import { useMemo, type ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { Text } from '@/components/b2b/rn';
import { radii, spacing, type ThemeColors } from '../palette';
import { fonts } from '../typography';
import { useTheme } from '@/state/ThemeContext';
import { Button } from './Button';

export type EmptyStateProps = {
  title: string;
  body?: string;
  icon?: ReactNode;
  actionLabel?: string;
  onAction?: () => void;
  style?: StyleProp<ViewStyle>;
};

/** Helpful empty view with an optional single next action. */
export function EmptyState({ title, body, icon, actionLabel, onAction, style }: EmptyStateProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  return (
    <View accessible accessibilityRole="text" style={[styles.wrap, style]}>
      <View style={styles.icon}>{icon ?? <Text style={styles.iconGlyph}>◇</Text>}</View>
      <Text style={styles.title}>{title}</Text>
      {body ? <Text style={styles.body}>{body}</Text> : null}
      {actionLabel && onAction ? <Button label={actionLabel} onPress={onAction} variant="secondary" compact /> : null}
    </View>
  );
}

function makeStyles(colors: ThemeColors) {
  return StyleSheet.create({
    wrap: {
      alignItems: 'center',
      justifyContent: 'center',
      gap: spacing.sm,
      padding: spacing.xl,
      borderRadius: radii.lg,
      backgroundColor: colors.cardBg,
      borderWidth: 1,
      borderColor: colors.cardBorder,
    },
    icon: {
      minWidth: 48,
      minHeight: 48,
      borderRadius: radii.pill,
      backgroundColor: colors.accentSoft,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: spacing.xs,
    },
    iconGlyph: { fontFamily: fonts.semiBold, fontSize: 22, color: colors.accentDark },
    title: { fontFamily: fonts.semiBold, fontSize: 15, color: colors.textHeading, textAlign: 'center', writingDirection: 'rtl' },
    body: { fontFamily: fonts.regular, fontSize: 12, lineHeight: 19, color: colors.textSecondary, textAlign: 'center', writingDirection: 'rtl' },
  });
}
