import { useEffect, useMemo, useState } from 'react';
import { Animated, Easing, Text as RNText } from 'react-native';

import { useReducedMotion } from '../motion';
import { fonts } from '../typography';
import { useTheme } from '@/state/ThemeContext';

type Props = {
  value: number;
  duration?: number;
  prefix?: string;
  suffix?: string;
  style?: object;
};

/** Calm count-up for dashboard metrics. Respects reduced-motion preference. */
export function AnimatedNumber({ value, duration = 700, prefix = '', suffix = '', style }: Props) {
  const { colors } = useTheme();
  const reducedMotion = useReducedMotion();
  const [animated] = useState(() => new Animated.Value(0));
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    const id = animated.addListener(({ value: v }) => setDisplay(Math.round(v)));
    return () => {
      animated.removeListener(id);
    };
  }, [animated]);

  useEffect(() => {
    if (reducedMotion) {
      animated.stopAnimation();
      animated.setValue(value);
      return;
    }
    animated.setValue(0);
    const animation = Animated.timing(animated, {
      toValue: value,
      duration,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    });
    animation.start();
    return () => animation.stop();
  }, [animated, duration, reducedMotion, value]);

  const text = useMemo(() => {
    const shown = reducedMotion ? value : display;
    return `${prefix}${shown.toLocaleString('ar-SA')}${suffix}`;
  }, [display, prefix, reducedMotion, suffix, value]);

  return (
    <RNText
      accessibilityRole="text"
      style={[{ color: colors.text, fontFamily: fonts.bold, fontSize: 26, fontVariant: ['tabular-nums'], writingDirection: 'rtl' }, style]}
    >
      {text}
    </RNText>
  );
}
