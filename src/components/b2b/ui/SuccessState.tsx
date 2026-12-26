import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { Text } from '@/components/b2b/rn';
import { haptic } from '../haptics';
import { useReducedMotion } from '../motion';
import { radii, spacing, withAlpha, type ThemeColors } from '../palette';
import { fonts } from '../typography';
import { useTheme } from '@/state/ThemeContext';
import { Button } from './Button';

type Props = {
  title: string;
  body?: string;
  actionLabel?: string;
  onAction?: () => void;
  style?: StyleProp<ViewStyle>;
};

/** Calm success confirmation for account/order/payment completion. */
export function SuccessState({ title, body, actionLabel, onAction, style }: Props) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const reducedMotion = useReducedMotion();
  const [scale] = useState(() => new Animated.Value(reducedMotion ? 1 : 0.85));
  const [opacity] = useState(() => new Animated.Value(reducedMotion ? 1 : 0));
  const announced = useRef(false);

  useEffect(() => {
    if (announced.current) return;
    announced.current = true;
    if (!reducedMotion) haptic('success');
  }, [reducedMotion]);

  useEffect(() => {
    if (reducedMotion) return;
    Animated.parallel([
      Animated.spring(scale, { toValue: 1, friction: 7, tension: 70, useNativeDriver: true }),
      Animated.timing(opacity, { toValue: 1, duration: 260, easing: Easing.out(Easing.quad), useNativeDriver: true }),
    ]).start();
  }, [opacity, reducedMotion, scale]);

  return (
    <View accessible accessibilityRole="text" style={[styles.wrap, style]}>
      <Animated.View style={[styles.iconWrap, { opacity, transform: [{ scale }] }]}>
        <Text style={styles.icon}>✓</Text>
      </Animated.View>
      <Text style={styles.title}>{title}</Text>
      {body ? <Text style={styles.body}>{body}</Text> : null}
      {actionLabel && onAction ? <Button label={actionLabel} onPress={onAction} /> : null}
    </View>
  );
}

function makeStyles(colors: ThemeColors) {
  return StyleSheet.create({
    wrap: { alignItems: 'center', gap: spacing.md, padding: spacing.xl },
    iconWrap: {
      width: 72,
      height: 72,
      borderRadius: radii.pill,
      backgroundColor: colors.successBg,
      borderWidth: 1,
      borderColor: withAlpha(colors.success, 0.25),
      alignItems: 'center',
      justifyContent: 'center',
    },
    icon: { fontFamily: fonts.bold, fontSize: 30, color: colors.successText },
    title: { fontFamily: fonts.bold, fontSize: 20, color: colors.textHeading, textAlign: 'center', writingDirection: 'rtl' },
    body: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 21, color: colors.textSecondary, textAlign: 'center', writingDirection: 'rtl' },
  });
}
