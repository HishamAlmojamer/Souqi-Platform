import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Animated, Easing, StyleSheet, View, type DimensionValue, type StyleProp, type ViewStyle } from 'react-native';

import { useReducedMotion } from '../motion';
import { radii, spacing, withAlpha, type ThemeColors } from '../palette';
import { useTheme } from '@/state/ThemeContext';

export type SkeletonProps = {
  width?: DimensionValue;
  height?: number;
  radius?: number;
  style?: StyleProp<ViewStyle>;
};

/** Quiet shimmer placeholder; static when the user prefers reduced motion. */
export function Skeleton({ width = '100%', height = 14, radius = radii.sm, style }: SkeletonProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const reducedMotion = useReducedMotion();
  const [opacity] = useState(() => new Animated.Value(0.55));

  useEffect(() => {
    if (reducedMotion) {
      opacity.setValue(0.8);
      return;
    }
    const shimmer = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 1, duration: 700, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 0.5, duration: 700, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      ]),
    );
    shimmer.start();
    return () => shimmer.stop();
  }, [opacity, reducedMotion]);

  return (
    <Animated.View
      accessibilityRole="progressbar"
      accessibilityLabel="جارٍ التحميل"
      style={[styles.block, { width, height, borderRadius: radius }, { opacity }, style]}
    />
  );
}

export function SkeletonLines({ lines = 3, children }: { lines?: number; children?: ReactNode }) {
  return (
    <View style={stylesLines.wrap}>
      {Array.from({ length: lines }, (_, index) => (
        <Skeleton key={index} width={index === lines - 1 ? '65%' : '100%'} />
      ))}
      {children}
    </View>
  );
}

const stylesLines = StyleSheet.create({ wrap: { gap: spacing.sm } });

function makeStyles(colors: ThemeColors) {
  return StyleSheet.create({
    block: { backgroundColor: withAlpha(colors.textSecondary, 0.14) },
  });
}
