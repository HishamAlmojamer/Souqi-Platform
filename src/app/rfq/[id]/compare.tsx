import { useMemo } from 'react';
import { Link, useLocalSearchParams } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from '@/components/b2b/rn';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ApiFeedback } from '@/components/b2b/ApiFeedback';
import { AppHeader } from '@/components/b2b/AppHeader';
import { MotionPressable, ScreenEntrance } from '@/components/b2b/motion';
import { containerStyle, useResponsive } from '@/components/b2b/responsive';
import { formatDate, formatMoney, formatNumber, useApiQuery } from '@/data/api';
import type { ApiWholesaleComparison } from '@/data/wholesale';

import { useTheme } from '@/state/ThemeContext';

export default function RfqComparisonScreen() {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const { id } = useLocalSearchParams<{ id: string }>();
  const { gutter } = useResponsive();
  const comparisonQuery = useApiQuery<ApiWholesaleComparison>(id ? `/api/wholesale/rfqs/${id}/comparison` : null);
  const comparison = comparisonQuery.data;

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <AppHeader active="orders" />
      <ScrollView contentContainerStyle={[styles.page, { paddingHorizontal: gutter }]} showsVerticalScrollIndicator={false}>
        <ScreenEntrance style={styles.content}>
          <View style={styles.headingRow}>
            <View style={styles.headingCopy}>
              <Text style={styles.kicker}>Quote comparison</Text>
              <Text style={styles.pageTitle}>مقارنة عروض الموردين</Text>
              <Text style={styles.pageSubtitle}>{comparison?.rfq.title ?? 'جارٍ تحميل بيانات الطلب…'}</Text>
            </View>
            <Link href={{ pathname: '/rfq/[id]' as any, params: { id } } as any} asChild>
              <MotionPressable accessibilityRole="button" style={styles.secondaryButton}>
                <Text style={styles.secondaryButtonText}>عودة إلى الطلب</Text>
              </MotionPressable>
            </Link>
          </View>

          <ApiFeedback
            loading={comparisonQuery.isLoading}
            error={comparisonQuery.error}
            empty={!comparisonQuery.isLoading && (comparison?.quotes.length ?? 0) === 0}
            emptyTitle="لا توجد عروض للمقارنة"
            emptyBody="ستظهر عروض الموردين هنا بعد تقديمها على هذا الطلب."
            onRetry={() => { void comparisonQuery.refetch(); }}
          />

          {comparison ? (
            <>
              <View style={styles.requestStrip}>
                <Text style={styles.requestMeta}>الكمية: {formatNumber(comparison.rfq.quantity)} {comparison.rfq.unit}</Text>
                <Text style={styles.requestMeta}>العروض: {formatNumber(comparison.quotes.length)}</Text>
                <Text style={styles.requestMeta}>
                  أقل إجمالي: {comparison.lowestTotalCents === null ? '—' : formatMoney(comparison.lowestTotalCents, comparison.rfq.currency)}
                </Text>
              </View>

              <View style={styles.quoteList}>
                {comparison.quotes.map((quote, index) => {
                  const lowest = quote.totalCents === comparison.lowestTotalCents;
                  return (
                    <View key={quote.id} style={[styles.quoteCard, lowest && styles.quoteCardLowest]}>
                      <View style={styles.quoteHeader}>
                        <View style={styles.quoteHeading}>
                          <Text style={styles.supplierName}>{quote.supplierOrg?.displayName ?? quote.supplierOrgId}</Text>
                          <Text style={styles.supplierMeta}>
                            {quote.supplierOrg?.countryCode ?? '—'} · مراجعة {quote.revision} · صالح حتى {formatDate(quote.validUntil)}
                          </Text>
                        </View>
                        <View style={styles.quoteTotals}>
                          <Text style={styles.totalValue}>{formatMoney(quote.totalCents, quote.currency)}</Text>
                          {lowest ? <View style={styles.lowestBadge}><Text style={styles.lowestText}>الأقل سعرًا</Text></View> : null}
                        </View>
                      </View>

                      <View style={styles.factRow}>
                        <Text style={styles.fact}>مدة التوريد: {formatNumber(quote.leadTimeDays)} يوم</Text>
                        <Text style={styles.fact}>الحالة: {quote.status}</Text>
                        <Text style={styles.fact}>ثلاثة عروض: #{index + 1}</Text>
                      </View>

                      {quote.lines.length > 0 ? (
                        <View style={styles.lineList}>
                          {quote.lines.map((line) => (
                            <View key={line.id} style={styles.lineRow}>
                              <Text style={styles.lineName}>{line.name}</Text>
                              <Text style={styles.lineQty}>{formatNumber(line.quantity)}</Text>
                              <Text style={styles.linePrice}>{formatMoney(line.unitPriceCents, quote.currency)}</Text>
                              <Text style={styles.lineTotal}>{formatMoney(line.totalPriceCents, quote.currency)}</Text>
                            </View>
                          ))}
                        </View>
                      ) : (
                        <Text style={styles.notes}>لا توجد بنود تفصيلية في هذا العرض.</Text>
                      )}

                      {quote.notes ? <Text style={styles.notes}>{quote.notes}</Text> : null}
                    </View>
                  );
                })}
              </View>
            </>
          ) : null}
        </ScreenEntrance>
      </ScrollView>
    </SafeAreaView>
  );
}

function makeStyles(colors: any) {
  return StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.cream },
  page: { paddingBottom: 40 },
  content: { ...containerStyle, paddingTop: 28, gap: 16 },
  headingRow: { flexDirection: 'row-reverse', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12 },
  headingCopy: { flex: 1, minWidth: 220, alignItems: 'flex-end' },
  kicker: { fontSize: 11, color: colors.green, fontWeight: '800', writingDirection: 'rtl' },
  pageTitle: { fontSize: 26, fontWeight: '900', color: colors.ink, marginTop: 6, textAlign: 'right', writingDirection: 'rtl' },
  pageSubtitle: { fontSize: 12, color: colors.muted, marginTop: 8, textAlign: 'right', writingDirection: 'rtl' },
  secondaryButton: { minHeight: 42, paddingHorizontal: 14, borderRadius: 8, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.paper, alignItems: 'center', justifyContent: 'center' },
  secondaryButtonText: { color: colors.inkSoft, fontSize: 11, fontWeight: '800', writingDirection: 'rtl' },
  requestStrip: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 14, backgroundColor: colors.paper, borderWidth: 1, borderColor: colors.line, borderRadius: 10, padding: 14 },
  requestMeta: { color: colors.inkSoft, fontSize: 11, fontWeight: '700', writingDirection: 'rtl' },
  quoteList: { gap: 14 },
  quoteCard: { backgroundColor: colors.paper, borderWidth: 1, borderColor: colors.line, borderRadius: 12, padding: 16 },
  quoteCardLowest: { borderColor: colors.green, backgroundColor: colors.surfaceAlt },
  quoteHeader: { flexDirection: 'row-reverse', flexWrap: 'wrap', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 },
  quoteHeading: { flex: 1, minWidth: 180, alignItems: 'flex-end' },
  supplierName: { color: colors.ink, fontSize: 15, fontWeight: '900', textAlign: 'right', writingDirection: 'rtl' },
  supplierMeta: { color: colors.muted, fontSize: 10, marginTop: 6, textAlign: 'right', writingDirection: 'rtl' },
  quoteTotals: { alignItems: 'flex-end', gap: 6 },
  totalValue: { color: colors.greenDark, fontSize: 18, fontWeight: '900', writingDirection: 'rtl' },
  lowestBadge: { backgroundColor: colors.greenLight, borderRadius: 6, paddingHorizontal: 8, paddingVertical: 4 },
  lowestText: { color: colors.greenDark, fontSize: 9, fontWeight: '800', writingDirection: 'rtl' },
  factRow: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 12, marginTop: 12 },
  fact: { color: colors.muted, fontSize: 10, fontWeight: '700', writingDirection: 'rtl' },
  lineList: { marginTop: 14, borderTopWidth: 1, borderTopColor: colors.line },
  lineRow: { flexDirection: 'row-reverse', alignItems: 'center', gap: 8, paddingVertical: 9, borderBottomWidth: 1, borderBottomColor: colors.surfaceAlt },
  lineName: { flex: 2, minWidth: 100, color: colors.ink, fontSize: 10, fontWeight: '800', textAlign: 'right', writingDirection: 'rtl' },
  lineQty: { flex: 0.6, color: colors.muted, fontSize: 10, textAlign: 'center' },
  linePrice: { flex: 1, color: colors.inkSoft, fontSize: 10, textAlign: 'left', writingDirection: 'rtl' },
  lineTotal: { flex: 1, color: colors.greenDark, fontSize: 10, fontWeight: '800', textAlign: 'left', writingDirection: 'rtl' },
  notes: { marginTop: 12, color: colors.muted, fontSize: 10, lineHeight: 18, textAlign: 'right', writingDirection: 'rtl' },
});
}
