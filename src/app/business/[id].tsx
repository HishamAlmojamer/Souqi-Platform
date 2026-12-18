import { useMemo } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from '@/components/b2b/rn';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppHeader } from '@/components/b2b/AppHeader';
import { StatusPill } from '@/components/b2b/StatusPill';
import { FeedbackBanner, MotionPressable, ScreenEntrance } from '@/components/b2b/motion';
import { containerStyle, useResponsive } from '@/components/b2b/responsive';
import { formatDate, formatMoney, useApiMutation, useApiQuery } from '@/data/api';
import { useTheme } from '@/state/ThemeContext';

import {
  ORDER_NEXT_STATUSES,
  orderStatusMeta,
  orderTypeLabels,
  type ApiBusinessOrder,
  type ApiPaymentTransaction,
  type BusinessOrderStatus,
  type PaymentPayload,
} from '@/data/business';

type OrderPayload = { order: ApiBusinessOrder };

export default function BusinessOrderDetailScreen() {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const router = useRouter();
  const params = useLocalSearchParams<{ id: string }>();
  const orderId = Array.isArray(params.id) ? params.id[0] : params.id;
  const { gutter } = useResponsive();
  const orderQuery = useApiQuery<OrderPayload>(orderId ? `/api/business-orders/${orderId}` : null);
  const changeStatus = useApiMutation<OrderPayload>();
  const payIntent = useApiMutation<PaymentPayload>();

  const order = orderQuery.data?.order;
  const payments = order?.paymentTransactions ?? [];
  const nextStatuses = order ? ORDER_NEXT_STATUSES[order.status] ?? [] : [];

  const updateStatus = async (status: BusinessOrderStatus) => {
    if (!order) return;
    await changeStatus.mutateAsync({ path: `/api/business-orders/${order.id}/status`, body: { status } });
  };

  const startPayment = async () => {
    if (!order) return;
    await payIntent.mutateAsync({ path: `/api/business-orders/${order.id}/payment-intents`, body: { provider: 'DEMO' } });
  };

  const updatePayment = async (payment: ApiPaymentTransaction, status: 'CAPTURED' | 'FAILED') => {
    await payIntent.mutateAsync({ path: `/api/payments/${payment.id}`, method: 'PATCH', body: { status } });
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <AppHeader active="business" />
      <ScrollView contentContainerStyle={[styles.page, { paddingHorizontal: gutter }]} showsVerticalScrollIndicator={false}>
        <ScreenEntrance style={styles.content}>
          <View style={styles.headingRow}>
            <View style={styles.headingCopy}>
              <Text style={styles.kicker}>Business Order</Text>
              <Text style={styles.pageTitle}>{order?.orderNumber ?? 'أمر عمل'}</Text>
              <Text style={styles.pageSubtitle}>
                {order ? `${orderTypeLabels[order.orderType]} · ${order.sellerOrg?.displayName ?? ''}` : 'جارٍ التحميل…'}
              </Text>
            </View>
            <MotionPressable accessibilityRole="button" onPress={() => router.back()} style={styles.backButton}>
              <Text style={styles.backButtonText}>رجوع</Text>
            </MotionPressable>
          </View>

          {orderQuery.isError ? <FeedbackBanner text="تعذر تحميل أمر العمل." tone="error" /> : null}
          {!order ? null : (
            <>
              <View style={styles.panel}>
                <View style={styles.rowBetween}>
                  <Text style={styles.panelTitle}>الحالة</Text>
                  <StatusPill label={orderStatusMeta[order.status].label} tone={orderStatusMeta[order.status].tone} />
                </View>
                <Detail label="المشتري" value={order.buyerOrg?.displayName ?? '—'} />
                <Detail label="المورّد" value={order.sellerOrg?.displayName ?? '—'} />
                <Detail label="تاريخ الإنشاء" value={formatDate(order.createdAt)} />
                <Detail label="المجموع الفرعي" value={formatMoney(order.subtotalCents, order.currency)} />
                <Detail label="الشحن" value={formatMoney(order.shippingCents, order.currency)} />
                <Detail label="الإجمالي" value={formatMoney(order.totalCents, order.currency)} strong />
                {nextStatuses.length ? (
                  <View style={styles.buttonRow}>
                    {nextStatuses.map((status) => (
                      <MotionPressable
                        key={status}
                        accessibilityRole="button"
                        onPress={() => void updateStatus(status)}
                        style={styles.outlineButton}
                      >
                        <Text style={styles.outlineButtonText}>{orderStatusMeta[status].label}</Text>
                      </MotionPressable>
                    ))}
                  </View>
                ) : null}
              </View>

              <View style={styles.panel}>
                <Text style={styles.panelTitle}>البنود</Text>
                {(order.items ?? []).map((item) => (
                  <View key={item.id} style={styles.itemRow}>
                    <Text style={styles.itemTitle}>{item.title}</Text>
                    <Text style={styles.meta}>{item.quantity} × {formatMoney(item.unitPriceCents, order.currency)}</Text>
                    <Text style={styles.itemTotal}>{formatMoney(item.totalPriceCents, order.currency)}</Text>
                  </View>
                ))}
              </View>

              <View style={styles.panel}>
                <View style={styles.rowBetween}>
                  <Text style={styles.panelTitle}>المدفوعات</Text>
                  {order.status === 'PENDING_PAYMENT' ? (
                    <MotionPressable accessibilityRole="button" onPress={() => void startPayment()} style={styles.primaryButton}>
                      <Text style={styles.primaryButtonText}>{payIntent.isPending ? 'جارٍ الإنشاء…' : 'إنشاء نية دفع'}</Text>
                    </MotionPressable>
                  ) : null}
                </View>
                {payments.length ? payments.map((payment) => (
                  <View key={payment.id} style={styles.paymentRow}>
                    <View style={styles.paymentCopy}>
                      <Text style={styles.itemTitle}>{payment.provider} · {payment.status}</Text>
                      <Text style={styles.meta}>{formatMoney(payment.amountCents, payment.currency)} · {formatDate(payment.createdAt)}</Text>
                    </View>
                    {payment.status === 'PENDING' ? (
                      <View style={styles.buttonRow}>
                        <MotionPressable accessibilityRole="button" onPress={() => void updatePayment(payment, 'CAPTURED')} style={styles.outlineButton}>
                          <Text style={styles.outlineButtonText}>تأكيد الدفع</Text>
                        </MotionPressable>
                        <MotionPressable accessibilityRole="button" onPress={() => void updatePayment(payment, 'FAILED')} style={styles.outlineButton}>
                          <Text style={styles.outlineButtonText}>فشل</Text>
                        </MotionPressable>
                      </View>
                    ) : null}
                  </View>
                )) : <Text style={styles.empty}>لا توجد عمليات دفع بعد.</Text>}
              </View>

              <View style={styles.panel}>
                <Text style={styles.panelTitle}>الشحنات</Text>
                {(order.shipments ?? []).length ? (order.shipments ?? []).map((shipment) => (
                  <Detail key={shipment.id} label={shipment.carrier ?? 'شحنة'} value={`${shipment.status} · ${shipment.trackingNumber ?? 'بدون تتبع'}`} />
                )) : <Text style={styles.empty}>لا توجد شحنات مرتبطة.</Text>}
              </View>
            </>
          )}
        </ScreenEntrance>
      </ScrollView>
    </SafeAreaView>
  );
}

function Detail({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  return (
    <View style={styles.detailRow}>
      <Text style={styles.detailLabel}>{label}</Text>
      <Text style={[styles.detailValue, strong && styles.detailStrong]}>{value}</Text>
    </View>
  );
}

function makeStyles(colors: any) {
  return StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.surfaceAlt },
  page: { paddingVertical: 28 },
  content: { ...containerStyle, gap: 16 },
  headingRow: { flexDirection: 'row-reverse', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 14 },
  headingCopy: { flex: 1, minWidth: 220, alignItems: 'flex-end', gap: 4 },
  kicker: { color: colors.accentDark, fontSize: 11, fontWeight: '700', letterSpacing: 1 },
  pageTitle: { color: colors.text, fontSize: 24, fontWeight: '800', writingDirection: 'ltr' },
  pageSubtitle: { color: colors.textSoft, fontSize: 13, textAlign: 'right', writingDirection: 'rtl' },
  backButton: { borderWidth: 1, borderColor: colors.line, borderRadius: 10, paddingHorizontal: 16, paddingVertical: 10 },
  backButtonText: { color: colors.textSoft, fontSize: 12, fontWeight: '700', writingDirection: 'rtl' },
  panel: { backgroundColor: colors.surface, borderRadius: 16, borderWidth: 1, borderColor: colors.line, padding: 18, gap: 10 },
  panelTitle: { color: colors.text, fontSize: 15, fontWeight: '800', textAlign: 'right', writingDirection: 'rtl' },
  rowBetween: { flexDirection: 'row-reverse', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  detailRow: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  detailLabel: { color: colors.textMuted, fontSize: 12, writingDirection: 'rtl' },
  detailValue: { color: colors.text, fontSize: 13, flexShrink: 1, textAlign: 'left', writingDirection: 'rtl' },
  detailStrong: { fontWeight: '800', color: colors.accentDark },
  buttonRow: { flexDirection: 'row-reverse', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  outlineButton: { borderWidth: 1, borderColor: colors.accentDark, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 9 },
  outlineButtonText: { color: colors.accentDark, fontSize: 12, fontWeight: '700', writingDirection: 'rtl' },
  primaryButton: { backgroundColor: colors.accentDark, borderRadius: 10, paddingHorizontal: 16, paddingVertical: 10 },
  primaryButtonText: { color: colors.surface, fontSize: 12, fontWeight: '700', writingDirection: 'rtl' },
  itemRow: { borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 8, gap: 2 },
  itemTitle: { color: colors.text, fontSize: 13, fontWeight: '700', textAlign: 'right', writingDirection: 'rtl' },
  meta: { color: colors.textMuted, fontSize: 12, textAlign: 'right', writingDirection: 'rtl' },
  itemTotal: { color: colors.accentDark, fontSize: 13, fontWeight: '800', textAlign: 'right', writingDirection: 'rtl' },
  paymentRow: { borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 10, gap: 8 },
  paymentCopy: { gap: 2 },
  empty: { color: colors.textMuted, fontSize: 12, textAlign: 'right', writingDirection: 'rtl' },
});
}
