import { Link } from 'expo-router';
import { useMemo, useState } from 'react';
import { Animated, StyleSheet, Text, TextInput, View } from '@/components/b2b/rn';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ApiFeedback } from '@/components/b2b/ApiFeedback';
import { AppHeader } from '@/components/b2b/AppHeader';
import { MotionPressable, ScreenEntrance, Stagger, useEntranceStyle } from '@/components/b2b/motion';
import { containerStyle, useResponsive } from '@/components/b2b/responsive';
import { RefreshScrollView } from '@/components/b2b/ui';
import { formatNumber, statusInfo, useApiQuery, VERIFICATION_STATUS } from '@/data/api';
import {
  factoryCountryLabel,
  factoryRating,
  type ApiFactory,
} from '@/data/factories';
import { useAuth } from '@/state/AuthContext';

import { useTheme } from '@/state/ThemeContext';

type FactoriesPayload = { factories: ApiFactory[] };

const verifiedStatuses = ['APPROVED', 'AUDITED_SUPPLIER'];
const visibleStatuses = ['SUBMITTED', 'IN_REVIEW', 'PENDING_AUDIT', 'APPROVED', 'AUDITED_SUPPLIER'];

export default function FactoriesScreen() {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const { isDesktop, gutter } = useResponsive();
  const { activeOrganization, hasPermission } = useAuth();
  const [search, setSearch] = useState('');
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [oemOnly, setOemOnly] = useState(false);

  const query = new URLSearchParams({ pageSize: '100' });
  if (search.trim()) query.set('q', search.trim());
  if (verifiedOnly) query.set('verifiedOnly', 'true');
  if (oemOnly) query.set('oem', 'true');

  const factoriesQuery = useApiQuery<FactoriesPayload>(`/api/factories?${query.toString()}`);
  const mineQuery = useApiQuery<FactoriesPayload>('/api/factories/mine');
  const factories = useMemo(
    () => (factoriesQuery.data?.factories ?? []).filter((factory) => visibleStatuses.includes(factory.verificationStatus)),
    [factoriesQuery.data?.factories],
  );
  const mine = mineQuery.data?.factories ?? [];
  const canCreate = hasPermission('factory.manage') && activeOrganization?.type === 'SUPPLIER';
  const certified = factories.filter((factory) => verifiedStatuses.includes(factory.verificationStatus)).length;
  const countries = new Set(factories.map((factory) => factory.countryCode)).size;
  const withLeadTime = factories.filter((factory) => factory.leadTimeDays != null).length;

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <AppHeader active="factories" />
      <RefreshScrollView
        contentContainerStyle={[styles.page, { paddingHorizontal: gutter }]}
        showsVerticalScrollIndicator={false}
        refreshing={factoriesQuery.isFetching || mineQuery.isFetching}
        onRefresh={() => {
          void factoriesQuery.refetch();
          void mineQuery.refetch();
        }}
      >
        <ScreenEntrance style={styles.content}>
          <View style={styles.headingRow}>
            <View style={styles.headingCopy}>
              <Text style={styles.kicker}>دليل المصانع</Text>
              <Text style={styles.pageTitle}>مصانع موثقة وقدرات إنتاج حقيقية</Text>
              <Text style={styles.pageSubtitle}>استعرض ملفات المصانع، سعاتها الإنتاجية، وشهاداتها قبل إرسال طلب العرض.</Text>
            </View>
            {canCreate ? (
              <Link href={'/factories/new' as any} asChild>
                <MotionPressable accessibilityRole="button" style={styles.createButton}>
                  <Text style={styles.createButtonText}>+ مصنع جديد</Text>
                </MotionPressable>
              </Link>
            ) : null}
          </View>

          <View style={styles.statsRow}>
            <MetricCard label="المصانع الظاهرة" value={formatNumber(factories.length).padStart(2, '0')} detail="من قاعدة البيانات" accent="green" delay={40} />
            <MetricCard label="مصانع موثقة" value={formatNumber(certified).padStart(2, '0')} detail="معتمدة أو مدققة" accent="blue" delay={85} />
            <MetricCard label="دول التصنيع" value={formatNumber(countries).padStart(2, '0')} detail="تغطية جغرافية" accent="amber" delay={130} />
            <MetricCard label="بيانات المهلة" value={formatNumber(withLeadTime).padStart(2, '0')} detail="مهل تسليم متاحة" accent="ink" delay={175} />
          </View>

          {mine.length > 0 ? (
            <View style={styles.panel}>
              <Text style={styles.sectionTitle}>مصانعي</Text>
              <View style={styles.list}>
                {mine.map((factory) => {
                  const status = statusInfo(VERIFICATION_STATUS, factory.verificationStatus);
                  return (
                    <Link key={factory.id} href={`/factories/${factory.id}` as any} asChild>
                      <MotionPressable accessibilityRole="link" style={styles.mineRow}>
                        <View style={styles.mineCopy}>
                          <Text style={styles.name}>{factory.name}</Text>
                          <Text style={styles.meta}>
                            {factoryCountryLabel(factory.countryCode)} · {status.label}
                          </Text>
                        </View>
                        <Text style={styles.mineBadge}>
                          {formatNumber(factory._count?.documents ?? factory.documents?.length ?? 0)} وثيقة
                        </Text>
                      </MotionPressable>
                    </Link>
                  );
                })}
              </View>
            </View>
          ) : null}

          <View style={styles.filterPanel}>
            <View style={styles.searchBox}>
              <Text style={styles.searchGlyph}>⌕</Text>
              <TextInput
                accessibilityLabel="البحث في المصانع"
                value={search}
                onChangeText={setSearch}
                placeholder="ابحث بالاسم أو المدينة أو النشاط"
                style={styles.searchInput}
                textAlign="right"
                returnKeyType="search"
              />
            </View>
            <View style={styles.filterRow}>
              <MotionPressable
                accessibilityRole="button"
                accessibilityState={{ selected: verifiedOnly }}
                onPress={() => setVerifiedOnly((current) => !current)}
                style={[styles.toggle, verifiedOnly && styles.toggleActive]}
              >
                <Text style={[styles.toggleText, verifiedOnly && styles.toggleTextActive]}>الموثقون فقط</Text>
              </MotionPressable>
              <MotionPressable
                accessibilityRole="button"
                accessibilityState={{ selected: oemOnly }}
                onPress={() => setOemOnly((current) => !current)}
                style={[styles.toggle, oemOnly && styles.toggleActive]}
              >
                <Text style={[styles.toggleText, oemOnly && styles.toggleTextActive]}>يدعم OEM</Text>
              </MotionPressable>
              <Text style={styles.resultCount}>{formatNumber(factories.length)} مصنع مطابق</Text>
            </View>
          </View>

          <ApiFeedback
            loading={factoriesQuery.isLoading}
            error={factoriesQuery.error}
            empty={!factoriesQuery.isLoading && factories.length === 0}
            emptyTitle="لا توجد مصانع مطابقة"
            emptyBody="جرّب إزالة الفلاتر أو أضف مصنعك الأول لتظهر القدرات الإنتاجية هنا."
            onRetry={() => { void factoriesQuery.refetch(); }}
          />

          <View style={[styles.grid, isDesktop && styles.gridWide]}>
            {factories.map((factory, index) => {
              const verified = verifiedStatuses.includes(factory.verificationStatus);
              const status = statusInfo(VERIFICATION_STATUS, factory.verificationStatus);
              return (
                <Stagger key={factory.id} index={index} baseDelay={120} step={40} translateY={8}>
                  <View style={styles.card}>
                    <View style={styles.cardHeader}>
                      <View style={styles.cardHeaderText}>
                        <Text style={styles.name}>{factory.name}</Text>
                        <Text style={styles.meta}>
                          {factory.organization?.displayName ?? 'مورد'} · {factoryCountryLabel(factory.countryCode)}
                          {factory.city ? ` · ${factory.city}` : ''}
                        </Text>
                      </View>
                      <View style={[styles.badge, verified ? styles.badgeVerified : styles.badgeDraft]}>
                        <Text style={[styles.badgeText, verified && styles.badgeTextVerified]}>{status.label}</Text>
                      </View>
                    </View>

                    {factory.industries.length > 0 ? (
                      <View style={styles.chips}>
                        {factory.industries.slice(0, 5).map((industry) => (
                          <View key={industry} style={styles.chip}>
                            <Text style={styles.chipText}>{industry}</Text>
                          </View>
                        ))}
                      </View>
                    ) : null}

                    <View style={styles.capabilityRow}>
                      <Capability active={factory.oemAvailable} label="OEM" />
                      <Capability active={factory.odmAvailable} label="ODM" />
                      <Capability active={factory.privateLabelSupported} label="علامة خاصة" />
                    </View>

                    <View style={styles.statsGrid}>
                      <MetricMini label="التقييم" value={factoryRating(factory.ratingAvg)} />
                      <MetricMini label="المهلة" value={factory.leadTimeDays ? `${formatNumber(factory.leadTimeDays)} يوم` : '—'} />
                      <MetricMini label="الحد الأدنى" value={factory.minOrderQuantity ? formatNumber(factory.minOrderQuantity) : '—'} />
                      <MetricMini label="الشهادات" value={formatNumber(factory._count?.certificates ?? factory.certificates?.length ?? 0)} />
                    </View>

                    <View style={styles.cardFooter}>
                      <Text style={styles.footerLabel}>
                        {factory.workerCount ? `${formatNumber(factory.workerCount)} عامل` : 'حجم الفريق غير محدد'}
                      </Text>
                      <Link href={`/factories/${factory.id}` as any} asChild>
                        <MotionPressable accessibilityRole="link" style={styles.primaryButton}>
                          <Text style={styles.primaryButtonText}>عرض الملف</Text>
                        </MotionPressable>
                      </Link>
                    </View>
                  </View>
                </Stagger>
              );
            })}
          </View>
        </ScreenEntrance>
      </RefreshScrollView>
    </SafeAreaView>
  );
}

function MetricCard({ label, value, detail, accent, delay = 0 }: { label: string; value: string; detail: string; accent: 'green' | 'amber' | 'blue' | 'ink'; delay?: number }) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const accentColor = accent === 'green' ? colors.green : accent === 'amber' ? colors.amber : accent === 'blue' ? colors.blue : colors.inkSoft;
  const entranceStyle = useEntranceStyle({ delay, duration: 300, translateY: 8 });
  return (
    <Animated.View style={[styles.metricCard, entranceStyle]}>
      <View style={styles.metricTop}>
        <Text style={[styles.metricAccent, { backgroundColor: accentColor }]} />
        <Text style={styles.metricLabel}>{label}</Text>
      </View>
      <Text style={styles.metricValue}>{value}</Text>
      <Text style={styles.metricDetail}>{detail}</Text>
    </Animated.View>
  );
}

function MetricMini({ label, value }: { label: string; value: string }) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  return (
    <View style={styles.metricMini}>
      <Text style={styles.metricMiniLabel}>{label}</Text>
      <Text style={styles.metricMiniValue}>{value}</Text>
    </View>
  );
}

function Capability({ active, label }: { active: boolean; label: string }) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  return (
    <View style={[styles.capability, active && styles.capabilityActive]}>
      <Text style={[styles.capabilityText, active && styles.capabilityTextActive]}>{label}</Text>
    </View>
  );
}

function makeStyles(colors: any) {
  return StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.cream },
  page: { paddingBottom: 30 },
  content: { ...containerStyle, paddingTop: 28 },
  headingRow: { flexDirection: 'row-reverse', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  headingCopy: { flex: 1, minWidth: 220, alignItems: 'flex-end' },
  kicker: { color: colors.goldDeep, fontSize: 11, fontWeight: '800', writingDirection: 'rtl' },
  pageTitle: { color: colors.ink, fontSize: 28, fontWeight: '900', marginTop: 8, textAlign: 'right', writingDirection: 'rtl' },
  pageSubtitle: { color: colors.muted, fontSize: 10, marginTop: 6, textAlign: 'right', writingDirection: 'rtl' },
  createButton: { minHeight: 42, borderRadius: 8, paddingHorizontal: 16, backgroundColor: colors.gold, justifyContent: 'center' },
  createButtonText: { color: colors.obsidian, fontSize: 11, fontWeight: '800', writingDirection: 'rtl' },
  statsRow: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 11, marginTop: 18 },
  metricCard: { flexGrow: 1, flexBasis: 160, minHeight: 110, backgroundColor: colors.paper, borderWidth: 1, borderColor: colors.line, borderRadius: 9, padding: 14 },
  metricTop: { flexDirection: 'row-reverse', alignItems: 'center', gap: 7 },
  metricAccent: { width: 6, height: 6, borderRadius: 3 },
  metricLabel: { color: colors.muted, fontSize: 10, fontWeight: '700', writingDirection: 'rtl' },
  metricValue: { color: colors.ink, fontSize: 25, fontWeight: '900', marginTop: 12, textAlign: 'right' },
  metricDetail: { color: colors.textMuted, fontSize: 9, marginTop: 4, writingDirection: 'rtl' },
  panel: { marginTop: 22, backgroundColor: colors.paper, borderWidth: 1, borderColor: colors.line, borderRadius: 12, padding: 15 },
  sectionTitle: { color: colors.ink, fontSize: 16, fontWeight: '900', marginBottom: 12, textAlign: 'right', writingDirection: 'rtl' },
  list: { gap: 10 },
  mineRow: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', gap: 10, backgroundColor: colors.surfaceAlt, borderRadius: 9, padding: 11 },
  mineCopy: { flex: 1, alignItems: 'flex-end' },
  mineBadge: { color: colors.goldDeep, fontSize: 9, fontWeight: '800', writingDirection: 'rtl' },
  filterPanel: { marginTop: 18, backgroundColor: colors.paper, borderWidth: 1, borderColor: colors.line, borderRadius: 12, padding: 14 },
  searchBox: { minHeight: 44, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surfaceAlt, borderRadius: 8, flexDirection: 'row-reverse', alignItems: 'center', paddingHorizontal: 12 },
  searchGlyph: { color: colors.green, fontSize: 20, marginLeft: 8 },
  searchInput: { flex: 1, paddingVertical: 8, color: colors.ink, fontSize: 11, writingDirection: 'rtl' },
  filterRow: { flexDirection: 'row-reverse', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginTop: 12 },
  toggle: { minHeight: 34, paddingHorizontal: 12, borderRadius: 7, borderWidth: 1, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' },
  toggleActive: { backgroundColor: colors.greenLight, borderColor: colors.green },
  toggleText: { color: colors.inkSoft, fontSize: 9, fontWeight: '800', writingDirection: 'rtl' },
  toggleTextActive: { color: colors.greenDark },
  resultCount: { color: colors.muted, fontSize: 9, writingDirection: 'rtl', marginRight: 'auto' },
  grid: { marginTop: 20, gap: 12 },
  gridWide: { flexDirection: 'row-reverse', flexWrap: 'wrap' },
  card: { flex: 1, minWidth: 300, backgroundColor: colors.paper, borderWidth: 1, borderColor: colors.line, borderRadius: 12, padding: 15 },
  cardHeader: { flexDirection: 'row-reverse', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  cardHeaderText: { flex: 1, minWidth: 0, alignItems: 'flex-end' },
  name: { color: colors.ink, fontSize: 15, fontWeight: '900', textAlign: 'right', writingDirection: 'rtl' },
  meta: { color: colors.muted, fontSize: 10, marginTop: 5, textAlign: 'right', writingDirection: 'rtl' },
  badge: { minHeight: 24, paddingHorizontal: 8, borderRadius: 6, justifyContent: 'center' },
  badgeVerified: { backgroundColor: colors.greenLight },
  badgeDraft: { backgroundColor: colors.surfaceAlt },
  badgeText: { fontSize: 9, fontWeight: '800', writingDirection: 'rtl' },
  badgeTextVerified: { color: colors.greenDark },
  chips: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 8, marginTop: 14 },
  chip: { backgroundColor: colors.surfaceAlt, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 5 },
  chipText: { color: colors.inkSoft, fontSize: 9, fontWeight: '700', writingDirection: 'rtl' },
  capabilityRow: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 7, marginTop: 14 },
  capability: { borderRadius: 7, borderWidth: 1, borderColor: colors.line, paddingHorizontal: 9, paddingVertical: 4 },
  capabilityActive: { backgroundColor: colors.greenLight, borderColor: colors.green },
  capabilityText: { color: colors.muted, fontSize: 9, fontWeight: '700', writingDirection: 'rtl' },
  capabilityTextActive: { color: colors.greenDark },
  statsGrid: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 10, marginTop: 15 },
  metricMini: { minWidth: 90, backgroundColor: colors.surfaceAlt, borderRadius: 8, padding: 8 },
  metricMiniLabel: { color: colors.muted, fontSize: 8, textAlign: 'right', writingDirection: 'rtl' },
  metricMiniValue: { color: colors.ink, fontSize: 11, fontWeight: '800', marginTop: 4, textAlign: 'right', writingDirection: 'rtl' },
  cardFooter: { marginTop: 16, flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  footerLabel: { color: colors.greenDark, fontSize: 10, fontWeight: '800', writingDirection: 'rtl' },
  primaryButton: { minHeight: 38, paddingHorizontal: 12, borderRadius: 8, backgroundColor: colors.gold, justifyContent: 'center' },
  primaryButtonText: { color: colors.obsidian, fontSize: 10, fontWeight: '800', writingDirection: 'rtl' },
});
}
