import { useEffect, useMemo, type ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';

import { Text } from '@/components/b2b/rn';
import { useReducedMotion } from '../motion';
import { radii, spacing, type ThemeColors } from '../palette';
import { fonts } from '../typography';
import { durations, staggerStep } from '@/theme/design';
import { useTheme } from '@/state/ThemeContext';

export type Step = { label: string; description?: string; icon?: ReactNode };

export type StepperProps = {
  steps: readonly Step[];
  current: number;
  orientation?: 'horizontal' | 'vertical';
  style?: StyleProp<ViewStyle>;
};

const timingConfig = {
  duration: durations.normal,
  easing: Easing.out(Easing.cubic),
};

type AnimatedMarkerProps = {
  index: number;
  reducedMotion: boolean;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
};

/** Marker that scales in gently; static when the user prefers reduced motion. */
function AnimatedMarker({ index, reducedMotion, style, children }: AnimatedMarkerProps) {
  const scale = useSharedValue(reducedMotion ? 1 : 0.86);
  const opacity = useSharedValue(reducedMotion ? 1 : 0.45);

  useEffect(() => {
    if (reducedMotion) {
      scale.value = 1;
      opacity.value = 1;
      return;
    }
    const delay = index * staggerStep;
    scale.value = withDelay(delay, withTiming(1, timingConfig));
    opacity.value = withDelay(delay, withTiming(1, timingConfig));
  }, [index, opacity, reducedMotion, scale]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ scale: scale.value }],
  }));

  return <Animated.View style={[style, animatedStyle]}>{children}</Animated.View>;
}

type AnimatedConnectorProps = {
  filled: boolean;
  reducedMotion: boolean;
  style?: StyleProp<ViewStyle>;
};

/** Connector that fades from quiet to complete as a step is reached. */
function AnimatedConnector({ filled, reducedMotion, style }: AnimatedConnectorProps) {
  const opacity = useSharedValue(reducedMotion || filled ? 1 : 0.35);

  useEffect(() => {
    if (reducedMotion) {
      opacity.value = 1;
      return;
    }
    opacity.value = withTiming(filled ? 1 : 0.35, timingConfig);
  }, [filled, opacity, reducedMotion]);

  const animatedStyle = useAnimatedStyle(() => ({ opacity: opacity.value }));
  return <Animated.View style={[style, animatedStyle]} />;
}

/** Progress indicator for multi-step forms and shipment tracking. */
export function Stepper({ steps, current, orientation = 'horizontal', style }: StepperProps) {
  const { colors } = useTheme();
  const reducedMotion = useReducedMotion();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const vertical = orientation === 'vertical';

  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityValue={{ now: current, min: 0, max: Math.max(steps.length - 1, 0) }}
      style={[vertical ? styles.vertical : styles.horizontal, style]}
    >
      {steps.map((step, index) => {
        const done = index < current;
        const active = index === current;
        return (
          <View
            key={`${step.label}-${index}`}
            style={[vertical ? styles.verticalItem : styles.item, !vertical && index < steps.length - 1 && styles.itemFlex]}
          >
            <View style={styles.markerRow}>
              <AnimatedMarker
                index={index}
                reducedMotion={reducedMotion}
                style={[styles.marker, done && styles.markerDone, active && styles.markerActive]}
              >
                <Text style={[styles.markerText, active && styles.markerTextActive, done && styles.markerTextDone]}>
                  {step.icon ?? (done ? '✓' : String(index + 1))}
                </Text>
              </AnimatedMarker>
              {!vertical && index < steps.length - 1 ? (
                <AnimatedConnector
                  filled={done}
                  reducedMotion={reducedMotion}
                  style={[styles.connector, done && styles.connectorDone]}
                />
              ) : null}
            </View>
            <View style={[styles.copy, vertical && styles.copyVertical]}>
              <Text style={[styles.label, active && styles.labelActive, done && styles.labelDone]}>{step.label}</Text>
              {step.description ? <Text style={styles.description}>{step.description}</Text> : null}
            </View>
            {vertical && index < steps.length - 1 ? (
              <AnimatedConnector
                filled={done}
                reducedMotion={reducedMotion}
                style={[styles.verticalConnector, done && styles.connectorDone]}
              />
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

function makeStyles(colors: ThemeColors) {
  return StyleSheet.create({
    horizontal: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
    vertical: { gap: 0 },
    item: { alignItems: 'center', gap: spacing.xs },
    itemFlex: { flex: 1 },
    verticalItem: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
    markerRow: { flexDirection: 'row', alignItems: 'center', width: '100%' },
    marker: {
      minWidth: 30,
      height: 30,
      borderRadius: radii.pill,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.cardBg,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: spacing.xs,
    },
    markerDone: { backgroundColor: colors.successBg, borderColor: colors.success },
    markerActive: { backgroundColor: colors.accent, borderColor: colors.accent },
    markerText: { fontFamily: fonts.semiBold, fontSize: 12, color: colors.textSecondary },
    markerTextActive: { color: colors.accentContrast },
    markerTextDone: { color: colors.successText },
    connector: { flex: 1, height: 2, backgroundColor: colors.border, marginHorizontal: spacing.xs },
    connectorDone: { backgroundColor: colors.success },
    copy: { alignItems: 'center', gap: 2, paddingTop: spacing.xs, writingDirection: 'rtl' },
    copyVertical: { alignItems: 'flex-start', flex: 1 },
    label: { fontFamily: fonts.semiBold, fontSize: 11, color: colors.textSecondary, textAlign: 'center', writingDirection: 'rtl' },
    labelActive: { color: colors.accentDark },
    labelDone: { color: colors.successText },
    description: { fontFamily: fonts.regular, fontSize: 10, color: colors.textSecondary, textAlign: 'center', writingDirection: 'rtl' },
    verticalConnector: { width: 2, alignSelf: 'flex-start', height: 26, marginInlineStart: 14, backgroundColor: colors.border },
  });
}
