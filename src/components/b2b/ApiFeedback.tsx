import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, Text, View } from '@/components/b2b/rn';

import { MotionPressable } from './motion';
import { gradients, radii, shadows, spacing, withAlpha } from './palette';
import { SkeletonLines } from './ui/Skeleton';
import { fonts } from './typography';
import { errorMessage } from '@/data/api';
import { useLanguage } from '@/state/LanguageContext';
import { useTheme } from '@/state/ThemeContext';

type ApiFeedbackProps = {
  loading: boolean;
  error: Error | null;
  empty?: boolean;
  emptyTitle?: string;
  emptyBody?: string;
  onRetry?: () => void;
};

export function ApiFeedback({
  loading,
  error,
  empty = false,
  emptyTitle,
  emptyBody,
  onRetry,
}: ApiFeedbackProps) {
  const { colors, mode } = useTheme();
  const { t } = useLanguage();
  const soft = gradients[mode].heroSoft;
  const styles = makeStyles(colors);

  if (loading) {
    return (
      <LinearGradient colors={soft} style={[styles.state, styles.loadingState]}>
        <View
          accessible
          accessibilityRole="text"
          accessibilityLabel={t('feedback.loading')}
          style={styles.loadingSkeleton}
        >
          <SkeletonLines lines={3} />
        </View>
      </LinearGradient>
    );
  }

  if (error) {
    return (
      <LinearGradient colors={gradients[mode].redSoft} style={[styles.state, styles.errorState]}>
        <View style={[styles.iconWrap, styles.errorIconWrap]}>
          <Text style={[styles.iconText, styles.errorIconText]}>!</Text>
        </View>
        <Text style={styles.stateTitle}>{t('feedback.errorTitle')}</Text>
        <Text style={styles.stateText}>{errorMessage(error)}</Text>
        {onRetry ? (
          <MotionPressable
            accessibilityRole="button"
            onPress={onRetry}
            style={styles.retryButton}
            pressedStyle={styles.retryButtonPressed}
            hoverStyle={styles.retryButtonHover}
          >
            <Text style={styles.retryText}>{t('feedback.retry')}</Text>
          </MotionPressable>
        ) : null}
      </LinearGradient>
    );
  }

  if (empty) {
    return (
      <LinearGradient colors={soft} style={[styles.state, styles.emptyState]}>
        <View style={[styles.iconWrap, styles.emptyIconWrap]}>
          <Text style={styles.iconText}>☰</Text>
        </View>
        <Text style={styles.stateTitle}>{emptyTitle ?? t('feedback.emptyTitle')}</Text>
        <Text style={styles.stateText}>{emptyBody ?? t('feedback.emptyBody')}</Text>
      </LinearGradient>
    );
  }

  return null;
}

function makeStyles(colors: any) {
  return StyleSheet.create({
    state: {
      alignItems: 'center',
      gap: 10,
      paddingVertical: 28,
      paddingHorizontal: spacing.lg,
      borderRadius: radii.lg,
      borderWidth: 1,
      marginVertical: spacing.sm,
    },
    loadingState: {
      backgroundColor: withAlpha(colors.surface, 0.7),
      borderColor: colors.border,
      minHeight: 96,
      justifyContent: 'center',
    },
    loadingSkeleton: {
      width: '100%',
      maxWidth: 360,
      minHeight: 72,
      justifyContent: 'center',
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
      borderRadius: radii.md,
      backgroundColor: withAlpha(colors.surface, 0.62),
      borderWidth: 1,
      borderColor: colors.border,
    },
    errorState: {
      backgroundColor: withAlpha(colors.danger, 0.06),
      borderColor: withAlpha(colors.danger, 0.2),
    },
    emptyState: {
      backgroundColor: withAlpha(colors.surface, 0.72),
      borderColor: colors.border,
      borderStyle: 'dashed',
    },
    iconWrap: {
      width: 40,
      height: 40,
      borderRadius: 20,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 2,
    },
    errorIconWrap: { backgroundColor: withAlpha(colors.danger, 0.12) },
    emptyIconWrap: { backgroundColor: colors.accentSoft, borderWidth: 1, borderColor: withAlpha(colors.accent, 0.16) },
    iconText: { color: colors.textSoft, fontSize: 16, fontFamily: fonts.bold },
    errorIconText: { color: colors.danger, fontSize: 18 },
    stateTitle: { color: colors.text, fontSize: 14, fontFamily: fonts.bold, textAlign: 'center', writingDirection: 'rtl' },
    stateText: { color: colors.textSoft, fontSize: 11, fontFamily: fonts.medium, lineHeight: 19, textAlign: 'center', writingDirection: 'rtl', maxWidth: 520 },
    retryButton: { marginTop: 6, minHeight: 44, paddingHorizontal: 18, borderRadius: radii.md, backgroundColor: colors.buttonPrimaryBg, justifyContent: 'center', ...shadows.soft },
    retryButtonPressed: { opacity: 0.92 },
    retryButtonHover: { opacity: 0.96 },
    retryText: { color: colors.buttonPrimaryText, fontSize: 12, fontFamily: fonts.bold, writingDirection: 'rtl' },
  });
}
