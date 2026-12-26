import { Image, StyleSheet, View } from '@/components/b2b/rn';

import { withAlpha } from './palette';
import { useTheme } from '@/state/ThemeContext';

const logo = require('../../../assets/brand-mark.png');

type BrandMarkProps = {
  size?: number;
};

export function BrandMark({ size = 44 }: BrandMarkProps) {
  const { colors } = useTheme();
  const radius = Math.round(size * 0.28);

  return (
    <View
      style={[
        styles.mark,
        {
          width: size,
          height: size,
          borderRadius: radius,
          backgroundColor: colors.cardBg,
          borderColor: withAlpha(colors.accent, 0.45),
          padding: Math.max(2, Math.round(size * 0.08)),
        },
      ]}
    >
      <Image
        source={logo}
        resizeMode="contain"
        style={{ width: '100%', height: '100%', borderRadius: Math.max(2, radius - 4) }}
        accessibilityLabel="شعار سفير"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  mark: { alignItems: 'center', justifyContent: 'center', borderWidth: 1, overflow: 'hidden' },
});
