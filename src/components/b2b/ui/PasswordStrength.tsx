import { useMemo } from 'react';
import { StyleSheet, Text, View } from '@/components/b2b/rn';

import { radii, spacing, type ThemeColors } from '../palette';
import { fonts } from '../typography';
import { useTheme } from '@/state/ThemeContext';

const COMMON = new Set(['password', '123456789', 'qwerty123', 'password123', 'admin12345']);

export function passwordRules(value: string) {
  return {
    length: value.length >= 12,
    upper: /[A-Z]/.test(value),
    lower: /[a-z]/.test(value),
    digit: /\d/.test(value),
    symbol: /[^A-Za-z0-9]/.test(value),
    uncommon: value.length > 0 && !COMMON.has(value.toLowerCase()),
  };
}

export function passwordScore(value: string) {
  const rules = passwordRules(value);
  const passed = Object.values(rules).filter(Boolean).length;
  return { rules, score: passed, label: passed <= 2 ? 'ضعيفة' : passed <= 4 ? 'متوسطة' : 'قوية' };
}

/** Live password strength meter with clear Arabic rules. */
export function PasswordStrength({ value }: { value: string }) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const { rules, score, label } = useMemo(() => passwordScore(value), [value]);
  const tone = score <= 2 ? styles.weak : score <= 4 ? styles.medium : styles.strong;
  const items: [boolean, string][] = [
    [rules.length, '١٢ حرفًا على الأقل'],
    [rules.upper && rules.lower, 'حروف كبيرة وصغيرة'],
    [rules.digit, 'رقم واحد على الأقل'],
    [rules.symbol, 'رمز خاص'],
    [rules.uncommon, 'ليست كلمة مرور شائعة'],
  ];

  if (!value) return null;
  return (
    <View style={styles.wrap} accessibilityLiveRegion="polite">
      <View style={styles.headingRow}>
        <Text style={styles.label}>قوة كلمة المرور: {label}</Text>
        <View style={styles.bars}>
          {[0, 1, 2, 3].map((i) => (
            <View key={i} style={[styles.bar, i < Math.ceil(score / 2) && tone]} />
          ))}
        </View>
      </View>
      <View style={styles.rules}>
        {items.map(([ok, text]) => (
          <Text key={text} style={[styles.rule, ok ? styles.ruleOk : styles.rulePending]}>{ok ? '✓' : '•'} {text}</Text>
        ))}
      </View>
    </View>
  );
}

function makeStyles(colors: ThemeColors) {
  return StyleSheet.create({
    wrap: { gap: spacing.xs, paddingVertical: spacing.xs },
    headingRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    label: { fontFamily: fonts.semiBold, fontSize: 11, color: colors.textSecondary, writingDirection: 'rtl' },
    bars: { flexDirection: 'row', gap: 4 },
    bar: { width: 26, height: 4, borderRadius: radii.pill, backgroundColor: colors.border },
    weak: { backgroundColor: colors.danger },
    medium: { backgroundColor: colors.warning },
    strong: { backgroundColor: colors.success },
    rules: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, justifyContent: 'flex-start' },
    rule: { fontFamily: fonts.regular, fontSize: 10, writingDirection: 'rtl' },
    ruleOk: { color: colors.successText },
    rulePending: { color: colors.textDisabled },
  });
}
