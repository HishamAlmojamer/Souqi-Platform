import { Redirect, useLocalSearchParams, usePathname } from 'expo-router';
import type { ReactNode } from 'react';

import { ActivityIndicator, View } from '@/components/b2b/rn';
import { homeDestination, isPublicPath, safeDestination, withNext } from '@/data/navigation';
import { useAuth } from '@/state/AuthContext';
import { useTheme } from '@/state/ThemeContext';

/**
 * Centralized authentication/permission gate for the whole route tree.
 * Keeping this in the root layout avoids per-screen redirect drift and makes
 * the `next` parameter consistent across every protected screen.
 */
export function RouteGuard({ children }: { children: ReactNode }) {
  const { colors } = useTheme();
  const { token, ready, account, role, isPlatformAdmin, permissions, hasPermission } = useAuth();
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

  if (pathname.startsWith('/admin') && !hasPermission('platform.admin')) {
    return <Redirect href={homeDestination(identity) as any} />;
  }

  return <>{children}</>;
}
