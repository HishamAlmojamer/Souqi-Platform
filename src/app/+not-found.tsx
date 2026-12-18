import { Link } from 'expo-router';
import { useMemo } from 'react';
import { ScrollView, StyleSheet, Text, View } from '@/components/b2b/rn';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppHeader } from '@/components/b2b/AppHeader';
import { BrandMark } from '@/components/b2b/BrandMark';
import { MotionPressable, ScreenEntrance } from '@/components/b2b/motion';
import { containerStyle, useResponsive } from '@/components/b2b/responsive';
import { useTheme } from '@/state/ThemeContext';

export default function NotFoundScreen() {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const { isDesktop, gutter } = useResponsive();

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <AppHeader />
      <ScrollView contentContainerStyle={[styles.page, { paddingHorizontal: gutter }]} showsVerticalScrollIndicator={false}>
        <ScreenEntrance style={[styles.content, !isDesktop && styles.contentCompact]}>
          <View style={styles.hero}>
            <BrandMark size={52} />
            <Text style={styles.code}>404</Text>
            <Text style={styles.title}>الصفحة غير موجودة</Text>
            <Text style={styles.subtitle}>
              ربما تغيّر الرابط أو أن هذه الصفحة لم تُنشر بعد. يمكنك العودة إلى الرئيسية أو متابعة التصفح من القائمة.
            </Text>
            <Link href="/" asChild>
              <MotionPressable accessibilityRole="button" style={styles.button}>
                <Text style={styles.buttonText}>العودة إلى الصفحة الرئيسية</Text>
              </MotionPressable>
            </Link>
          </View>
        </ScreenEntrance>
      </ScrollView>
    </SafeAreaView>
  );
}

function makeStyles(colors: ReturnType<typeof useTheme>['colors']) {
  return StyleSheet.create({
    safeArea: { flex: 1, backgroundColor: colors.pageBg },
    page: { flexGrow: 1, ...containerStyle },
    content: { paddingVertical: 48 },
    contentCompact: { paddingVertical: 28 },
    hero: {
      alignItems: 'center',
      maxWidth: 560,
      alignSelf: 'center',
      padding: 32,
      borderRadius: 24,
      backgroundColor: colors.cardBg,
      borderWidth: 1,
      borderColor: colors.border,
    },
    code: { fontSize: 56, fontWeight: '700', color: colors.primary, marginTop: 20 },
    title: { fontSize: 26, fontWeight: '700', color: colors.text, marginTop: 8, textAlign: 'center' },
    subtitle: { fontSize: 15, lineHeight: 24, color: colors.textMuted, marginTop: 12, textAlign: 'center' },
    button: {
      marginTop: 24,
      paddingHorizontal: 24,
      paddingVertical: 14,
      borderRadius: 999,
      backgroundColor: colors.buttonPrimaryBg,
    },
    buttonText: { color: colors.buttonPrimaryText, fontWeight: '700', fontSize: 15 },
  });
}
