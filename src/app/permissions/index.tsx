import { Link } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from '@/components/b2b/rn';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppHeader } from '@/components/b2b/AppHeader';
import { MotionPressable, ScreenEntrance } from '@/components/b2b/motion';
import { radii, spacing, withAlpha } from '@/components/b2b/palette';
import { containerStyle, useResponsive } from '@/components/b2b/responsive';
import { fonts } from '@/components/b2b/typography';
import { useAuth } from '@/state/AuthContext';
import {
  ACCOUNT_TYPE_PROFILES,
  PERMISSION_KEYS,
  PERMISSION_META,
  ROLE_PERMISSION_KEYS,
  ROUTE_PERMISSIONS,
  accountProfileFor,
  effectivePermissions,
  normalizeAccountType,
  permissionDescription,
  permissionGroup,
  permissionLabel,
  roleLabel,
  routeAccess,
  type PermissionKey,
  type RegistrationKind,
} from '@/state/permissions';
import { useTheme } from '@/state/ThemeContext';

type Tab = 'mine' | 'compare' | 'routes';
type PreviewKind = RegistrationKind | 'PLATFORM_ADMIN';

const TABS: readonly { key: Tab; label: string; glyph: string }[] = [
  { key: 'mine', label: 'صلاحياتي', glyph: '✓' },
  { key: 'compare', label: 'مقارنة أنواع الحسابات', glyph: '⇄' },
  { key: 'routes', label: 'مساراتي المسموحة', glyph: '◈' },
];

export default function PermissionsScreen() {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const { gutter } = useResponsive();
  const {
    account,
    role,
    isPlatformAdmin,
    permissions,
    memberships,
    activeOrganization,
    selectOrganization,
  } = useAuth();

  const [tab, setTab] = useState<Tab>('mine');
  const [query, setQuery] = useState('');
  const [group, setGroup] = useState<string>('الكل');
  const [previewKind, setPreviewKind] = useState<PreviewKind>('FACTORY');
  const [switching, setSwitching] = useState(false);

  const profile = accountProfileFor(account?.registrationKind);
  const accountTypeLabel = normalizeAccountType(account?.accountType) === 'SUPPLIER'
    ? 'حساب مورد / مصنع'
    : 'حساب مشتري / تجارة';

  const groups = useMemo(() => {
    const unique = new Set(permissions.map((permission) => permissionGroup(permission)));
    return ['الكل', ...Array.from(unique)];
  }, [permissions]);

  const filteredPermissions = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return permissions.filter((permission) => {
      if (group !== 'الكل' && permissionGroup(permission) !== group) return false;
      if (!needle) return true;
      return (
        permissionLabel(permission).toLowerCase().includes(needle)
        || permissionDescription(permission).toLowerCase().includes(needle)
        || permission.toLowerCase().includes(needle)
      );
    });
  }, [permissions, query, group]);

  const allowedRoutes = useMemo(() => ROUTE_PERMISSIONS.filter(
    (rule) => routeAccess(rule.prefix, permissions, isPlatformAdmin).status !== 'denied',
  ), [permissions, isPlatformAdmin]);

  const lockedRoutes = useMemo(() => ROUTE_PERMISSIONS.filter(
    (rule) => routeAccess(rule.prefix, permissions, isPlatformAdmin).status === 'denied',
  ), [permissions, isPlatformAdmin]);

  const previewPermissions = useMemo<readonly PermissionKey[]>(() => {
    if (previewKind === 'PLATFORM_ADMIN') return PERMISSION_KEYS;
    return effectivePermissions({
      role: ACCOUNT_TYPE_PROFILES.find((item) => item.kind === previewKind)?.businessRole ?? 'MEMBER',
      registrationKind: previewKind,
    });
  }, [previewKind]);

  const missingForMe = useMemo(
    () => previewPermissions.filter((permission) => !permissions.includes(permission)),
    [previewPermissions, permissions],
  );
  const extraForMe = useMemo(
    () => permissions.filter((permission) => !previewPermissions.includes(permission)),
    [permissions, previewPermissions],
  );

  const handleSwitchOrganization = async (organizationId: string) => {
    setSwitching(true);
    try {
      await selectOrganization(organizationId);
    } finally {
      setSwitching(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <AppHeader active="permissions" />
      <ScrollView contentContainerStyle={[styles.page, { paddingHorizontal: gutter }]} showsVerticalScrollIndicator={false}>
        <ScreenEntrance style={styles.content}>
          <View style={styles.hero}>
            <View style={styles.heroTop}>
              <View style={styles.heroGlyph}><Text style={styles.heroGlyphText}>{profile?.glyph ?? '◈'}</Text></View>
              <View style={styles.heroCopy}>
                <Text style={styles.kicker}>مركز الصلاحيات التفاعلي</Text>
                <Text style={styles.title}>{profile?.titleAr ?? 'حساب سفير'}</Text>
                <Text style={styles.summary}>{profile?.summaryAr ?? 'تُوزّع الصلاحيات وفق نوع حسابك وأدوارك في المؤسسات النشطة.'}</Text>
              </View>
            </View>
            <View style={styles.badgeRow}>
              <View style={styles.badge}><Text style={styles.badgeText}>الدور: {roleLabel(role)}</Text></View>
              <View style={styles.badge}><Text style={styles.badgeText}>{accountTypeLabel}</Text></View>
              {activeOrganization ? (
                <View style={styles.badge}><Text style={styles.badgeText}>{activeOrganization.displayName}</Text></View>
              ) : null}
              <View style={styles.badgeGold}>
                <Text style={styles.badgeGoldText}>{permissions.length} صلاحية فعّالة</Text>
              </View>
            </View>
          </View>

          {memberships.length > 1 ? (
            <View style={styles.block}>
              <Text style={styles.blockTitle}>تبديل المؤسسة النشطة</Text>
              <Text style={styles.blockSub}>تتغير صلاحياتك تلقائياً عند الانتقال بين مؤسساتك بأدوار مختلفة.</Text>
              <View style={styles.orgRow}>
                {memberships.map((membership) => {
                  const selected = membership.organization.id === activeOrganization?.id;
                  return (
                    <MotionPressable
                      key={membership.id}
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                      disabled={switching}
                      onPress={() => { void handleSwitchOrganization(membership.organization.id); }}
                      style={[styles.orgChip, selected && styles.orgChipActive]}
                      pressedStyle={styles.orgChipActive}
                    >
                      <Text style={[styles.orgName, selected && styles.orgNameActive]}>{membership.organization.displayName}</Text>
                      <Text style={[styles.orgRole, selected && styles.orgRoleActive]}>
                        {roleLabel(membership.role)} · {membership.organization.type === 'SUPPLIER' ? 'مورد' : 'مشتري'}
                      </Text>
                    </MotionPressable>
                  );
                })}
              </View>
            </View>
          ) : null}

          <View style={styles.tabs}>
            {TABS.map((item) => {
              const selected = tab === item.key;
              return (
                <MotionPressable
                  key={item.key}
                  accessibilityRole="tab"
                  accessibilityState={{ selected }}
                  onPress={() => setTab(item.key)}
                  style={[styles.tabButton, selected && styles.tabButtonActive]}
                  pressedStyle={styles.tabButtonActive}
                >
                  <Text style={[styles.tabGlyph, selected && styles.tabGlyphActive]}>{item.glyph}</Text>
                  <Text style={[styles.tabText, selected && styles.tabTextActive]}>{item.label}</Text>
                </MotionPressable>
              );
            })}
          </View>

          {tab === 'mine' ? (
            <View style={styles.block}>
              <View style={styles.searchWrap}>
                <TextInput
                  accessibilityLabel="ابحث في صلاحياتك"
                  value={query}
                  onChangeText={setQuery}
                  placeholder="ابحث باسم الصلاحية أو المجموعة…"
                  placeholderTextColor={colors.textMuted}
                  style={styles.searchInput}
                  textAlign="right"
                />
                {query ? (
                  <MotionPressable accessibilityRole="button" onPress={() => setQuery('')} style={styles.clearButton}>
                    <Text style={styles.clearText}>✕</Text>
                  </MotionPressable>
                ) : null}
              </View>
              <View style={styles.chips}>
                {groups.map((item) => {
                  const selected = group === item;
                  return (
                    <MotionPressable
                      key={item}
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                      onPress={() => setGroup(item)}
                      style={[styles.filterChip, selected && styles.filterChipActive]}
                      pressedStyle={styles.filterChipActive}
                    >
                      <Text style={[styles.filterChipText, selected && styles.filterChipTextActive]}>{item}</Text>
                    </MotionPressable>
                  );
                })}
              </View>
              <View style={styles.countRow}>
                <Text style={styles.countText}>عرض {filteredPermissions.length} من {permissions.length} صلاحية</Text>
                <Text style={styles.countNote}>مطبّقة على الواجهة والخادم</Text>
              </View>
              <View style={styles.permissionList}>
                {filteredPermissions.map((permission) => {
                  const meta = PERMISSION_META[permission];
                  return (
                    <View key={permission} style={styles.permissionCard}>
                      <View style={styles.check}><Text style={styles.checkText}>✓</Text></View>
                      <View style={styles.permissionCopy}>
                        <Text style={styles.permissionTitle}>{permissionLabel(permission)}</Text>
                        <Text style={styles.permissionDescription}>{meta?.description ?? permissionDescription(permission)}</Text>
                        <Text style={styles.permissionMeta}>{permissionGroup(permission)} · {permission}</Text>
                      </View>
                    </View>
                  );
                })}
                {filteredPermissions.length === 0 ? (
                  <Text style={styles.empty}>لا توجد صلاحيات مطابقة لبحثك.</Text>
                ) : null}
              </View>
            </View>
          ) : null}

          {tab === 'compare' ? (
            <View style={styles.block}>
              <Text style={styles.blockTitle}>كيف توزّع الصلاحيات حسب نوع الحساب؟</Text>
              <Text style={styles.blockSub}>اختر نوع حساب لمعاينة صلاحياته ومقارنتها بصلاحياتك الحالية قبل التسجيل أو عند تقييم وصول فريقك.</Text>
              <View style={styles.previewGrid}>
                {ACCOUNT_TYPE_PROFILES.map((item) => (
                  <MotionPressable
                    key={item.kind}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: previewKind === item.kind }}
                    onPress={() => setPreviewKind(item.kind)}
                    style={[styles.previewButton, previewKind === item.kind && styles.previewButtonActive]}
                    pressedStyle={styles.previewButtonActive}
                  >
                    <Text style={styles.previewGlyph}>{item.glyph}</Text>
                    <Text style={[styles.previewTitle, previewKind === item.kind && styles.previewTitleActive]}>{item.titleAr}</Text>
                    <Text style={styles.previewCount}>{ROLE_PERMISSION_KEYS[item.businessRole].length} صلاحية</Text>
                  </MotionPressable>
                ))}
                <MotionPressable
                  accessibilityRole="radio"
                  accessibilityState={{ selected: previewKind === 'PLATFORM_ADMIN' }}
                  onPress={() => setPreviewKind('PLATFORM_ADMIN')}
                  style={[styles.previewButton, previewKind === 'PLATFORM_ADMIN' && styles.previewButtonActive]}
                  pressedStyle={styles.previewButtonActive}
                >
                  <Text style={styles.previewGlyph}>★</Text>
                  <Text style={[styles.previewTitle, previewKind === 'PLATFORM_ADMIN' && styles.previewTitleActive]}>مدير المنصة</Text>
                  <Text style={styles.previewCount}>{PERMISSION_KEYS.length} صلاحية</Text>
                </MotionPressable>
              </View>
              <View style={styles.summaryStrip}>
                <Text style={styles.summaryStripText}>
                  {previewKind === 'PLATFORM_ADMIN' ? 'صلاحيات مدير المنصة' : ACCOUNT_TYPE_PROFILES.find((item) => item.kind === previewKind)?.titleAr}
                  {' · '}{previewPermissions.length} صلاحية · الفرق عن حسابك: {missingForMe.length} إضافية / {extraForMe.length} خاصة بك
                </Text>
              </View>
              <Text style={styles.diffHeading}>صلاحيات هذا النوع غير المتاحة لك</Text>
              <View style={styles.diffList}>
                {missingForMe.length > 0 ? missingForMe.map((permission) => (
                  <View key={permission} style={styles.diffChip}>
                    <Text style={styles.diffChipText}>{permissionLabel(permission)}</Text>
                  </View>
                )) : <Text style={styles.empty}>لا توجد صلاحيات إضافية لهذا النوع عن حسابك.</Text>}
              </View>
              <Text style={styles.diffHeading}>صلاحياتك غير المتاحة لهذا النوع</Text>
              <View style={styles.diffList}>
                {extraForMe.length > 0 ? extraForMe.map((permission) => (
                  <View key={permission} style={[styles.diffChip, styles.diffChipMine]}>
                    <Text style={styles.diffChipText}>{permissionLabel(permission)}</Text>
                  </View>
                )) : <Text style={styles.empty}>جميع صلاحياتك مشمولة في هذا النوع.</Text>}
              </View>
            </View>
          ) : null}

          {tab === 'routes' ? (
            <View style={styles.block}>
              <Text style={styles.blockTitle}>الأقسام التي يمكنك دخولها</Text>
              <Text style={styles.blockSub}>تُشتق القائمة مباشرة من مصفوفة الصلاحيات نفسها التي تحمي المسارات على الخادم والواجهة.</Text>
              <View style={styles.routeGrid}>
                {allowedRoutes.map((rule) => (
                  <Link key={rule.prefix} href={rule.prefix as any} asChild>
                    <MotionPressable accessibilityRole="link" style={styles.routeCard} pressedStyle={styles.routePressed}>
                      <View style={styles.routeIcon}><Text style={styles.routeIconText}>✓</Text></View>
                      <View style={styles.routeCopy}>
                        <Text style={styles.routeTitle}>{rule.labelAr}</Text>
                        <Text style={styles.routePath}>{rule.prefix}</Text>
                      </View>
                      <Text style={styles.routeArrow}>←</Text>
                    </MotionPressable>
                  </Link>
                ))}
              </View>
              {lockedRoutes.length > 0 ? (
                <>
                  <Text style={styles.diffHeading}>أقسام محجوبة عن نوع حسابك ({lockedRoutes.length})</Text>
                  <View style={styles.lockedList}>
                    {lockedRoutes.map((rule) => (
                      <View key={rule.prefix} style={styles.lockedItem}>
                        <Text style={styles.lockedTitle}>{rule.labelAr}</Text>
                        <Text style={styles.lockedNote}>يتطلب: {rule.any.map((permission) => permissionLabel(permission)).join(' أو ')}</Text>
                      </View>
                    ))}
                  </View>
                </>
              ) : null}
            </View>
          ) : null}

          <Text style={styles.footer}>سفير · توزيع الصلاحيات حسب نوع الحساب والدور والمؤسسة النشطة</Text>
        </ScreenEntrance>
      </ScrollView>
    </SafeAreaView>
  );
}

function makeStyles(colors: ReturnType<typeof useTheme>['colors']) {
  return StyleSheet.create({
    safeArea: { flex: 1, backgroundColor: colors.pageBg },
    page: { paddingBottom: 44 },
    content: { ...containerStyle, paddingTop: spacing.lg },
    hero: {
      backgroundColor: colors.primary,
      borderRadius: radii.lg,
      padding: spacing.lg,
      marginBottom: spacing.lg,
    },
    heroTop: { flexDirection: 'row-reverse', alignItems: 'flex-start', gap: spacing.md },
    heroGlyph: {
      width: 54,
      height: 54,
      borderRadius: radii.md,
      borderWidth: 1,
      borderColor: withAlpha(colors.goldLight, 0.6),
      alignItems: 'center',
      justifyContent: 'center',
    },
    heroGlyphText: { color: colors.goldLight, fontSize: 26, fontFamily: fonts.bold },
    heroCopy: { flex: 1 },
    kicker: { color: colors.goldLight, fontSize: 11, fontFamily: fonts.semiBold, marginBottom: 4 },
    title: { color: colors.onDark, fontSize: 22, fontFamily: fonts.bold, marginBottom: 6 },
    summary: { color: withAlpha(colors.onDark, 0.82), fontSize: 12.5, lineHeight: 21 },
    badgeRow: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 8, marginTop: spacing.md },
    badge: {
      backgroundColor: withAlpha(colors.onDark, 0.12),
      borderRadius: radii.sm,
      paddingHorizontal: 10,
      paddingVertical: 6,
    },
    badgeText: { color: colors.onDark, fontSize: 11, fontFamily: fonts.medium },
    badgeGold: {
      backgroundColor: withAlpha(colors.goldLight, 0.2),
      borderWidth: 1,
      borderColor: withAlpha(colors.goldLight, 0.5),
      borderRadius: radii.sm,
      paddingHorizontal: 10,
      paddingVertical: 6,
    },
    badgeGoldText: { color: colors.goldLight, fontSize: 11, fontFamily: fonts.bold },
    block: {
      backgroundColor: colors.cardBg,
      borderWidth: 1,
      borderColor: colors.cardBorder,
      borderRadius: radii.lg,
      padding: spacing.md,
      marginBottom: spacing.lg,
    },
    blockTitle: { fontSize: 16, color: colors.text, fontFamily: fonts.bold, marginBottom: 4 },
    blockSub: { fontSize: 12, color: colors.textSoft, lineHeight: 20, marginBottom: spacing.md },
    orgRow: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 10 },
    orgChip: {
      minWidth: 160,
      flexGrow: 1,
      backgroundColor: colors.pageBg,
      borderWidth: 1,
      borderColor: colors.cardBorder,
      borderRadius: radii.md,
      padding: 12,
    },
    orgChipActive: { borderColor: colors.primary, backgroundColor: withAlpha(colors.goldLight, 0.12) },
    orgName: { fontSize: 13, color: colors.text, fontFamily: fonts.semiBold, marginBottom: 3 },
    orgNameActive: { color: colors.primaryDark },
    orgRole: { fontSize: 11, color: colors.textMuted },
    orgRoleActive: { color: colors.goldDeep },
    tabs: { flexDirection: 'row-reverse', gap: 8, marginBottom: spacing.lg, flexWrap: 'wrap' },
    tabButton: {
      flexGrow: 1,
      minWidth: 120,
      flexDirection: 'row-reverse',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      backgroundColor: colors.cardBg,
      borderWidth: 1,
      borderColor: colors.cardBorder,
      borderRadius: radii.md,
      paddingVertical: 11,
      paddingHorizontal: 12,
    },
    tabButtonActive: { backgroundColor: colors.primary, borderColor: colors.primary },
    tabGlyph: { fontSize: 13, color: colors.goldDeep },
    tabGlyphActive: { color: colors.goldLight },
    tabText: { fontSize: 12.5, color: colors.text, fontFamily: fonts.semiBold },
    tabTextActive: { color: colors.onDark, fontFamily: fonts.bold },
    searchWrap: {
      flexDirection: 'row-reverse',
      alignItems: 'center',
      backgroundColor: colors.pageBg,
      borderWidth: 1,
      borderColor: colors.cardBorder,
      borderRadius: radii.md,
      marginBottom: spacing.md,
    },
    searchInput: { flex: 1, paddingHorizontal: 14, paddingVertical: 12, color: colors.text, fontSize: 13 },
    clearButton: { paddingHorizontal: 12 },
    clearText: { color: colors.textMuted, fontSize: 14 },
    chips: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 8, marginBottom: spacing.md },
    filterChip: {
      borderWidth: 1,
      borderColor: colors.cardBorder,
      backgroundColor: colors.pageBg,
      borderRadius: 20,
      paddingHorizontal: 12,
      paddingVertical: 6,
    },
    filterChipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
    filterChipText: { fontSize: 11.5, color: colors.textSoft, fontFamily: fonts.medium },
    filterChipTextActive: { color: colors.onDark, fontFamily: fonts.semiBold },
    countRow: { flexDirection: 'row-reverse', justifyContent: 'space-between', marginBottom: 12 },
    countText: { fontSize: 12, color: colors.text, fontFamily: fonts.semiBold },
    countNote: { fontSize: 11, color: colors.goldDeep },
    permissionList: { gap: 9 },
    permissionCard: {
      flexDirection: 'row-reverse',
      alignItems: 'flex-start',
      gap: 10,
      backgroundColor: colors.pageBg,
      borderWidth: 1,
      borderColor: colors.cardBorder,
      borderRadius: radii.md,
      padding: 12,
    },
    check: {
      width: 24,
      height: 24,
      borderRadius: 8,
      backgroundColor: withAlpha(colors.success, 0.14),
      alignItems: 'center',
      justifyContent: 'center',
    },
    checkText: { color: colors.success, fontSize: 12, fontFamily: fonts.bold },
    permissionCopy: { flex: 1 },
    permissionTitle: { fontSize: 13, color: colors.text, fontFamily: fonts.semiBold, marginBottom: 2 },
    permissionDescription: { fontSize: 11.5, color: colors.textSoft, lineHeight: 18 },
    permissionMeta: { fontSize: 10, color: colors.textMuted, marginTop: 4, writingDirection: 'ltr', textAlign: 'right' },
    previewGrid: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 9, marginBottom: spacing.md },
    previewButton: {
      width: '31%',
      minWidth: 104,
      flexGrow: 1,
      backgroundColor: colors.pageBg,
      borderWidth: 1,
      borderColor: colors.cardBorder,
      borderRadius: radii.md,
      padding: 11,
      alignItems: 'center',
    },
    previewButtonActive: { borderColor: colors.primary, backgroundColor: withAlpha(colors.goldLight, 0.14) },
    previewGlyph: { fontSize: 20, color: colors.goldDeep, marginBottom: 4 },
    previewTitle: { fontSize: 11.5, color: colors.text, fontFamily: fonts.semiBold, textAlign: 'center' },
    previewTitleActive: { color: colors.primaryDark, fontFamily: fonts.bold },
    previewCount: { fontSize: 10, color: colors.textMuted, marginTop: 3 },
    summaryStrip: {
      backgroundColor: withAlpha(colors.goldLight, 0.12),
      borderWidth: 1,
      borderColor: withAlpha(colors.goldDeep, 0.25),
      borderRadius: radii.md,
      padding: 12,
      marginBottom: spacing.md,
    },
    summaryStripText: { fontSize: 12, color: colors.text, fontFamily: fonts.semiBold, lineHeight: 20 },
    diffHeading: { fontSize: 12.5, color: colors.text, fontFamily: fonts.bold, marginBottom: 9, marginTop: 6 },
    diffList: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 7, marginBottom: 14 },
    diffChip: {
      backgroundColor: colors.pageBg,
      borderWidth: 1,
      borderColor: colors.cardBorder,
      borderRadius: 8,
      paddingHorizontal: 10,
      paddingVertical: 6,
    },
    diffChipMine: { borderColor: withAlpha(colors.success, 0.45), backgroundColor: withAlpha(colors.success, 0.08) },
    diffChipText: { fontSize: 11, color: colors.textSoft },
    empty: { fontSize: 12, color: colors.textMuted, lineHeight: 19 },
    routeGrid: { gap: 9 },
    routeCard: {
      flexDirection: 'row-reverse',
      alignItems: 'center',
      gap: 10,
      backgroundColor: colors.pageBg,
      borderWidth: 1,
      borderColor: colors.cardBorder,
      borderRadius: radii.md,
      padding: 12,
    },
    routePressed: { opacity: 0.8 },
    routeIcon: {
      width: 26,
      height: 26,
      borderRadius: 8,
      backgroundColor: withAlpha(colors.success, 0.14),
      alignItems: 'center',
      justifyContent: 'center',
    },
    routeIconText: { color: colors.success, fontSize: 12, fontFamily: fonts.bold },
    routeCopy: { flex: 1 },
    routeTitle: { fontSize: 13, color: colors.text, fontFamily: fonts.semiBold },
    routePath: { fontSize: 10, color: colors.textMuted, writingDirection: 'ltr', textAlign: 'right' },
    routeArrow: { fontSize: 16, color: colors.goldDeep },
    lockedList: { gap: 7 },
    lockedItem: {
      backgroundColor: colors.pageBg,
      borderWidth: 1,
      borderColor: colors.cardBorder,
      borderRadius: radii.md,
      padding: 10,
      flexDirection: 'row-reverse',
      justifyContent: 'space-between',
      flexWrap: 'wrap',
      gap: 6,
    },
    lockedTitle: { fontSize: 12, color: colors.textMuted, fontFamily: fonts.medium },
    lockedNote: { fontSize: 10.5, color: colors.textMuted },
    footer: { textAlign: 'center', fontSize: 11, color: colors.textMuted, marginTop: spacing.lg },
  });
}
