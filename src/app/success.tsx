import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo } from 'react';
import { ScrollView, StyleSheet, Text } from '@/components/b2b/rn';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppHeader } from '@/components/b2b/AppHeader';
import { ScreenEntrance } from '@/components/b2b/motion';
import { Card, SuccessState } from '@/components/b2b/ui';
import { radii, spacing, type ThemeColors } from '@/components/b2b/palette';
import { homeDestination, safeDestination } from '@/data/navigation';
import { useAuth } from '@/state/AuthContext';
import { useTheme } from '@/state/ThemeContext';

type SuccessParams = {
  title?: string | string[];
  body?: string | string[];
  action?: string | string[];
  next?: string | string[];
};

function first(value: string | string[] | undefined, fallback: string) {
  const resolved = Array.isArray(value) ? value[0] : value;
  return resolved?.trim() ? resolved : fallback;
}

/** Shared animated confirmation screen used after signup, orders and payments. */
export default function SuccessScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const params = useLocalSearchParams<SuccessParams>();
  const { account, role, isPlatformAdmin, permissions } = useAuth();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  const title = first(params.title, 'تمت العملية بنجاح');
  const body = first(params.body, 'يمكنك متابعة التفاصيل من لوحة التحكم.');
  const actionLabel = first(params.action, 'الذهاب إلى لوحة التحكم');
  const destination = safeDestination(
    first(params.next, ''),
    homeDestination({ accountType: account?.accountType, isPlatformAdmin, role, permissions }),
  );

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <AppHeader />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <ScreenEntrance style={styles.wrap}>
          <Card>
            <SuccessState
              title={title}
              body={body}
              actionLabel={actionLabel}
              onAction={() => router.replace(destination as any)}
            />
          </Card>
          <Text style={styles.footer}>سفير · تأكيد آمن وموثق</Text>
        </ScreenEntrance>
      </ScrollView>
    </SafeAreaView>
  );
}

function makeStyles(colors: ThemeColors) {
  return StyleSheet.create({
    safeArea: { flex: 1, backgroundColor: colors.pageBg },
    content: { flexGrow: 1, justifyContent: 'center', padding: spacing.lg },
    wrap: { width: '100%', maxWidth: 560, alignSelf: 'center', gap: spacing.md },
    footer: { textAlign: 'center', color: colors.textMuted, fontSize: 10, writingDirection: 'rtl', borderRadius: radii.sm },
  });
}
