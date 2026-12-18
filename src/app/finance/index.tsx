import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from '@/components/b2b/rn';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppHeader } from '@/components/b2b/AppHeader';
import { StatusPill } from '@/components/b2b/StatusPill';
import { FeedbackBanner, MotionPressable, ScreenEntrance } from '@/components/b2b/motion';
import { containerStyle, useResponsive } from '@/components/b2b/responsive';
import { formatDate, formatMoney, formatNumber, useApiMutation, useApiQuery } from '@/data/api';
import {
  financialRequestStatusMeta,
  financialServiceTypeLabels,
  loyaltyTierLabels,
  type ApiFinancialService,
  type ApiLogisticsProvider,
  type FinancialRequestList,
  type FinancialRequestPayload,
  type FinancialServiceList,
  type LogisticsProviderList,
  type LoyaltyPayload,
} from '@/data/business';
import { useAuth } from '@/state/AuthContext';

import { useTheme } from '@/state/ThemeContext';

export default function FinanceScreen() {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const { activeOrganization, hasPermission } = useAuth();
  const { gutter } = useResponsive();
  const organizationId = activeOrganization?.id;
  const canRequest = Boolean(organizationId) && hasPermission('financialService.request');
  const servicesQuery = useApiQuery<FinancialServiceList>('/api/financial-services');
  const logisticsQuery = useApiQuery<LogisticsProviderList>('/api/logistics/providers');
  const requestsQuery = useApiQuery<FinancialRequestList>(
    organizationId ? `/api/financial-services/requests?organizationId=${organizationId}` : null,
  );
  const loyaltyQuery = useApiQuery<LoyaltyPayload>('/api/loyalty');
  const requestService = useApiMutation<FinancialRequestPayload>();
  const redeemMutation = useApiMutation<LoyaltyPayload>();
  const [serviceId, setServiceId] = useState<string | null>(null);
  const [amount, setAmount] = useState('');
  const [purpose, setPurpose] = useState('');
  const [redeemPoints, setRedeemPoints] = useState('');
  const [formError, setFormError] = useState('');
  const [notice, setNotice] = useState('');

  const services = useMemo(() => servicesQuery.data?.services ?? [], [servicesQuery.data?.services]);
  const providers = logisticsQuery.data?.providers ?? [];
  const requests = requestsQuery.data?.requests ?? [];
  const loyalty = loyaltyQuery.data?.loyalty ?? null;
  const selectedService = services.find((service) => service.id === serviceId) ?? null;

  const submitRequest = async () => {
    setFormError('');
    setNotice('');
    if (!organizationId) {
      setFormError('اختر مؤسسة أولاً.');
      return;
    }
    if (!selectedService) {
      setFormError('اختر خدمة مالية.');
      return;
    }
    const parsed = Number(amount);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      setFormError('أدخل مبلغاً صحيحاً.');
      return;
    }
    if (purpose.trim().length < 5) {
      setFormError('اكتب الغرض من التمويل (5 أحرف على الأقل).');
      return;
    }
    try {
      await requestService.mutateAsync({
        path: '/api/financial-services/requests',
        body: {
          serviceId: selectedService.id,
          organizationId,
          requestedAmountCents: Math.round(parsed * 100),
          purpose: purpose.trim(),
        },
      });
      setNotice('تم إرسال طلب التمويل للمراجعة.');
      setAmount('');
      setPurpose('');
      setServiceId(null);
    } catch (cause) {
      setFormError(cause instanceof Error ? cause.message : 'تعذر إرسال الطلب.');
    }
  };

  const redeem = async () => {
    setFormError('');
    setNotice('');
    const points = Number(redeemPoints);
    if (!Number.isFinite(points) || points <= 0) {
      setFormError('أدخل عدد نقاط صحيح.');
      return;
    }
    try {
      await redeemMutation.mutateAsync({ path: '/api/loyalty/redeem', body: { points: Math.round(points), reason: 'استبدال نقاط المكافآت' } });
      setNotice('تم استبدال النقاط بنجاح.');
      setRedeemPoints('');
    } catch (cause) {
      setFormError(cause instanceof Error ? cause.message : 'تعذر استبدال النقاط.');
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <AppHeader active="finance" />
      <ScrollView contentContainerStyle={[styles.page, { paddingHorizontal: gutter }]} showsVerticalScrollIndicator={false}>
        <ScreenEntrance style={styles.content}>
          <View style={styles.headingCopy}>
            <Text style={styles.kicker}>Finance, Logistics & Loyalty</Text>
            <Text style={styles.pageTitle}>التمويل والخدمات اللوجستية</Text>
            <Text style={styles.pageSubtitle}>
              خدمات مالية للمؤسسات، مزوّدو شحن، وبرنامج ولاء — جميعها بواجهات تجريبية آمنة.
            </Text>
          </View>

          {notice ? <FeedbackBanner text={notice} tone="success" /> : null}
          {formError ? <FeedbackBanner text={formError} tone="error" /> : null}

          <View style={styles.panel}>
            <Text style={styles.panelTitle}>برنامج الولاء</Text>
            {loyalty ? (
              <View style={styles.loyaltyRow}>
                <View>
                  <Text style={styles.loyaltyPoints}>{formatNumber(loyalty.pointsBalance)} نقطة</Text>
                  <Text style={styles.meta}>العضوية: {loyaltyTierLabels[loyalty.tier]}</Text>
                </View>
                <View style={styles.redeemRow}>
                  <TextInput
                    value={redeemPoints}
                    onChangeText={setRedeemPoints}
                    placeholder="نقاط"
                    placeholderTextColor={colors.textMuted}
                    keyboardType="numeric"
                    style={styles.smallInput}
                  />
                  <MotionPressable accessibilityRole="button" onPress={() => void redeem()} style={styles.primaryButton}>
                    <Text style={styles.primaryButtonText}>{redeemMutation.isPending ? '…' : 'استبدال'}</Text>
                  </MotionPressable>
                </View>
              </View>
            ) : <Text style={styles.empty}>جارٍ تحميل رصيد النقاط…</Text>}
            {(loyalty?.transactions ?? []).slice(0, 5).map((transaction) => (
              <View key={transaction.id} style={styles.rowBetween}>
                <Text style={styles.meta}>{transaction.reason} · {formatDate(transaction.createdAt)}</Text>
                <Text style={[styles.pointsDelta, transaction.points < 0 && styles.pointsNegative]}>
                  {transaction.points > 0 ? '+' : ''}{transaction.points}
                </Text>
              </View>
            ))}
          </View>

          <View style={styles.panel}>
            <Text style={styles.panelTitle}>الخدمات المالية</Text>
            {services.length ? services.map((service) => (
              <ServiceCard key={service.id} service={service} selected={serviceId === service.id} onSelect={() => setServiceId(service.id)} />
            )) : <Text style={styles.empty}>لا توجد خدمات مالية منشورة بعد.</Text>}

            {canRequest && services.length ? (
              <View style={styles.form}>
                <Text style={styles.label}>المبلغ المطلوب (ريال)</Text>
                <TextInput
                  value={amount}
                  onChangeText={setAmount}
                  placeholder="25000"
                  placeholderTextColor={colors.textMuted}
                  keyboardType="numeric"
                  style={styles.input}
                />
                <Text style={styles.label}>الغرض</Text>
                <TextInput
                  value={purpose}
                  onChangeText={setPurpose}
                  placeholder="تمويل دفعة مورد أو رأس مال عامل"
                  placeholderTextColor={colors.textMuted}
                  multiline
                  style={[styles.input, styles.inputMultiline]}
                />
                <MotionPressable accessibilityRole="button" onPress={() => void submitRequest()} style={styles.primaryButton}>
                  <Text style={styles.primaryButtonText}>{requestService.isPending ? 'جارٍ الإرسال…' : 'إرسال الطلب'}</Text>
                </MotionPressable>
              </View>
            ) : null}
          </View>

          <View style={styles.panel}>
            <Text style={styles.panelTitle}>طلباتي المالية</Text>
            {requests.length ? requests.map((request) => (
              <View key={request.id} style={styles.requestRow}>
                <View style={styles.requestCopy}>
                  <Text style={styles.itemTitle}>{request.service?.titleAr ?? request.serviceId}</Text>
                  <Text style={styles.meta}>{request.purpose} · {formatDate(request.createdAt)}</Text>
                </View>
                <View style={styles.requestEnd}>
                  <Text style={styles.itemAmount}>{formatMoney(request.requestedAmountCents, request.currency)}</Text>
                  <StatusPill label={financialRequestStatusMeta[request.status].label} tone={financialRequestStatusMeta[request.status].tone} small />
                </View>
              </View>
            )) : <Text style={styles.empty}>لا توجد طلبات مالية.</Text>}
          </View>

          <View style={styles.panel}>
            <Text style={styles.panelTitle}>مزوّدو الخدمات اللوجستية</Text>
            {providers.length ? providers.map((provider) => (
              <ProviderCard key={provider.id} provider={provider} />
            )) : <Text style={styles.empty}>لا يوجد مزوّدو شحن مسجلون.</Text>}
          </View>
        </ScreenEntrance>
      </ScrollView>
    </SafeAreaView>
  );
}

function ServiceCard({ service, selected, onSelect }: { service: ApiFinancialService; selected: boolean; onSelect: () => void }) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  return (
    <MotionPressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onSelect}
      style={[styles.serviceCard, selected && styles.serviceCardActive]}
    >
      <View style={styles.rowBetween}>
        <Text style={styles.itemTitle}>{service.titleAr}</Text>
        <Text style={styles.badgeText}>{financialServiceTypeLabels[service.serviceType] ?? service.serviceType}</Text>
      </View>
      <Text style={styles.meta}>{service.providerName} · {service.currency}</Text>
      <Text style={styles.body}>{service.descriptionAr}</Text>
      <Text style={styles.meta}>
        {service.minAmountCents ? `من ${formatMoney(service.minAmountCents, service.currency)}` : 'بدون حد أدنى'}
        {service.maxAmountCents ? ` إلى ${formatMoney(service.maxAmountCents, service.currency)}` : ''}
      </Text>
    </MotionPressable>
  );
}

function ProviderCard({ provider }: { provider: ApiLogisticsProvider }) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  return (
    <View style={styles.providerCard}>
      <Text style={styles.itemTitle}>{provider.name}</Text>
      <Text style={styles.meta}>
        {provider.modes.join(' · ') || 'وسائط متعددة'} — {provider.regions.join(' · ') || 'مناطق متعددة'}
      </Text>
      <Text style={styles.meta}>
        {provider.customsClearance ? 'تخليص جمركي' : 'بدون تخليص'} · {provider.trackingWebhookSupported ? 'تتبع آلي' : 'تتبع يدوي'}
      </Text>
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
  panel: { backgroundColor: colors.surface, borderRadius: 16, borderWidth: 1, borderColor: colors.line, padding: 18, gap: 10 },
  panelTitle: { color: colors.text, fontSize: 15, fontWeight: '800', textAlign: 'right', writingDirection: 'rtl' },
  loyaltyRow: { flexDirection: 'row-reverse', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  loyaltyPoints: { color: colors.accentDark, fontSize: 22, fontWeight: '800', textAlign: 'right', writingDirection: 'rtl' },
  redeemRow: { flexDirection: 'row-reverse', alignItems: 'center', gap: 8 },
  smallInput: { borderWidth: 1, borderColor: colors.line, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 8, minWidth: 84, textAlign: 'center', color: colors.text },
  rowBetween: { flexDirection: 'row-reverse', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  pointsDelta: { color: colors.green, fontSize: 13, fontWeight: '800' },
  pointsNegative: { color: colors.danger },
  label: { color: colors.textSoft, fontSize: 12, fontWeight: '600', textAlign: 'right', writingDirection: 'rtl' },
  input: { borderWidth: 1, borderColor: colors.line, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, color: colors.text, textAlign: 'right', writingDirection: 'rtl', backgroundColor: colors.surfaceAlt },
  inputMultiline: { minHeight: 72, textAlignVertical: 'top' },
  form: { borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 12, gap: 8 },
  primaryButton: { backgroundColor: colors.accentDark, borderRadius: 10, paddingHorizontal: 16, paddingVertical: 10, alignItems: 'center' },
  primaryButtonText: { color: colors.surface, fontSize: 12, fontWeight: '700', writingDirection: 'rtl' },
  serviceCard: { borderWidth: 1, borderColor: colors.line, borderRadius: 12, padding: 12, gap: 4 },
  serviceCardActive: { borderColor: colors.accentDark, backgroundColor: colors.accentSoft },
  itemTitle: { color: colors.text, fontSize: 13, fontWeight: '800', textAlign: 'right', writingDirection: 'rtl' },
  badgeText: { color: colors.accentDark, fontSize: 11, fontWeight: '700', writingDirection: 'rtl' },
  meta: { color: colors.textMuted, fontSize: 12, textAlign: 'right', writingDirection: 'rtl' },
  body: { color: colors.textSoft, fontSize: 12, lineHeight: 19, textAlign: 'right', writingDirection: 'rtl' },
  requestRow: { borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 10, flexDirection: 'row-reverse', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  requestCopy: { flex: 1, minWidth: 180, gap: 2 },
  requestEnd: { alignItems: 'flex-end', gap: 6 },
  itemAmount: { color: colors.accentDark, fontSize: 13, fontWeight: '800', writingDirection: 'rtl' },
  providerCard: { borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 10, gap: 3 },
  empty: { color: colors.textMuted, fontSize: 12, textAlign: 'right', writingDirection: 'rtl' },
});
}
