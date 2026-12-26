import { useMemo, type ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type TextInputProps, type ViewStyle } from 'react-native';

import { Text, TextInput } from '@/components/b2b/rn';
import { radii, spacing, withAlpha, type ThemeColors } from '../palette';
import { fonts } from '../typography';
import { useTheme } from '@/state/ThemeContext';

export type InputProps = TextInputProps & {
  label?: string;
  error?: string | null;
  hint?: string;
  leading?: ReactNode;
  trailing?: ReactNode;
  required?: boolean;
  containerStyle?: StyleProp<ViewStyle>;
};

/** Labeled field with helper/error text, 44px touch target and RTL-aware affixes. */
export function Input({
  label,
  error,
  hint,
  leading,
  trailing,
  required = false,
  containerStyle,
  accessibilityLabel,
  accessibilityHint,
  editable = true,
  style,
  ...rest
}: InputProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const message = error || hint;

  return (
    <View style={[styles.field, containerStyle]}>
      {label ? (
        <Text style={styles.label}>
          {label}
          {required ? ' *' : ''}
        </Text>
      ) : null}
      <View style={[styles.control, error ? styles.controlError : undefined, !editable && styles.controlDisabled]}>
        {leading ? <View style={styles.leading}>{leading}</View> : null}
        <TextInput
          {...rest}
          editable={editable}
          accessibilityLabel={accessibilityLabel ?? label}
          accessibilityHint={accessibilityHint ?? message}
          accessibilityState={{ disabled: !editable }}
          style={[styles.input, style]}
        />
        {trailing ? <View style={styles.trailing}>{trailing}</View> : null}
      </View>
      {message ? (
        <Text
          accessibilityRole={error ? 'alert' : undefined}
          style={[styles.message, error ? styles.errorText : styles.hintText]}
        >
          {message}
        </Text>
      ) : null}
    </View>
  );
}

function makeStyles(colors: ThemeColors) {
  return StyleSheet.create({
    field: { gap: spacing.xs },
    label: { fontFamily: fonts.semiBold, fontSize: 12, color: colors.text },
    control: {
      minHeight: 44,
      flexDirection: 'row',
      alignItems: 'center',
      borderRadius: radii.sm,
      borderWidth: 1,
      borderColor: colors.inputBorder,
      backgroundColor: colors.inputBg,
      paddingHorizontal: spacing.md,
    },
    controlError: { borderColor: colors.danger, backgroundColor: withAlpha(colors.danger, 0.04) },
    controlDisabled: { backgroundColor: colors.section, borderColor: colors.border },
    input: {
      flex: 1,
      minHeight: 42,
      fontFamily: fonts.regular,
      fontSize: 14,
      color: colors.text,
      paddingVertical: 0,
    },
    leading: { paddingInlineEnd: spacing.sm, alignItems: 'center', justifyContent: 'center' },
    trailing: { paddingInlineStart: spacing.sm, alignItems: 'center', justifyContent: 'center' },
    message: { fontSize: 11, lineHeight: 17 },
    errorText: { color: colors.dangerText },
    hintText: { color: colors.textSecondary },
  });
}
