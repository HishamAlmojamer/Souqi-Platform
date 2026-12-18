import { StyleSheet, Text, View } from '@/components/b2b/rn';

import { withAlpha } from './palette';
import { fonts } from './typography';
import { useTheme } from '@/state/ThemeContext';

type BrandMarkProps = {
  size?: number;
};

export function BrandMark({ size = 44 }: BrandMarkProps) {
  const { colors } = useTheme();

  return (
    <View
      style={[
        styles.mark,
        {
          width: size,
          height: size,
          borderRadius: Math.round(size * 0.32),
          backgroundColor: colors.cardBg,
          borderColor: withAlpha(colors.accent, 0.55),
        },
      ]}
    >
      <Text style={[styles.text, { fontSize: Math.round(size * 0.52), color: colors.accent }]}>س</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  mark: { alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  text: { fontFamily: fonts.bold, writingDirection: 'rtl', marginTop: -2 },
});
