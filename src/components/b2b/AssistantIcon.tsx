import { usePathname, useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { useMemo } from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { MotionPressable } from './motion';
import { radii, shadows, spacing, withAlpha } from './palette';
import { useResponsive } from './responsive';
import { Text as LocalizedText } from './Text';
import { fonts } from './typography';
import { useLanguage } from '@/state/LanguageContext';
import { useTheme } from '@/state/ThemeContext';

export type AssistantIconTone = 'solid' | 'soft' | 'onDark';

type AssistantIconProps = {
  size?: number;
  tone?: AssistantIconTone;
  style?: StyleProp<ViewStyle>;
};

/**
 * Shared gold sparkle mark for the Safeer AI assistant.
 * Uses raw RN Text for glyphs so UI translation never rewrites them.
 */
export function AssistantIcon({ size = 28, tone = 'solid', style }: AssistantIconProps) {
  const { colors } = useTheme();
  const radius = Math.round(size * 0.34);
  const gradient: readonly [string, string, ...string[]] =
    tone === 'solid'
      ? [colors.highlight, colors.gold, colors.accentDark]
      : tone === 'onDark'
        ? [withAlpha(colors.gold, 0.26), withAlpha(colors.accentDark, 0.4)]
        : [colors.accentSoft, withAlpha(colors.gold, 0.16)];
  const glyphColor = tone === 'solid' ? colors.obsidian : tone === 'onDark' ? colors.highlight : colors.accentDark;
  const borderColor = tone === 'onDark' ? withAlpha(colors.highlight, 0.55) : withAlpha(colors.accentDark, 0.35);

  return (
    <View
      pointerEvents="none"
      importantForAccessibility="no"
      style={[
        iconStyles.iconWrap,
        { width: size, height: size, borderRadius: radius, borderColor },
        style,
      ]}
    >
      <LinearGradient
        colors={gradient}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[iconStyles.iconFill, { borderRadius: Math.max(2, radius - 1) }]}
      >
        <Text
          allowFontScaling={false}
          style={[
            iconStyles.sparkle,
            {
              fontSize: Math.round(size * 0.56),
              lineHeight: Math.round(size * 0.62),
              color: glyphColor,
            },
          ]}
        >
          ✦
        </Text>
        <Text
          allowFontScaling={false}
          style={[
            iconStyles.sparkleSmall,
            {
              fontSize: Math.round(size * 0.24),
              lineHeight: Math.round(size * 0.28),
              color: glyphColor,
            },
          ]}
        >
          ✦
        </Text>
      </LinearGradient>
    </View>
  );
}

/** Always-visible assistant icon button in the app header. */
export function AssistantHeaderButton({ active = false }: { active?: boolean }) {
  const { colors } = useTheme();
  const { t } = useLanguage();
  const router = useRouter();
  const headerStyles = useMemo(() => makeHeaderStyles(colors), [colors]);
  const label = t('nav.assistant');

  return (
    <MotionPressable
      accessibilityRole="link"
      accessibilityLabel={label}
      accessibilityState={{ selected: active }}
      onPress={() => router.navigate('/assistant' as any)}
      style={[headerStyles.button, active && headerStyles.buttonActive]}
      pressedStyle={headerStyles.buttonPressed}
      hoverStyle={headerStyles.buttonHover}
    >
      <AssistantIcon size={26} />
    </MotionPressable>
  );
}

const FLOATING_HIDDEN_PATHS = new Set([
  '/assistant',
  '/messages',
  '/login',
  '/register',
  '/onboarding',
  '/style-guide',
  '/success',
  '/+not-found',
]);

/** Floating AI assistant launcher available on the platform's main screens. */
export function AssistantFloatingButton() {
  const { colors } = useTheme();
  const { isRTL, t } = useLanguage();
  const { isDesktop, gutter } = useResponsive();
  const insets = useSafeAreaInsets();
  const pathname = usePathname();
  const router = useRouter();
  const floatingStyles = useMemo(() => makeStyles(colors, isRTL), [colors, isRTL]);

  if (FLOATING_HIDDEN_PATHS.has(pathname) || pathname.startsWith('/assistant/')) return null;

  return (
    <View
      pointerEvents="box-none"
      style={[
        floatingStyles.floatingWrap,
        { bottom: insets.bottom + spacing.lg, left: Math.max(gutter, 16) },
      ]}
    >
      <MotionPressable
        accessibilityRole="link"
        accessibilityLabel={t('nav.assistant')}
        onPress={() => router.navigate('/assistant' as any)}
        pressScale={0.94}
        glow={false}
        style={[floatingStyles.floatingButton, isDesktop && floatingStyles.floatingButtonDesktop]}
        pressedStyle={floatingStyles.floatingButtonPressed}
        hoverStyle={floatingStyles.floatingButtonHover}
      >
        <View pointerEvents="none" style={floatingStyles.floatingHalo} />
        <AssistantIcon size={30} />
        {isDesktop ? <LocalizedText style={floatingStyles.floatingLabel}>{t('nav.assistant')}</LocalizedText> : null}
      </MotionPressable>
    </View>
  );
}

const iconStyles = StyleSheet.create({
  iconWrap: {
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  iconFill: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sparkle: {
    fontFamily: fonts.bold,
    textAlign: 'center',
    includeFontPadding: false,
  },
  sparkleSmall: {
    position: 'absolute',
    top: '10%',
    right: '12%',
    fontFamily: fonts.bold,
    textAlign: 'center',
    includeFontPadding: false,
  },
});

function makeHeaderStyles(colors: any) {
  return StyleSheet.create({
    button: {
      width: 42,
      height: 42,
      borderRadius: radii.sm,
      borderWidth: 1,
      borderColor: withAlpha(colors.gold, 0.45),
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: withAlpha(colors.gold, 0.06),
    },
    buttonActive: {
      backgroundColor: colors.accentSoft,
      borderColor: colors.gold,
    },
    buttonPressed: { opacity: 0.85 },
    buttonHover: { borderColor: colors.highlight, backgroundColor: withAlpha(colors.gold, 0.12) },
  });
}

function makeStyles(colors: any, isRTL: boolean) {
  return StyleSheet.create({
    floatingWrap: {
      position: 'absolute',
      zIndex: 60,
      pointerEvents: 'box-none',
    },
    floatingButton: {
      minWidth: 54,
      minHeight: 54,
      borderRadius: 27,
      paddingHorizontal: 12,
      flexDirection: isRTL ? 'row-reverse' : 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: spacing.sm,
      backgroundColor: colors.obsidian,
      borderWidth: 1,
      borderColor: withAlpha(colors.gold, 0.65),
      ...shadows.gold,
    },
    floatingButtonDesktop: {
      paddingHorizontal: spacing.lg,
    },
    floatingButtonPressed: { opacity: 0.9, transform: [{ scale: 0.97 }] },
    floatingButtonHover: { borderColor: colors.highlight },
    floatingHalo: {
      position: 'absolute',
      top: -4,
      bottom: -4,
      left: -4,
      right: -4,
      borderRadius: 31,
      borderWidth: 1,
      borderColor: withAlpha(colors.gold, 0.22),
    },
    floatingLabel: {
      color: colors.highlight,
      fontFamily: fonts.semiBold,
      fontSize: 12,
      lineHeight: 16,
      writingDirection: isRTL ? 'rtl' : 'ltr',
    },
  });
}
