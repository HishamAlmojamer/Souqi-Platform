import { Link } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from '@/components/b2b/rn';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppHeader } from '@/components/b2b/AppHeader';
import { FeedbackBanner, MotionPressable, ScreenEntrance } from '@/components/b2b/motion';
import { containerStyle, useResponsive } from '@/components/b2b/responsive';
import { formatMoney, formatNumber, useApiMutation, useApiQuery } from '@/data/api';
import {
  businessTypeLabels,
  tierLabels,
  tierRangeLabel,
  wholesaleStatusLabels,
  WHOLESALE_BUSINESS_TYPES,
  type ApiWholesaleAccount,
  type ApiWholesaleProduct,
  type WholesaleBusinessType,
} from '@/data/wholesale';
import { useAuth } from '@/state/AuthContext';

import { useTheme } from '@/state/ThemeContext';

type AccountPayload = { account: ApiWholesaleAccount | null };
type ProductsPayload = { products: ApiWholesaleProduct[] };

export default function WholesaleScreen() {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const { activeOrganization, hasPermission } = useAuth();
  const { gutter } = useResponsive();
  const organizationId = activeOrganization?.id;
  const accountQuery = useApiQuery<AccountPayload>(
    organizationId ? `/api/wholesale/account?organizationId=${organizationId}` : null,
  );
  const productsQuery = useApiQuery<ProductsPayload>('/api/wholesale/products');
  const apply = useApiMutation<AccountPayload>();
  const [businessType, setBusinessType] = useState<WholesaleBusinessType>('WHOLESALER');
  const [taxId, setTaxId] = useState('');
  const [commercialRegNumber, setCommercialRegNumber] = useState('');
  const [paymentTerms, setPaymentTerms] = useState('PREPAID');
  const [creditLimit, setCreditLimit] = useState('');
  const [search, setSearch] = useState('');
  const [notice, setNotice] = useState('');
  const [formError, setFormError] = useState('');

  const account = accountQuery.data?.account ?? null;
  const canApply = Boolean(organizationId) && activeOrganization?.type === 'BUYER' && hasPermission('wholesale.manage');
  const products = useMemo(() => {
    const list = productsQuery.data?.products ?? [];
    const term = search.trim();
    if (!term) return list;
    return list.filter((product) => `${product.title} ${product.category} ${product.supplierOrg?.displayName ?? ''}`.includes(term));
  }, [productsQuery.data?.products, search]);

  const submitApplication = async () => {
    setFormError('');
    setNotice('');
    if (!organizationId) {
      setFormError('اختر مؤسسة مشترية قبل تقديم الطلب.');
      return;
    }
    const parsedLimit = creditLimit.trim() ? Number(creditLimit) : null;
    if (parsedLimit !== null && (!Number.isFinite(parsedLimit) || parsedLimit < 0)) {
      setFormError('حد الائتمان يجب أن يكون رقمًا موجبًا.');
      return;
    }
    try {
      await apply.mutateAsync({
        path: '/api/wholesale/accounts',
        body: {
          organizationId,
          businessType,
          taxId: taxId.trim() || null,
          commercialRegNumber: commercialRegNumber.trim() || null,
          currency: 'SAR',
          paymentTerms: paymentTerms.trim() || 'PREPAID',
          requestedCreditLimitCents: parsedLimit === null ? null : Math.round(parsedLimit * 100),
        },
      });
      setNotice('تم إرسال طلب حساب الجملة بنجاح وسيتم مراجعته.');
      setTaxId('');
      setCommercialRegNumber('');
      setCreditLimit('');
    } catch (cause) {
      setFormError(cause instanceof Error ? cause.message : 'تعذر إرسال الطلب.');
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <AppHeader active="wholesale" />
      <ScrollView contentContainerStyle={[styles.page, { paddingHorizontal: gutter }]} showsVerticalScrollIndicator={false}>
        <ScreenEntrance style={styles.content}>
          <View style={styles.headingRow}>
            <View style={styles.headingCopy}>
              <Text style={styles.kicker}>B2B Wholesale</Text>
              <Text style={styles.pageTitle}>سوق الجملة</Text>
              <Text style={styles.pageSubtitle}>أسعار متدرجة حسب الكمية، شروط دفع، وحدود ائتمان لمؤسستك.</Text>
            </View>
            <Link href={'/rfq/new' as any} asChild>
              <MotionPressable accessibilityRole="button" style={styles.primaryButton}>
                <Text style={styles.primaryButtonText}>طلب عرض سعر</Text>
              </MotionPressable>
            </Link>
          </View>

          {accountQuery.isLoading ? <Text style={styles.muted}>جارٍ تحميل حساب الجملة…</Text> : null}
          {accountQuery.error ? <FeedbackBanner text="تعذر تحميل حساب الجملة." tone="error" /> : null}

          {account ? (
            <View style={styles.accountCard}>
              <View style={styles.accountHeader}>
                <Text style={styles.accountTitle}>{account.organization?.displayName ?? activeOrganization?.displayName}</Text>
                <View style={styles.badge}><Text style={styles.badgeText}>{wholesaleStatusLabels[account.status]}</Text></View>
              </View>
              <View style={styles.statGrid}>
                <Stat label="الفئة" value={tierLabels[account.tier]} />
                <Stat label="نوع النشاط" value={businessTypeLabels[account.businessType]} />
                <Stat label="حد الائتمان" value={account.creditLimitCents ? formatMoney(account.creditLimitCents, account.currency) : '—'} />
                <Stat label="شروط الدفع" value={account.paymentTerms || '—'} />
              </View>
              {account.status === 'PENDING' ? <FeedbackBanner text="طلبك قيد المراجعة من فريق المنصة." tone="info" /> : null}
              {account.status === 'REJECTED' ? <FeedbackBanner text="تم رفض طلب حساب الجملة. تواصل مع الدعم لمزيد من التفاصيل." tone="error" /> : null}
            </View>
          ) : null}

          {!account && canApply ? (
            <View style={styles.panel}>
              <Text style={styles.panelTitle}>تقديم طلب حساب جملة</Text>
              <Text style={styles.muted}>اعتمد حساب مؤسستك للحصول على أسعار الجملة المتدرجة وشروط دفع مرنة.</Text>
              <View style={styles.chipRow}>
                {WHOLESALE_BUSINESS_TYPES.map((type) => (
                  <MotionPressable
                    key={type}
                    accessibilityRole="button"
                    accessibilityState={{ selected: businessType === type }}
                    onPress={() => setBusinessType(type)}
                    style={[styles.chip, businessType === type && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, businessType === type && styles.chipTextActive]}>{businessTypeLabels[type]}</Text>
                  </MotionPressable>
                ))}
              </View>
              <Field label="الرقم الضريبي" value={taxId} onChangeText={setTaxId} placeholder="300000000000003" />
              <Field label="رقم السجل التجاري" value={commercialRegNumber} onChangeText={setCommercialRegNumber} placeholder="1010000000" />
              <Field label="شروط الدفع المطلوبة" value={paymentTerms} onChangeText={setPaymentTerms} placeholder="NET_30" />
              <Field label="حد الائتمان المطلوب (ريال)" value={creditLimit} onChangeText={setCreditLimit} placeholder="50000" keyboardType="numeric" />
              {formError ? <FeedbackBanner text={formError} tone="error" /> : null}
              {notice ? <FeedbackBanner text={notice} tone="success" /> : null}
              <MotionPressable
                accessibilityRole="button"
                disabled={apply.isPending}
                onPress={() => { void submitApplication(); }}
                style={[styles.primaryButton, styles.submitButton]}
              >
                <Text style={styles.primaryButtonText}>{apply.isPending ? 'جارٍ الإرسال…' : 'إرسال الطلب'}</Text>
              </MotionPressable>
            </View>
          ) : null}

          {!account && !canApply && !accountQuery.isLoading ? (
            <FeedbackBanner text="تحتاج مؤسسة مشترية بصلاحية إدارة الجملة لتقديم الطلب." tone="info" />
          ) : null}

          <View style={styles.panel}>
            <View style={styles.listHeader}>
              <Text style={styles.panelTitle}>منتجات الجملة</Text>
              <TextInput
                value={search}
                onChangeText={setSearch}
                placeholder="ابحث في المنتجات"
                placeholderTextColor={colors.muted}
                style={styles.search}
              />
            </View>
            {productsQuery.isLoading ? <Text style={styles.muted}>جارٍ تحميل المنتجات…</Text> : null}
            {productsQuery.error ? <FeedbackBanner text="تعذر تحميل منتجات الجملة." tone="error" /> : null}
            {!productsQuery.isLoading && products.length === 0 ? (
              <Text style={styles.muted}>لا توجد منتجات جملة متاحة حاليًا.</Text>
            ) : null}
            <View style={styles.productGrid}>
              {products.map((product) => (
                <View key={product.id} style={styles.productCard}>
                  <Text style={styles.productTitle}>{product.title}</Text>
                  <Text style={styles.productMeta}>{product.supplierOrg?.displayName ?? product.supplierOrgId} · {product.category}</Text>
                  <Text style={styles.productMeta}>الحد الأدنى: {formatNumber(product.minOrderQuantity)} {product.unit ?? ''}</Text>
                  <View style={styles.tierList}>
                    {product.wholesalePriceTiers.length > 0 ? product.wholesalePriceTiers.map((tier) => (
                      <View key={tier.id} style={styles.tierRow}>
                        <Text style={styles.tierQty}>{tierRangeLabel(tier)}</Text>
                        <Text style={styles.tierPrice}>{formatMoney(tier.unitPriceCents, tier.currency)} / وحدة</Text>
                      </View>
                    )) : (
                      <Text style={styles.muted}>سعر بالتفاوض حسب الكمية.</Text>
                    )}
                  </View>
                  <Link href={{ pathname: '/products/[id]' as any, params: { id: product.id } } as any} asChild>
                    <MotionPressable accessibilityRole="link" style={styles.secondaryButton}>
                      <Text style={styles.secondaryButtonText}>عرض المنتج والتقييمات</Text>
                    </MotionPressable>
                  </Link>
                </View>
              ))}
            </View>
          </View>
        </ScreenEntrance>
      </ScrollView>
    </SafeAreaView>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  return (
    <View style={styles.stat}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={styles.statValue}>{value}</Text>
    </View>
  );
}

function Field({
  label,
  value,
  onChangeText,
  placeholder,
  keyboardType,
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder?: string;
  keyboardType?: 'default' | 'numeric';
}) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.muted}
        keyboardType={keyboardType ?? 'default'}
        style={styles.input}
      />
    </View>
  );
}

function makeStyles(colors: any) {
  return StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.cream },
  page: { paddingBottom: 40 },
  content: { ...containerStyle, paddingTop: 28, gap: 18 },
  headingRow: { flexDirection: 'row-reverse', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12 },
  headingCopy: { flex: 1, minWidth: 220, alignItems: 'flex-end' },
  kicker: { fontSize: 11, color: colors.green, fontWeight: '800', writingDirection: 'rtl' },
  pageTitle: { fontSize: 28, fontWeight: '900', color: colors.ink, marginTop: 6, textAlign: 'right', writingDirection: 'rtl' },
  pageSubtitle: { fontSize: 12, color: colors.muted, marginTop: 8, textAlign: 'right', writingDirection: 'rtl', lineHeight: 20 },
  primaryButton: { minHeight: 42, paddingHorizontal: 16, borderRadius: 8, backgroundColor: colors.greenDark, alignItems: 'center', justifyContent: 'center' },
  primaryButtonText: { color: colors.onDark, fontSize: 11, fontWeight: '800', writingDirection: 'rtl' },
  secondaryButton: { marginTop: 12, minHeight: 36, borderRadius: 7, borderWidth: 1, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' },
  secondaryButtonText: { color: colors.inkSoft, fontSize: 10, fontWeight: '800', writingDirection: 'rtl' },
  submitButton: { marginTop: 14 },
  accountCard: { backgroundColor: colors.paper, borderWidth: 1, borderColor: colors.line, borderRadius: 12, padding: 18, gap: 12 },
  accountHeader: { flexDirection: 'row-reverse', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  accountTitle: { color: colors.ink, fontSize: 18, fontWeight: '900', textAlign: 'right', writingDirection: 'rtl' },
  badge: { backgroundColor: colors.greenLight, borderRadius: 7, paddingHorizontal: 10, paddingVertical: 5 },
  badgeText: { color: colors.greenDark, fontSize: 9, fontWeight: '800', writingDirection: 'rtl' },
  statGrid: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 10 },
  stat: { minWidth: 130, flexGrow: 1, backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.line, borderRadius: 9, padding: 12 },
  statLabel: { color: colors.muted, fontSize: 9, textAlign: 'right', writingDirection: 'rtl' },
  statValue: { color: colors.ink, fontSize: 13, fontWeight: '800', marginTop: 6, textAlign: 'right', writingDirection: 'rtl' },
  panel: { backgroundColor: colors.paper, borderWidth: 1, borderColor: colors.line, borderRadius: 12, padding: 18, gap: 10 },
  panelTitle: { color: colors.ink, fontSize: 16, fontWeight: '900', textAlign: 'right', writingDirection: 'rtl' },
  muted: { color: colors.muted, fontSize: 11, textAlign: 'right', writingDirection: 'rtl', lineHeight: 20 },
  chipRow: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 8, marginTop: 6 },
  chip: { borderWidth: 1, borderColor: colors.line, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8 },
  chipActive: { backgroundColor: colors.greenDark, borderColor: colors.greenDark },
  chipText: { color: colors.inkSoft, fontSize: 10, fontWeight: '800', writingDirection: 'rtl' },
  chipTextActive: { color: colors.onDark },
  field: { gap: 6, marginTop: 6 },
  fieldLabel: { color: colors.muted, fontSize: 10, fontWeight: '700', textAlign: 'right', writingDirection: 'rtl' },
  input: { minHeight: 42, borderWidth: 1, borderColor: colors.line, borderRadius: 8, paddingHorizontal: 12, color: colors.ink, textAlign: 'right', writingDirection: 'rtl', backgroundColor: colors.surfaceAlt },
  listHeader: { flexDirection: 'row-reverse', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  search: { minWidth: 180, flexGrow: 1, maxWidth: 320, minHeight: 40, borderWidth: 1, borderColor: colors.line, borderRadius: 8, paddingHorizontal: 12, color: colors.ink, textAlign: 'right', writingDirection: 'rtl' },
  productGrid: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 12, marginTop: 12 },
  productCard: { minWidth: 240, flexGrow: 1, flexBasis: 260, borderWidth: 1, borderColor: colors.line, borderRadius: 10, padding: 14, backgroundColor: colors.surfaceAlt },
  productTitle: { color: colors.ink, fontSize: 14, fontWeight: '900', textAlign: 'right', writingDirection: 'rtl' },
  productMeta: { color: colors.muted, fontSize: 10, marginTop: 6, textAlign: 'right', writingDirection: 'rtl' },
  tierList: { marginTop: 12, gap: 6 },
  tierRow: { flexDirection: 'row-reverse', justifyContent: 'space-between', alignItems: 'center', gap: 8, backgroundColor: colors.surfaceAlt, borderRadius: 7, paddingHorizontal: 10, paddingVertical: 8 },
  tierQty: { color: colors.inkSoft, fontSize: 10, fontWeight: '700', writingDirection: 'rtl' },
  tierPrice: { color: colors.greenDark, fontSize: 11, fontWeight: '900', writingDirection: 'rtl' },
});
}
