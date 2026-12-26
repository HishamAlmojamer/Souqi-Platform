import { useRouter } from 'expo-router';
import { useState, useMemo } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { AssistantHeaderButton } from './AssistantIcon';
import { BrandMark } from './BrandMark';
import { LanguageSwitch } from './LanguageSwitch';
import { ThemeSwitch } from './ThemeSwitch';
import { Text } from './Text';
import { MotionPressable, PulseBadge, ScreenEntrance, TabIndicator } from './motion';
import { radii, shadows, spacing, withAlpha } from './palette';
import { containerStyle, useResponsive } from './responsive';
import { fonts } from './typography';
import { useApiQuery } from '@/data/api';
import { homeDestination } from '@/data/navigation';
import { useAuth } from '@/state/AuthContext';
import { useLanguage } from '@/state/LanguageContext';
import { roleLabel, routeAccess } from '@/state/permissions';

import { useTheme } from '@/state/ThemeContext';

type AppHeaderProps = {
  active?: 'home' | 'dashboard' | 'admin' | 'workspace' | 'request' | 'suppliers' | 'factories' | 'marketplace' | 'entrepreneur' | 'wholesale' | 'privateLabel' | 'business' | 'finance' | 'rewards' | 'production' | 'orders' | 'supplier' | 'notifications' | 'assistant' | 'messages' | 'permissions';
};

export function AppHeader({ active }: AppHeaderProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const router = useRouter();
  const { token, role, account, isPlatformAdmin, permissions, hasPermission, logout } = useAuth();
  const { isDesktop, gutter } = useResponsive();
  const { isRTL, t } = useLanguage();
  const [menuOpen, setMenuOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const isAdmin = hasPermission('platform.admin');
  const canAccess = (href: string) => Boolean(token) && routeAccess(href, permissions, isAdmin).status !== 'denied';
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
  const chatsQuery = useApiQuery<{ unreadCount: number }>(
    token ? '/api/support-chats' : null,
    30_000,
    20_000,
  );
  const unreadChats = chatsQuery.data?.unreadCount ?? 0;
  type HeaderItem = {
    key: string;
    href: string;
    label: string;
    group: 'primary' | 'more';
    visible: boolean;
    active: boolean;
    badge: number;
  };

  const links = ([
    { key: 'home', href: '/', label: t('nav.home'), group: 'primary', visible: true, active: active === 'home', badge: 0 },
    { key: 'dashboard', href: '/dashboard', label: t('nav.dashboard'), group: 'primary', visible: canAccess('/dashboard'), active: active === 'dashboard', badge: 0 },
    { key: 'rfq', href: '/rfq/new', label: t('nav.rfqNew'), group: 'primary', visible: canAccess('/rfq/new'), active: active === 'request', badge: 0 },
    { key: 'orders', href: '/orders', label: t('nav.orders'), group: 'primary', visible: canAccess('/orders'), active: active === 'orders', badge: 0 },
    { key: 'supplier', href: '/supplier', label: t('nav.supplierPortal'), group: 'primary', visible: canAccess('/supplier'), active: active === 'supplier', badge: 0 },
    { key: 'admin', href: '/admin', label: t('nav.admin'), group: 'primary', visible: isAdmin, active: active === 'admin', badge: pendingApprovals },
    { key: 'notifications', href: '/notifications', label: t('nav.notifications'), group: 'primary', visible: canAccess('/notifications'), active: active === 'notifications', badge: unreadCount },
    { key: 'messages', href: '/messages', label: t('nav.messages'), group: 'primary', visible: canAccess('/messages'), active: active === 'messages', badge: unreadChats },
    { key: 'permissions', href: '/permissions', label: 'صلاحياتي', group: 'more', visible: canAccess('/permissions'), active: active === 'permissions', badge: 0 },
    { key: 'marketplace', href: '/marketplace', label: t('nav.marketplace'), group: 'more', visible: canAccess('/marketplace'), active: active === 'marketplace', badge: 0 },
    { key: 'suppliers', href: '/suppliers', label: t('nav.suppliers'), group: 'more', visible: canAccess('/suppliers'), active: active === 'suppliers', badge: 0 },
    { key: 'factories', href: '/factories', label: t('nav.factories'), group: 'more', visible: canAccess('/factories'), active: active === 'factories', badge: 0 },
    { key: 'production', href: '/production', label: t('nav.production'), group: 'more', visible: canAccess('/production'), active: active === 'production', badge: 0 },
    { key: 'wholesale', href: '/wholesale', label: t('nav.wholesale'), group: 'more', visible: canAccess('/wholesale'), active: active === 'wholesale', badge: 0 },
    { key: 'private-label', href: '/private-label', label: t('nav.privateLabel'), group: 'more', visible: canAccess('/private-label'), active: active === 'privateLabel', badge: 0 },
    { key: 'business', href: '/business', label: t('nav.business'), group: 'more', visible: canAccess('/business'), active: active === 'business', badge: 0 },
    { key: 'finance', href: '/finance', label: t('nav.finance'), group: 'more', visible: canAccess('/finance'), active: active === 'finance', badge: 0 },
    { key: 'entrepreneur', href: '/entrepreneur', label: t('nav.entrepreneur'), group: 'more', visible: canAccess('/entrepreneur'), active: active === 'entrepreneur', badge: 0 },
    { key: 'rewards', href: '/rewards', label: t('nav.rewards'), group: 'more', visible: canAccess('/rewards'), active: active === 'rewards', badge: 0 },
  ] as HeaderItem[]).filter((link) => link.visible);
  const primaryLinks = links.filter((link) => link.group === 'primary');
  const moreLinks = links.filter((link) => link.group === 'more');
  const closeMenu = () => setMenuOpen(false);

  return (
    <View style={styles.header}>
      <View style={[styles.inner, { paddingHorizontal: gutter, flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
        <MotionPressable
          accessibilityRole="button"
          accessibilityLabel={t('nav.homeA11y')}
          onPress={() => router.navigate('/')}
          style={[styles.brand, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}
          pressedStyle={styles.brandPressed}
          hoverStyle={styles.brandHover}
        >
          <BrandMark size={isDesktop ? 44 : 38} />
          <View style={[styles.brandCopy, { alignItems: isRTL ? 'flex-end' : 'flex-start' }]}>
            <Text style={styles.brandName}>سفير</Text>
            <Text style={styles.brandSub}>للتصنيع والتوريد</Text>
          </View>
        </MotionPressable>
        {isDesktop ? (
          <View style={[styles.nav, { flexDirection: isRTL ? 'row-reverse' : 'row', justifyContent: isRTL ? 'flex-end' : 'flex-start' }]}>
            {primaryLinks.map((link) => (
              <HeaderLink key={link.key} href={link.href} label={link.label} active={link.active} badge={link.badge} />
            ))}
            {moreLinks.length > 0 ? (
              <MotionPressable
                accessibilityRole="button"
                accessibilityState={{ expanded: moreOpen }}
                onPress={() => setMoreOpen((open) => !open)}
                style={[styles.navLink, moreOpen && styles.navLinkActive]}
                pressedStyle={styles.navLinkPressed}
                hoverStyle={styles.navLinkHover}
              >
                <Text style={[styles.navText, moreOpen && styles.navTextActive]}>{t('nav.more')}</Text>
              </MotionPressable>
            ) : null}
          </View>
        ) : (
          <MotionPressable
            accessibilityRole="button"
            accessibilityLabel={menuOpen ? t('nav.close') : t('nav.menu')}
            accessibilityState={{ expanded: menuOpen }}
            onPress={() => setMenuOpen((open) => !open)}
            style={styles.mobileMenuButton}
            pressedStyle={styles.mobileButtonPressed}
            hoverStyle={styles.mobileMenuHover}
          >
            <Text style={styles.mobileButtonText}>{menuOpen ? t('nav.close') : t('nav.menu')}</Text>
          </MotionPressable>
        )}
        <View style={[styles.languageSlot, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
          <AssistantHeaderButton active={active === 'assistant'} />
          <ThemeSwitch compact={!isDesktop} />
          <LanguageSwitch compact={!isDesktop} />
        </View>
        {isDesktop ? token ? (
          <View style={[styles.accountCluster, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
            <Text style={styles.accountRole}>{roleLabel(role)}</Text>
            <MotionPressable
              accessibilityRole="button"
              onPress={() => router.navigate(homeDestination({ account, role, isPlatformAdmin, permissions }) as any)}
              style={styles.accountButton}
              pressedStyle={styles.accountButtonPressed}
              hoverStyle={styles.accountButtonHover}
            >
              <Text style={styles.accountButtonText}>{t('nav.dashboard')}</Text>
            </MotionPressable>
            <MotionPressable
              accessibilityRole="button"
              onPress={() => void logout()}
              style={styles.logoutButton}
              pressedStyle={styles.accountButtonPressed}
              hoverStyle={styles.logoutHover}
            >
              <Text style={styles.logoutText}>{t('nav.logout')}</Text>
            </MotionPressable>
          </View>
        ) : (
          <View style={[styles.accountCluster, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
            <MotionPressable
              accessibilityRole="button"
              onPress={() => router.navigate('/login' as any)}
              style={styles.accountButton}
              pressedStyle={styles.accountButtonPressed}
              hoverStyle={styles.accountButtonHover}
            >
              <Text style={styles.accountButtonText}>{t('nav.login')}</Text>
            </MotionPressable>
            <MotionPressable
              accessibilityRole="button"
              onPress={() => router.navigate('/register' as any)}
              style={styles.registerButton}
              pressedStyle={styles.registerButtonPressed}
              hoverStyle={styles.registerButtonHover}
            >
              <Text style={styles.registerButtonText}>{t('auth.register')}</Text>
            </MotionPressable>
          </View>
        ) : null}
        {!isDesktop && menuOpen ? (
          <ScreenEntrance style={styles.mobileNav} duration={240} translateY={-8}>
            <ScrollView contentContainerStyle={styles.mobileNavContent} showsVerticalScrollIndicator={false}>
              {primaryLinks.map((link) => (
                <HeaderLink
                  key={link.key}
                  href={link.href}
                  label={link.label}
                  active={link.active}
                  badge={link.badge}
                  onPress={closeMenu}
                />
              ))}
              {moreLinks.length > 0 ? (
                <>
                  <MotionPressable
                    accessibilityRole="button"
                    accessibilityState={{ expanded: moreOpen }}
                    onPress={() => setMoreOpen((open) => !open)}
                    style={[styles.navLink, moreOpen && styles.navLinkActive]}
                    pressedStyle={styles.navLinkPressed}
                    hoverStyle={styles.navLinkHover}
                  >
                    <Text style={[styles.navText, moreOpen && styles.navTextActive]}>{t('nav.more')}</Text>
                  </MotionPressable>
                  {moreOpen ? moreLinks.map((link) => (
                    <HeaderLink
                      key={link.key}
                      href={link.href}
                      label={link.label}
                      active={link.active}
                      badge={link.badge}
                      onPress={closeMenu}
                    />
                  )) : null}
                </>
              ) : null}
            </ScrollView>
            <View style={[styles.mobileAccountRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
              {token ? (
                <>
                  <MotionPressable accessibilityRole="button" onPress={() => { closeMenu(); void logout(); }} style={styles.mobileAccountButton} pressedStyle={styles.accountButtonPressed} hoverStyle={styles.accountButtonHover}>
                    <Text style={styles.mobileAccountText}>{t('nav.logout')}</Text>
                  </MotionPressable>
                  <Text style={styles.mobileRole}>{roleLabel(role)}</Text>
                </>
              ) : (
                <View style={[styles.mobileAccountRow, { flexDirection: isRTL ? 'row-reverse' : 'row', justifyContent: 'flex-start', marginTop: 0 }]}>
                  <MotionPressable accessibilityRole="button" onPress={() => { closeMenu(); router.navigate('/login' as any); }} style={styles.mobileAccountButton} pressedStyle={styles.accountButtonPressed} hoverStyle={styles.accountButtonHover}>
                    <Text style={styles.mobileAccountText}>{t('nav.login')}</Text>
                  </MotionPressable>
                  <MotionPressable accessibilityRole="button" onPress={() => { closeMenu(); router.navigate('/register' as any); }} style={styles.mobileRegisterButton} pressedStyle={styles.registerButtonPressed} hoverStyle={styles.registerButtonHover}>
                    <Text style={styles.mobileRegisterText}>{t('auth.register')}</Text>
                  </MotionPressable>
                </View>
              )}
            </View>
          </ScreenEntrance>
        ) : null}
        {isDesktop && moreOpen && moreLinks.length > 0 ? (
          <View style={[styles.mobileNav, styles.desktopMoreRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
            {moreLinks.map((link) => (
              <HeaderLink key={link.key} href={link.href} label={link.label} active={link.active} badge={link.badge} />
            ))}
          </View>
        ) : null}
      </View>
    </View>
  );
}

function HeaderLink({ href, label, active, badge = 0, onPress }: { href: string; label: string; active: boolean; badge?: number; onPress?: () => void }) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const router = useRouter();
  const { language, t } = useLanguage();

  return (
    <MotionPressable
      accessibilityRole="link"
      accessibilityLabel={badge > 0 ? `${label}، ${badge} ${t('nav.unread')}` : label}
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
          <Text style={styles.navBadgeText}>{badge > 9 ? (language === 'ar' ? '٩+' : '9+') : badge}</Text>
        </PulseBadge>
      ) : null}
      <TabIndicator active={active} color={colors.accent} />
    </MotionPressable>
  );
}

function makeStyles(colors: any) {
  return StyleSheet.create({
  header: {
    // Keep the header (and its dropdown menus) above screen content on web and native.
    position: 'relative',
    zIndex: 50,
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
    borderBottomColor: colors.transparent,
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
  registerButton: {
    minHeight: 42,
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
    borderRadius: radii.sm,
    backgroundColor: colors.buttonPrimaryBg,
    borderWidth: 1,
    borderColor: withAlpha(colors.accent, 0.4),
  },
  registerButtonPressed: { opacity: 0.9, transform: [{ scale: 0.99 }] },
  registerButtonHover: { opacity: 0.95 },
  registerButtonText: {
    color: colors.buttonPrimaryText,
    fontFamily: fonts.semiBold,
    fontSize: 12,
    lineHeight: 18,
    writingDirection: 'rtl',
  },
  accountCluster: { flexDirection: 'row-reverse', alignItems: 'center', gap: spacing.sm - 1 },
  languageSlot: { alignItems: 'center', justifyContent: 'center', gap: spacing.sm },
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
    backgroundColor: colors.buttonPrimaryBg,
    paddingHorizontal: spacing.lg,
    minHeight: 42,
    borderRadius: radii.sm,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: withAlpha(colors.accent, 0.25),
  },
  mobileButtonPressed: { opacity: 0.9 },
  mobileMenuHover: { opacity: 0.95 },
  mobileButtonText: {
    color: colors.buttonPrimaryText,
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
  mobileNavContent: {
    flexDirection: 'row-reverse',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'flex-start',
    gap: spacing.xs,
    maxHeight: 260,
  },
  desktopMoreRow: {
    paddingTop: spacing.xs,
    marginTop: -spacing.xs,
    borderTopWidth: 0,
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
  mobileRegisterButton: {
    minHeight: 40,
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
    borderRadius: radii.sm,
    backgroundColor: colors.buttonPrimaryBg,
    borderWidth: 1,
    borderColor: withAlpha(colors.accent, 0.4),
  },
  mobileRegisterText: {
    color: colors.buttonPrimaryText,
    fontFamily: fonts.semiBold,
    fontSize: 12,
    writingDirection: 'rtl',
  },
  mobileRole: { color: colors.textMuted, fontFamily: fonts.medium, fontSize: 11, writingDirection: 'rtl' },
});
}
