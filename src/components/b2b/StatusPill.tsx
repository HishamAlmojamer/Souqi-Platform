import { Animated, StyleSheet, Text } from '@/components/b2b/rn';

import { useEntranceStyle } from './motion';
import { radii, spacing, withAlpha } from './palette';
import { fonts } from './typography';
import { useTheme } from '@/state/ThemeContext';
import type { Tone } from '@/data/api';

type StatusPillProps = {
  label: string;
  tone?: Tone;
  small?: boolean;
  delay?: number;
};

export function StatusPill({ label, tone = 'muted', small = false, delay = 0 }: StatusPillProps) {
  const { colors } = useTheme();
  const toneStyle = {
    green: { view: { backgroundColor: colors.successBg, borderColor: withAlpha(colors.success, 0.22) }, text: { color: colors.successText } },
    amber: { view: { backgroundColor: colors.warningBg, borderColor: withAlpha(colors.warning, 0.24) }, text: { color: colors.warningText } },
    blue: { view: { backgroundColor: colors.infoBg, borderColor: withAlpha(colors.info, 0.22) }, text: { color: colors.infoText } },
    muted: { view: { backgroundColor: colors.section, borderColor: colors.border }, text: { color: colors.textSecondary } },
  }[tone];
  const entranceStyle = useEntranceStyle({ delay, duration: 240, translateY: 4 });
  return (
    <Animated.View style={[styles.pill, small ? styles.small : undefined, toneStyle.view, entranceStyle]}>
      <Text style={[styles.text, small ? styles.smallText : undefined, toneStyle.text]}>{label}</Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  pill: { borderWidth: 1, borderRadius: radii.pill, paddingHorizontal: spacing.md, paddingVertical: 6, alignSelf: 'flex-start' },
  text: { fontFamily: fonts.semiBold, fontSize: 10, textAlign: 'right', writingDirection: 'rtl' },
  small: { paddingHorizontal: spacing.sm, paddingVertical: 4 },
  smallText: { fontSize: 9 },
});
