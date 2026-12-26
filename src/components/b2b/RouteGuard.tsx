import { Link, Redirect, useLocalSearchParams, usePathname } from 'expo-router';
import { useMemo, type ReactNode } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from '@/components/b2b/rn';

import { homeDestination, isPublicPath, safeDestination, withNext } from '@/data/navigation';
import { useAuth } from '@/state/AuthContext';
import { permissionLabel, routeAccess } from '@/state/permissions';
import { useTheme } from '@/state/ThemeContext';

import { AppHeader } from './AppHeader';
import { MotionPressable } from './motion';
import { useResponsive } from './responsive';

/**
 * Centralized authentication/permission gate for the whole route tree.
 * Keeping this in the root layout avoids per-screen redirect drift and makes
 * the `next` parameter consistent across every protected screen.
 */
export function RouteGuard({ children }: { children: ReactNode }) {
  const { colors } = useTheme();
  const { token, ready, account, role, isPlatformAdmin, permissions } = useAuth();
  const pathname = usePathname();
  const params = useLocalSearchParams<{ next?: string | string[] }>();

  if (!ready) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.pageBg }}>
        <ActivityIndicator color={colors.accent} />
      </View>
    );
  }

  const publicPath = isPublicPath(pathname);
  const identity = {
    accountType: account?.accountType,
    isPlatformAdmin,
    role,
    permissions,
  };

  if (token && (pathname === '/login' || pathname === '/register')) {
    const next = Array.isArray(params.next) ? params.next[0] : params.next;
    return <Redirect href={safeDestination(next, homeDestination(identity)) as any} />;
  }

  if (!token && !publicPath) {
    return <Redirect href={withNext('/login', pathname) as any} />;
  }

  const access = token ? routeAccess(pathname, permissions, isPlatformAdmin) : { status: 'allowed' as const };
  if (access.status === 'denied') {
    return <AccessDenied required={access.required} home={homeDestination(identity)} />;
  }

  return <>{children}</>;
}

function AccessDenied({ required, home }: { required: readonly string[]; home: string }) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const { gutter } = useResponsive();

  return (
    <View style={styles.screen}>
      <AppHeader />
      <View style={[styles.body, { paddingHorizontal: gutter }]}>
        <View style={styles.card}>
          <View style={styles.icon}><Text style={styles.iconText}>⌁</Text></View>
          <Text style={styles.title}>هذا المسار غير متاح لنوع حسابك</Text>
          <Text style={styles.description}>
            وصولك محدد وفق نوع الحساب والدور والصلاحيات الممنوحة لك. يمكنك مراجعة صلاحياتك أو العودة إلى مساحة العمل الخاصة بك.
          </Text>
          <View style={styles.requiredBox}>
            <Text style={styles.requiredTitle}>الصلاحيات المطلوبة لهذا القسم</Text>
            <View style={styles.chips}>
              {required.map((permission) => (
                <View key={permission} style={styles.chip}>
                  <Text style={styles.chipText}>{permissionLabel(permission)}</Text>
                </View>
              ))}
            </View>
          </View>
          <View style={styles.actions}>
            <Link href={home as any} asChild>
              <MotionPressable accessibilityRole="button" style={styles.primaryButton} pressedStyle={styles.primaryPressed}>
                <Text style={styles.primaryText}>العودة إلى لوحتي</Text>
              </MotionPressable>
            </Link>
            <Link href={'/permissions' as any} asChild>
              <MotionPressable accessibilityRole="link" style={styles.secondaryButton} pressedStyle={styles.secondaryPressed}>
                <Text style={styles.secondaryText}>استكشف صلاحياتي</Text>
              </MotionPressable>
            </Link>
          </View>
        </View>
      </View>
    </View>
  );
}

function makeStyles(colors: ReturnType<typeof useTheme>['colors']) {
  return StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.pageBg },
    body: { flex: 1, alignItems: 'center', justifyContent: 'center' },
    card: {
      width: '100%',
      maxWidth: 520,
      backgroundColor: colors.cardBg,
      borderWidth: 1,
      borderColor: colors.cardBorder,
      borderRadius: 18,
      padding: 28,
      alignItems: 'center',
    },
    icon: {
      width: 58,
      height: 58,
      borderRadius: 16,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.pageBg,
      borderWidth: 1,
      borderColor: colors.cardBorder,
      marginBottom: 18,
    },
    iconText: { fontSize: 28, color: colors.goldDeep },
    title: { fontSize: 20, color: colors.text, textAlign: 'center', fontFamily: 'Cairo_700Bold', marginBottom: 10 },
    description: { fontSize: 13, color: colors.textSoft, textAlign: 'center', lineHeight: 22, marginBottom: 20 },
    requiredBox: {
      width: '100%',
      backgroundColor: colors.pageBg,
      borderRadius: 12,
      padding: 14,
      borderWidth: 1,
      borderColor: colors.cardBorder,
      marginBottom: 22,
    },
    requiredTitle: { fontSize: 12, color: colors.textMuted, textAlign: 'right', marginBottom: 10 },
    chips: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 8 },
    chip: {
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: 8,
      backgroundColor: colors.cardBg,
      borderWidth: 1,
      borderColor: colors.cardBorder,
    },
    chipText: { fontSize: 11, color: colors.text },
    actions: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 10, justifyContent: 'center' },
    primaryButton: {
      backgroundColor: colors.primary,
      borderRadius: 10,
      paddingHorizontal: 20,
      paddingVertical: 12,
    },
    primaryPressed: { opacity: 0.85 },
    primaryText: { color: '#FFFFFF', fontSize: 13, fontFamily: 'Cairo_600SemiBold' },
    secondaryButton: {
      borderWidth: 1,
      borderColor: colors.cardBorder,
      borderRadius: 10,
      paddingHorizontal: 18,
      paddingVertical: 12,
    },
    secondaryPressed: { opacity: 0.75 },
    secondaryText: { color: colors.text, fontSize: 13, fontFamily: 'Cairo_600SemiBold' },
  });
}
