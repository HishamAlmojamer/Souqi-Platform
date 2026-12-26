import { useMemo, type ReactNode } from 'react';
import { ScrollView, StyleSheet, Text, View } from '@/components/b2b/rn';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ScreenEntrance } from '../motion';
import { radii, spacing, type ThemeColors } from '../palette';
import { fonts } from '../typography';
import { useTheme } from '@/state/ThemeContext';
import { Button } from './Button';

type Props = {
  title: string;
  subtitle?: string;
  step: number;
  steps: number;
  children: ReactNode;
  nextLabel?: string;
  backLabel?: string;
  onNext: () => void;
  onBack?: () => void;
  nextDisabled?: boolean;
  busy?: boolean;
};

/** Multi-step form shell with progress, Arabic copy and 44px controls. */
export function FormStepper({ title, subtitle, step, steps, children, nextLabel = 'التالي', backLabel = 'السابق', onNext, onBack, nextDisabled = false, busy = false }: Props) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <ScreenEntrance>
          <Text style={styles.title}>{title}</Text>
          {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
          <View accessibilityRole="progressbar" accessibilityValue={{ now: step + 1, min: 1, max: steps }} style={styles.progress}>
            {Array.from({ length: steps }, (_, i) => (
              <View key={i} style={[styles.progressSegment, i <= step ? styles.progressActive : undefined]} />
            ))}
          </View>
        </ScreenEntrance>
        <View style={styles.body}>{children}</View>
        <View style={styles.actions}>
          {onBack && step > 0 ? <Button label={backLabel} variant="ghost" onPress={onBack} /> : <View />}
          <Button label={nextLabel} onPress={onNext} disabled={nextDisabled} loading={busy} />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function makeStyles(colors: ThemeColors) {
  return StyleSheet.create({
    safe: { flex: 1, backgroundColor: colors.pageBg },
    content: { padding: spacing.xl, gap: spacing.lg, flexGrow: 1 },
    title: { fontFamily: fonts.bold, fontSize: 22, color: colors.textHeading, writingDirection: 'rtl' },
    subtitle: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 21, color: colors.textSecondary, writingDirection: 'rtl' },
    progress: { flexDirection: 'row', gap: spacing.xs, marginTop: spacing.sm },
    progressSegment: { flex: 1, height: 4, borderRadius: radii.pill, backgroundColor: colors.border },
    progressActive: { backgroundColor: colors.accent },
    body: { backgroundColor: colors.cardBg, borderRadius: radii.lg, borderWidth: 1, borderColor: colors.cardBorder, padding: spacing.lg, gap: spacing.md },
    actions: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.sm, marginTop: 'auto' },
  });
}
