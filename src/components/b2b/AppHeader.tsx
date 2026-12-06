import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { BrandMark } from './BrandMark';
import { MotionPressable, PulseBadge, ScreenEntrance, TabIndicator } from './motion';
import { colors, radii, shadows, spacing, withAlpha } from './palette';
import { containerStyle, useResponsive } from './responsive';
import { fonts } from './typography';
import { useApiQuery } from '@/data/api';
import { useAuth } from '@/state/AuthContext';
import { roleLabel } from '@/state/permissions';

type AppHeaderProps = {
  active?: 'home' | 'dashboard' | 'admin' | 'workspace' | 'request' | 'suppliers' | 'factories' | 'marketplace' | 'entrepreneur' | 'wholesale' | 'privateLabel' | 'business' | 'finance' | 'production' | 'orders' | 'supplier' | 'notifications' | 'assistant';
};

export function AppHeader({ active }: AppHeaderProps) {
  const router = useRouter();
  const { token, role, account, hasPermission, logout } = useAuth();
  const { isDesktop, gutter } = useResponsive();
  const [menuOpen, setMenuOpen] = useState(false);
  const isAdmin = hasPermission('platform.admin');
  const overviewQuery = useApiQuery<{ overview: { pendingSupplierVerifications: number } }>(
    token && isAdmin ? '/api/admin/overview' : null,
    60_000,
  );
  const pendingApprovals = overviewQuery.data?.overview.pendingSupplierVerifications ?? 0;
  const notificationsQuery = useApiQuery<{ unreadCount: number }>(
    token ? '/api/notifications?pageSize=100' : null,
    30_000,
  );
  const unreadCount = notificationsQuery.data?.unreadCount ?? 0;
  const links = [
    { href: '/business', label: 'أوامر الأعمال', visible: Boolean(token), active: active === 'business', badge: 0 },
    { href: '/finance', label: 'التمويل واللوجستيات', visible: Boolean(token), active: active === 'finance', badge: 0 },
    { href: '/assistant', label: 'المساعد الذكي', visible: Boolean(token), active: active === 'assistant', badge: 0 },
    { href: '/', label: 'ط§ظ„ط±ط¦ظٹط³ظٹط©', visible: true, active: active === 'home', badge: 0 },
    { href: '/dashboard', label: 'ظ„ظˆط­طھظٹ', visible: Boolean(token), active: active === 'dashboard', badge: 0 },
    { href: '/admin', label: 'ط§ظ„ط¥ط¯ط§ط±ط©', visible: isAdmin, active: active === 'admin', badge: pendingApprovals },
    { href: '/rfq/new', label: 'ط·ظ„ط¨ ط¹ط±ظˆط¶ ط¬ط¯ظٹط¯', visible: hasPermission('rfq.create'), active: active === 'request', badge: 0 },
    { href: '/orders', label: 'ط§ظ„ط·ظ„ط¨ط§طھ', visible: hasPermission('rfq.view') || hasPermission('purchaseOrder.view'), active: active === 'orders', badge: 0 },
    { href: '/production', label: 'ط§ظ„طھظ†ظپظٹط°', visible: hasPermission('milestone.manage') || hasPermission('purchaseOrder.view'), active: active === 'production', badge: 0 },
    { href: '/suppliers', label: 'ط§ظ„ظ…ظˆط±ط¯ظˆظ†', visible: Boolean(account?.accountType === 'buyer' || hasPermission('supplierProfile.manage')), active: active === 'suppliers', badge: 0 },
    { href: '/factories', label: 'ط§ظ„ظ…طµط§ظ†ط¹', visible: Boolean(token), active: active === 'factories', badge: 0 },
    { href: '/marketplace', label: 'ط§ظ„ط³ظˆظ‚', visible: Boolean(token), active: active === 'marketplace', badge: 0 },
    { href: '/entrepreneur', label: 'ط±ظٹط§ط¯ط© ط§ظ„ط£ط¹ظ…ط§ظ„', visible: Boolean(token), active: active === 'entrepreneur', badge: 0 },
    { href: '/wholesale', label: 'سوق الجملة', visible: Boolean(token), active: active === 'wholesale', badge: 0 },
    { href: '/private-label', label: 'العلامة الخاصة', visible: Boolean(token), active: active === 'privateLabel', badge: 0 },
    { href: '/supplier', label: 'ط¨ظˆط§ط¨ط© ط§ظ„ظ…ظˆط±ط¯', visible: Boolean(account?.accountType === 'supplier' || hasPermission('quote.create')), active: active === 'supplier', badge: 0 },
    { href: '/notifications', label: 'ط§ظ„ط¥ط´ط¹ط§ط±ط§طھ', visible: Boolean(token), active: active === 'notifications', badge: unreadCount },
  ].filter((link) => link.visible);
  const closeMenu = () => setMenuOpen(false);

  return (
    <View style={styles.header}>
      <View style={[styles.inner, { paddingHorizontal: gutter }]}>
        <MotionPressable
          accessibilityRole="button"
          accessibilityLabel="ط§ظ„ط¹ظˆط¯ط© ط¥ظ„ظ‰ ط§ظ„ط±ط¦ظٹط³ظٹط©"
          onPress={() => router.navigate('/')}
          style={styles.brand}
          pressedStyle={styles.brandPressed}
          hoverStyle={styles.brandHover}
        >
          <BrandMark size={isDesktop ? 44 : 38} />
          <View style={styles.brandCopy}>
            <Text style={styles.brandName}>ط³ظˆظ‚ظٹ</Text>
            <Text style={styles.brandSub}>ظ„ظ„طھطµظ†ظٹط¹ ظˆط§ظ„طھظˆط±ظٹط¯</Text>
          </View>
        </MotionPressable>
        {isDesktop ? (
          <View style={styles.nav}>
            {links.map((link) => (
              <HeaderLink key={link.href} href={link.href} label={link.label} active={link.active} badge={link.badge} />
            ))}
          </View>
        ) : (
          <MotionPressable
            accessibilityRole="button"
            accessibilityLabel={menuOpen ? 'ط¥ط؛ظ„ط§ظ‚ ط§ظ„ظ‚ط§ط¦ظ…ط©' : 'ظپطھط­ ط§ظ„ظ‚ط§ط¦ظ…ط©'}
            onPress={() => setMenuOpen((open) => !open)}
            style={styles.mobileMenuButton}
            pressedStyle={styles.mobileButtonPressed}
            hoverStyle={styles.mobileMenuHover}
          >
            <Text style={styles.mobileButtonText}>{menuOpen ? 'ط¥ط؛ظ„ط§ظ‚' : 'ط§ظ„ظ‚ط§ط¦ظ…ط©'}</Text>
          </MotionPressable>
        )}
        {isDesktop ? token ? (
          <View style={styles.accountCluster}>
            <Text style={styles.accountRole}>{roleLabel(role)}</Text>
            <MotionPressable
              accessibilityRole="button"
              onPress={() => router.navigate('/dashboard' as any)}
              style={styles.accountButton}
              pressedStyle={styles.accountButtonPressed}
              hoverStyle={styles.accountButtonHover}
            >
              <Text style={styles.accountButtonText}>ظ„ظˆط­طھظٹ</Text>
            </MotionPressable>
            <MotionPressable
              accessibilityRole="button"
              onPress={() => void logout()}
              style={styles.logoutButton}
              pressedStyle={styles.accountButtonPressed}
              hoverStyle={styles.logoutHover}
            >
              <Text style={styles.logoutText}>ط®ط±ظˆط¬</Text>
            </MotionPressable>
          </View>
        ) : (
          <MotionPressable
            accessibilityRole="button"
            onPress={() => router.navigate('/login' as any)}
            style={styles.accountButton}
            pressedStyle={styles.accountButtonPressed}
            hoverStyle={styles.accountButtonHover}
          >
            <Text style={styles.accountButtonText}>طھط³ط¬ظٹظ„ ط§ظ„ط¯ط®ظˆظ„</Text>
          </MotionPressable>
        ) : null}
        {!isDesktop && menuOpen ? (
          <ScreenEntrance style={styles.mobileNav} duration={240} translateY={-8}>
            {links.map((link) => (
              <HeaderLink
                key={link.href}
                href={link.href}
                label={link.label}
                active={link.active}
                badge={link.badge}
                onPress={closeMenu}
              />
            ))}
            <View style={styles.mobileAccountRow}>
              {token ? (
                <>
                  <MotionPressable accessibilityRole="button" onPress={() => { closeMenu(); void logout(); }} style={styles.mobileAccountButton} pressedStyle={styles.accountButtonPressed} hoverStyle={styles.accountButtonHover}>
                    <Text style={styles.mobileAccountText}>طھط³ط¬ظٹظ„ ط§ظ„ط®ط±ظˆط¬</Text>
                  </MotionPressable>
                  <Text style={styles.mobileRole}>{roleLabel(role)}</Text>
                </>
              ) : (
                <MotionPressable accessibilityRole="button" onPress={() => { closeMenu(); router.navigate('/login' as any); }} style={styles.mobileAccountButton} pressedStyle={styles.accountButtonPressed} hoverStyle={styles.accountButtonHover}>
                  <Text style={styles.mobileAccountText}>طھط³ط¬ظٹظ„ ط§ظ„ط¯ط®ظˆظ„</Text>
                </MotionPressable>
              )}
            </View>
          </ScreenEntrance>
        ) : null}
      </View>
    </View>
  );
}

function HeaderLink({ href, label, active, badge = 0, onPress }: { href: string; label: string; active: boolean; badge?: number; onPress?: () => void }) {
  const router = useRouter();

  return (
    <MotionPressable
      accessibilityRole="link"
      accessibilityLabel={badge > 0 ? `${label}طŒ ${badge} ط¥ط´ط¹ط§ط±ط§طھ ط؛ظٹط± ظ…ظ‚ط±ظˆط،ط©` : label}
      accessibilityState={{ selected: active }}
      onPress={() => {
        onPress?.();
        router.navigate(href as any);
      }}
      style={[styles.navLink, active && styles.navLinkActive]}
      pressedStyle={styles.navLinkPressed}
      hoverStyle={styles.navLinkHover}
    >
      <Text style={[styles.navText, active && styles.navTextActive]}>{label}</Text>
      {badge > 0 ? (
        <PulseBadge style={styles.navBadge}>
          <Text style={styles.navBadgeText}>{badge > 9 ? 'ظ©+' : badge}</Text>
        </PulseBadge>
      ) : null}
      <TabIndicator active={active} color={colors.accent} />
    </MotionPressable>
  );
}

const styles = StyleSheet.create({
  header: {
    backgroundColor: withAlpha(colors.surface, 0.97),
    borderTopWidth: 2,
    borderTopColor: colors.accent,
    borderBottomWidth: 1,
    borderBottomColor: withAlpha(colors.goldDeep, 0.26),
    ...shadows.header,
  },
  inner: {
    ...containerStyle,
    minHeight: 78,
    flexDirection: 'row-reverse',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    paddingVertical: spacing.sm,
  },
  brand: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: spacing.md - 2,
    minHeight: 48,
    paddingHorizontal: 2,
    borderRadius: radii.md,
  },
  brandPressed: { opacity: 0.75 },
  brandHover: { opacity: 0.92 },
  brandCopy: { alignItems: 'flex-end' },
  brandName: {
    color: colors.text,
    fontFamily: fonts.bold,
    fontSize: 19,
    lineHeight: 25,
    textAlign: 'right',
    writingDirection: 'rtl',
  },
  brandSub: {
    color: colors.textMuted,
    fontFamily: fonts.medium,
    fontSize: 10,
    lineHeight: 14,
    marginTop: 1,
    textAlign: 'right',
    writingDirection: 'rtl',
  },
  nav: { flexDirection: 'row-reverse', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'flex-end', gap: spacing.xs },
  navLink: {
    position: 'relative',
    minHeight: 42,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    borderRadius: radii.sm,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  navLinkActive: {
    backgroundColor: colors.accentSoft,
    borderBottomColor: colors.accent,
  },
  navLinkPressed: { backgroundColor: colors.accentSoft, opacity: 0.94 },
  navLinkHover: { backgroundColor: withAlpha(colors.gold, 0.09) },
  navText: {
    color: colors.textSoft,
    fontFamily: fonts.medium,
    fontSize: 12,
    lineHeight: 18,
    writingDirection: 'rtl',
  },
  navTextActive: { color: colors.accentDark, fontFamily: fonts.semiBold },
  navBadge: {
    position: 'absolute',
    top: 2,
    right: 2,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: colors.danger,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navBadgeText: { color: colors.surface, fontFamily: fonts.bold, fontSize: 9, writingDirection: 'rtl' },
  accountButton: {
    minHeight: 42,
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
    borderWidth: 1,
    borderColor: withAlpha(colors.accentDark, 0.35),
    borderRadius: radii.sm,
    backgroundColor: colors.surface,
  },
  accountButtonPressed: { backgroundColor: colors.accentSoft, borderColor: colors.accentDark },
  accountButtonHover: { backgroundColor: colors.accentSoft, borderColor: withAlpha(colors.accent, 0.7) },
  logoutHover: { backgroundColor: colors.accentSoft },
  accountButtonText: {
    color: colors.accentDark,
    fontFamily: fonts.semiBold,
    fontSize: 12,
    lineHeight: 18,
    writingDirection: 'rtl',
  },
  accountCluster: { flexDirection: 'row-reverse', alignItems: 'center', gap: spacing.sm - 1 },
  accountRole: { color: colors.textMuted, fontFamily: fonts.medium, fontSize: 10, writingDirection: 'rtl' },
  adminAccountButton: {
    minHeight: 42,
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
    borderWidth: 1,
    borderColor: withAlpha(colors.accent, 0.5),
    borderRadius: radii.sm,
    backgroundColor: colors.primaryDark,
  },
  adminAccountButtonText: {
    color: colors.accent,
    fontFamily: fonts.semiBold,
    fontSize: 12,
    lineHeight: 18,
    writingDirection: 'rtl',
  },
  logoutButton: {
    minHeight: 42,
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    borderRadius: radii.sm,
    backgroundColor: colors.stone,
  },
  logoutText: {
    color: colors.textSoft,
    fontFamily: fonts.semiBold,
    fontSize: 11,
    writingDirection: 'rtl',
  },
  mobileMenuButton: {
    backgroundColor: colors.accent,
    paddingHorizontal: spacing.lg,
    minHeight: 42,
    borderRadius: radii.sm,
    justifyContent: 'center',
    alignItems: 'center',
  },
  mobileButtonPressed: { backgroundColor: colors.highlight, opacity: 0.94 },
  mobileMenuHover: { backgroundColor: colors.goldDeep },
  mobileButtonText: {
    color: colors.obsidian,
    fontFamily: fonts.semiBold,
    fontSize: 12,
    lineHeight: 18,
    writingDirection: 'rtl',
  },
  mobileNav: {
    width: '100%',
    flexDirection: 'row-reverse',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: spacing.xs,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  mobileAccountRow: {
    width: '100%',
    flexDirection: 'row-reverse',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  mobileAccountButton: {
    minHeight: 40,
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
    borderWidth: 1,
    borderColor: withAlpha(colors.accentDark, 0.35),
    borderRadius: radii.sm,
  },
  mobileAccountText: {
    color: colors.accentDark,
    fontFamily: fonts.semiBold,
    fontSize: 12,
    writingDirection: 'rtl',
  },
  mobileRole: { color: colors.textMuted, fontFamily: fonts.medium, fontSize: 11, writingDirection: 'rtl' },
});
