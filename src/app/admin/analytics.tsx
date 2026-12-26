import { useState, useMemo } from 'react';
import { Linking, Platform, ScrollView, StyleSheet, Text, View } from '@/components/b2b/rn';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppHeader } from '@/components/b2b/AppHeader';
import { StatusPill } from '@/components/b2b/StatusPill';
import { FeedbackBanner, MotionPressable, ScreenEntrance } from '@/components/b2b/motion';
import { containerStyle, useResponsive } from '@/components/b2b/responsive';
import { formatDate, formatMoney, useApiQuery } from '@/data/api';
import { useAuth } from '@/state/AuthContext';

import { useTheme } from '@/state/ThemeContext';

type AnalyticsOverview = {
  accounts: number;
  organizations: number;
  rfqs: number;
  quotes: number;
  purchaseOrders: number;
  businessOrders: number;
  payments: number;
  capturedPayments: number;
  capturedCents: string;
  manufacturingProjects: number;
  qualityInspections: number;
  financialRequests: number;
  pendingWholesale: number;
  aiLogs: number;
};

type AnalyticsPayload = {
  days: number;
  since: string;
  overview: AnalyticsOverview;
  trends: {
    accounts: { date: string; count: number }[];
    rfqs: { date: string; count: number }[];
    orders: { date: string; count: number }[];
    aiLogs: { date: string; count: number }[];
  };
  breakdowns: Record<string, Record<string, number>>;
};

type AiUsagePayload = {
  usages: {
    id: string;
    accountId: string;
    organizationId: string | null;
    account: { fullName: string; email: string; accountType: string } | null;
    organization: { displayName: string } | null;
    provider: string;
    model: string;
    action: string;
    totalTokens: number;
    success: boolean;
    createdAt: string;
  }[];
  total: number;
};

const DAYS_OPTIONS = [7, 30, 90] as const;

function statusChip(status: string | null | undefined) {
  const value = String(status ?? 'غير محدد');
  let tone: 'green' | 'amber' | 'blue' | 'muted' = 'muted';
  const upper = value.toUpperCase();
  if (upper.includes('APPROVED') || upper.includes('CAPTURED') || upper.includes('COMPLETED') || upper.includes('ACTIVE')) tone = 'green';
  else if (upper.includes('PENDING') || upper.includes('SUBMITTED') || upper.includes('IN_REVIEW') || upper.includes('IN_PROGRESS')) tone = 'blue';
  else if (upper.includes('DECLINED') || upper.includes('REJECTED') || upper.includes('CANCELLED') || upper.includes('FAILED')) tone = 'amber';
  return <StatusPill label={value} tone={tone} small />;
}

function trendValue(trends: { date: string; count: number }[], date: string) {
  const item = trends.find((row) => row.date === date);
  return item?.count ?? 0;
}

function buildCsv(rows: Record<string, unknown>[]) {
  if (!rows.length) return '';
  const headers = Object.keys(rows[0]);
  const escape = (value: unknown) => {
    const text = String(value ?? '');
    return /[,"\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  };
  return [headers.join(','), ...rows.map((row) => headers.map((header) => escape(row[header])).join(','))].join('\n');
}

function exportCsv(name: string, csv: string) {
  const url = `data:text/csv;charset=utf-8,${encodeURIComponent(csv)}`;
  if (Platform.OS === 'web') {
    void Linking.openURL(url);
  } else {
    void Linking.openURL(url);
  }
}

export default function AdminAnalyticsScreen() {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  useAuth();
  const { gutter } = useResponsive();
  const [days, setDays] = useState<number>(30);
  const analyticsQuery = useApiQuery<AnalyticsPayload>(`/api/admin/analytics?days=${days}`);
  const usageQuery = useApiQuery<AiUsagePayload>('/api/admin/ai-usage?pageSize=10');

  if (analyticsQuery.isLoading && !analyticsQuery.data) return null;
  if (analyticsQuery.error) return <FeedbackBanner text={String(analyticsQuery.error.message)} tone="error" />;

  const analytics = analyticsQuery.data;
  const overview = analytics?.overview ?? null;
  const usages = usageQuery.data?.usages ?? [];

  const trendRows = analytics?.trends.accounts.map((row) => ({
    date: row.date,
    accounts: trendValue(analytics.trends.accounts, row.date),
    rfqs: trendValue(analytics.trends.rfqs, row.date),
    orders: trendValue(analytics.trends.orders, row.date),
    aiLogs: trendValue(analytics.trends.aiLogs, row.date),
  })) ?? [];

  const breakdownEntries = Object.entries(analytics?.breakdowns ?? {}).map(([section, groups]) => ({
    section,
    groups: Object.entries(groups),
  }));

  const summaryCsv = buildCsv([
    { metric: 'platform_accounts', value: overview?.accounts },
    { metric: 'organizations', value: overview?.organizations },
    { metric: 'rfqs', value: overview?.rfqs },
    { metric: 'quotes', value: overview?.quotes },
    { metric: 'purchase_orders', value: overview?.purchaseOrders },
    { metric: 'business_orders', value: overview?.businessOrders },
    { metric: 'payments', value: overview?.payments },
    { metric: 'captured_payments', value: overview?.capturedPayments },
    { metric: 'captured_cents', value: overview?.capturedCents },
    { metric: 'manufacturing_projects', value: overview?.manufacturingProjects },
    { metric: 'quality_inspections', value: overview?.qualityInspections },
    { metric: 'financial_requests', value: overview?.financialRequests },
    { metric: 'pending_wholesale_accounts', value: overview?.pendingWholesale },
    { metric: 'ai_usage_logs', value: overview?.aiLogs },
    { metric: 'period_days', value: analytics?.days },
  ]);

  const usageCsv = buildCsv(
    usages.map((usage) => ({
      id: usage.id,
      accountName: usage.account?.fullName ?? '',
      accountEmail: usage.account?.email ?? '',
      organizationName: usage.organization?.displayName ?? '',
      provider: usage.provider,
      model: usage.model,
      action: usage.action,
      totalTokens: usage.totalTokens,
      success: usage.success,
      createdAt: usage.createdAt,
    })),
  );

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <AppHeader active="admin" />
      <ScrollView contentContainerStyle={[styles.page, { paddingHorizontal: gutter }]} showsVerticalScrollIndicator={false}>
        <ScreenEntrance style={styles.content}>
          <View style={styles.headingCopy}>
            <Text style={styles.kicker}>إدارة وتحليلات</Text>
            <Text style={styles.pageTitle}>لوحة التحليلات الإدارية</Text>
            <Text style={styles.pageSubtitle}>
              بيانات حقيقية من قاعدة المنصة: حسابات، منظمات، طلبات عرض أسعار، أوامر عمل، مدفوعات، طلبات تمويل، حسابات جملة قيد الانتظار، واستخدام الذكاء الاصطناعي.
            </Text>
          </View>

          <View style={styles.rangeRow}>
            {DAYS_OPTIONS.map((option) => (
              <MotionPressable
                key={option}
                accessibilityRole="button"
                onPress={() => setDays(option)}
                style={[styles.rangeChip, days === option && styles.rangeChipActive]}
              >
                <Text style={[styles.rangeChipText, days === option && styles.rangeChipTextActive]}>آخر {option} يوماً</Text>
              </MotionPressable>
            ))}
            <MotionPressable
              accessibilityRole="button"
              onPress={() => void exportCsv(`safeer-analytics-summary-${days}d.csv`, summaryCsv)}
              style={styles.exportButton}
            >
              <Text style={styles.exportButtonText}>تصدير الملخص (CSV)</Text>
            </MotionPressable>
          </View>

          <View style={styles.cardsGrid}>
            <StatCard label="حسابات المنصة" value={overview?.accounts ?? 0} tone="blue" />
            <StatCard label="المنظمات" value={overview?.organizations ?? 0} tone="green" />
            <StatCard label="طلبات عرض الأسعار" value={overview?.rfqs ?? 0} tone="amber" />
            <StatCard label="العروض" value={overview?.quotes ?? 0} tone="blue" />
            <StatCard label="أوامر الشراء" value={overview?.purchaseOrders ?? 0} tone="green" />
            <StatCard label="أوامر العمل" value={overview?.businessOrders ?? 0} tone="amber" />
            <StatCard label="المدفوعات" value={overview?.payments ?? 0} tone="blue" />
            <StatCard label="المدفوعات المحصلة" value={overview?.capturedPayments ?? 0} tone="green" subtitle={formatMoney(overview?.capturedCents ?? '0', 'SAR')} />
            <StatCard label="مشاريع التصنيع" value={overview?.manufacturingProjects ?? 0} tone="amber" />
            <StatCard label="فحوصات الجودة" value={overview?.qualityInspections ?? 0} tone="blue" />
            <StatCard label="طلبات التمويل" value={overview?.financialRequests ?? 0} tone="amber" />
            <StatCard label="حسابات جملة قيد الانتظار" value={overview?.pendingWholesale ?? 0} tone="amber" />
            <StatCard label="سجلات الذكاء الاصطناعي" value={overview?.aiLogs ?? 0} tone="green" />
          </View>

          <View style={styles.panel}>
            <View style={styles.panelHeader}>
              <Text style={styles.panelTitle}>اتجاهات الاستخدام</Text>
              <Text style={styles.meta}>آخر {analytics?.days ?? 0} يوماً، بيانات مجمعة حسب اليوم</Text>
            </View>
            <View style={styles.trendTable}>
              <View style={styles.trendHeader}>
                <Text style={styles.trendCell}>التاريخ</Text>
                <Text style={styles.trendCell}>الحسابات</Text>
                <Text style={styles.trendCell}>طلبات العرض</Text>
                <Text style={styles.trendCell}>أوامر العمل</Text>
                <Text style={styles.trendCell}>سجلات الذكاء الاصطناعي</Text>
              </View>
              {trendRows.map((row) => (
                <View key={row.date} style={styles.trendRow}>
                  <Text style={styles.trendCell}>{formatDate(row.date)}</Text>
                  <Text style={styles.trendCell}>{row.accounts}</Text>
                  <Text style={styles.trendCell}>{row.rfqs}</Text>
                  <Text style={styles.trendCell}>{row.orders}</Text>
                  <Text style={styles.trendCell}>{row.aiLogs}</Text>
                </View>
              ))}
              {trendRows.length === 0 && <Text style={styles.empty}>لا توجد بيانات اتجاهات للمدة المحددة.</Text>}
            </View>
          </View>

          <View style={styles.panel}>
            <View style={styles.panelHeader}>
              <Text style={styles.panelTitle}>التوزيع حسب الحالة</Text>
              <Text style={styles.meta}>عدد السجلات مجمعة حسب الحالة لكل قسم رئيسي.</Text>
            </View>
            <View style={styles.breakdowns}>
              {breakdownEntries.map(({ section, groups }) => (
                <View key={section} style={styles.breakdownSection}>
                  <Text style={styles.breakdownSectionTitle}>{section}</Text>
                  {groups.map(([status, count]) => (
                    <MotionPressable key={status} style={styles.breakdownRow} onPress={() => void 0}>
                      <Text style={styles.breakdownLabel}>{status}</Text>
                      <Text style={styles.breakdownCount}>{count}</Text>
                      {statusChip(status)}
                    </MotionPressable>
                  ))}
                </View>
              ))}
            </View>
          </View>

          <View style={styles.panel}>
            <View style={styles.panelHeaderRow}>
              <Text style={styles.panelTitle}>آخر استخدامات الذكاء الاصطناعي</Text>
              <MotionPressable accessibilityRole="button" onPress={() => void exportCsv(`safeer-ai-usage-${days}d.csv`, usageCsv)} style={styles.smallExportButton}>
                <Text style={styles.smallExportButtonText}>تصدير CSV</Text>
              </MotionPressable>
            </View>
            <View style={styles.usageTable}>
              {usages.length ? usages.map((usage) => (
                <MotionPressable key={usage.id} style={styles.usageRow} onPress={() => void 0}>
                  <View style={styles.usageCopy}>
                    <Text style={styles.usageAccount}>{usage.account?.fullName ?? usage.accountId}</Text>
                    <Text style={styles.usageMeta}>{usage.organization?.displayName ?? '-'} · {usage.account?.accountType}</Text>
                  </View>
                  <View style={styles.usageEnd}>
                    <View style={styles.usageMetaColumn}>
                      <Text style={styles.usageLabel}>{usage.provider}</Text>
                      <Text style={styles.usageValue}>{usage.model}</Text>
                    </View>
                    <View style={styles.usageMetaColumn}>
                      <Text style={styles.usageLabel}>{usage.action}</Text>
                      <Text style={styles.usageValue}>{usage.totalTokens} توكن</Text>
                    </View>
                    <View style={styles.usageMetaColumn}>
                      <Text style={styles.usageLabel}>{formatDate(usage.createdAt)}</Text>
                      <Text style={styles.usageValue}>{usage.success ? 'ناجح' : 'فشل'}</Text>
                    </View>
                    <StatusPill label={usage.success ? 'ناجح' : 'فشل'} tone={usage.success ? 'green' : 'muted'} small />
                  </View>
                </MotionPressable>
              )) : (
                <Text style={styles.empty}>لا توجد سجلات استخدام للذكاء الاصطناعي.</Text>
              )}
            </View>
          </View>
        </ScreenEntrance>
      </ScrollView>
    </SafeAreaView>
  );
}

function StatCard({ label, value, tone, subtitle }: { label: string; value: number | string; tone: 'green' | 'amber' | 'blue' | 'muted'; subtitle?: string }) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  return (
    <View style={styles.statCard}>
      <StatusPill label={label} tone={tone} small />
      <Text style={styles.statValue}>{typeof value === 'number' ? value.toLocaleString('ar-SA') : value}</Text>
      {subtitle ? <Text style={styles.statSubtitle}>{subtitle}</Text> : null}
    </View>
  );
}

function makeStyles(colors: any) {
  return StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.surfaceAlt },
  page: { paddingVertical: 28 },
  content: { ...containerStyle, gap: 16 },
  headingCopy: { alignItems: 'flex-end', gap: 4 },
  kicker: { color: colors.accentDark, fontSize: 11, fontWeight: '700', letterSpacing: 1 },
  pageTitle: { color: colors.text, fontSize: 26, fontWeight: '800', textAlign: 'right', writingDirection: 'rtl' },
  pageSubtitle: { color: colors.textSoft, fontSize: 13, lineHeight: 21, textAlign: 'right', writingDirection: 'rtl' },
  rangeRow: { flexDirection: 'row-reverse', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 6 },
  rangeChip: { borderWidth: 1, borderColor: colors.line, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 7 },
  rangeChipActive: { borderColor: colors.accentDark, backgroundColor: colors.accentSoft },
  rangeChipText: { color: colors.textSoft, fontSize: 12, fontWeight: '600', writingDirection: 'rtl' },
  rangeChipTextActive: { color: colors.accentDark, fontWeight: '700' },
  exportButton: { borderWidth: 1, borderColor: colors.line, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 9, alignItems: 'center' },
  exportButtonText: { color: colors.accentDark, fontSize: 11, fontWeight: '700', writingDirection: 'rtl' },
  cardsGrid: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 10 },
  statCard: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: 14, padding: 14, gap: 6, minWidth: 150, flex: 1 },
  statValue: { color: colors.text, fontSize: 24, fontWeight: '800', textAlign: 'right', writingDirection: 'rtl' },
  statSubtitle: { color: colors.textMuted, fontSize: 11, textAlign: 'right', writingDirection: 'rtl' },
  panel: { backgroundColor: colors.surface, borderRadius: 16, borderWidth: 1, borderColor: colors.line, padding: 16, gap: 10, marginTop: 10 },
  panelHeader: { flexDirection: 'row-reverse', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  panelHeaderRow: { flexDirection: 'row-reverse', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  panelTitle: { color: colors.text, fontSize: 15, fontWeight: '800', writingDirection: 'rtl' },
  meta: { color: colors.textMuted, fontSize: 12, writingDirection: 'rtl' },
  trendTable: { borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 10 },
  trendHeader: { flexDirection: 'row', paddingBottom: 6, borderBottomWidth: 1, borderBottomColor: colors.line },
  trendCell: { color: colors.textMuted, fontSize: 11, fontWeight: '700', textAlign: 'right', writingDirection: 'rtl', width: 120 },
  trendRow: { flexDirection: 'row', paddingVertical: 7, borderBottomWidth: 1, borderBottomColor: colors.line },
  breakdowns: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 10 },
  breakdownSection: { flex: 1, minWidth: 150, backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.line, borderRadius: 12, padding: 12, gap: 6 },
  breakdownSectionTitle: { color: colors.accentDark, fontSize: 12, fontWeight: '800', textAlign: 'right', writingDirection: 'rtl' },
  breakdownRow: { flexDirection: 'row-reverse', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 5 },
  breakdownLabel: { color: colors.textSoft, fontSize: 12, writingDirection: 'rtl' },
  breakdownCount: { color: colors.text, fontSize: 13, fontWeight: '700', writingDirection: 'rtl' },
  usageTable: { borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 10 },
  usageRow: { borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 10, flexDirection: 'row-reverse', justifyContent: 'space-between', alignItems: 'center', gap: 10 },
  usageCopy: { flex: 1, minWidth: 150, gap: 2 },
  usageAccount: { color: colors.text, fontSize: 13, fontWeight: '700', textAlign: 'right', writingDirection: 'rtl' },
  usageMeta: { color: colors.textMuted, fontSize: 11, textAlign: 'right', writingDirection: 'rtl' },
  usageEnd: { gap: 6 },
  usageMetaColumn: { gap: 2 },
  usageLabel: { color: colors.textMuted, fontSize: 10, textAlign: 'right', writingDirection: 'rtl' },
  usageValue: { color: colors.text, fontSize: 12, fontWeight: '700', textAlign: 'right', writingDirection: 'rtl' },
  smallExportButton: { borderWidth: 1, borderColor: colors.line, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6 },
  smallExportButtonText: { color: colors.accentDark, fontSize: 10, fontWeight: '700', writingDirection: 'rtl' },
  empty: { color: colors.textMuted, fontSize: 12, lineHeight: 20, textAlign: 'right', writingDirection: 'rtl' },
});
}
