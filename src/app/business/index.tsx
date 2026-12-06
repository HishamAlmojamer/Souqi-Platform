import { Link } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppHeader } from '@/components/b2b/AppHeader';
import { StatusPill } from '@/components/b2b/StatusPill';
import { FeedbackBanner, MotionPressable, ScreenEntrance } from '@/components/b2b/motion';
import { colors } from '@/components/b2b/palette';
import { containerStyle, useResponsive } from '@/components/b2b/responsive';
import { formatDate, formatMoney, useApiMutation, useApiQuery } from '@/data/api';
import type { ApiProduct } from '@/data/api';
import {
  BUSINESS_ORDER_TYPES,
  orderStatusMeta,
  orderTypeLabels,
  type BusinessOrderList,
  type BusinessOrderPayload,
  type BusinessOrderType,
} from '@/data/business';
import { useAuth } from '@/state/AuthContext';

type ProductsPayload = { products: ApiProduct[] };

export default function BusinessOrdersScreen() {
  const { activeOrganization, hasPermission } = useAuth();
  const { gutter } = useResponsive();
  const organizationId = activeOrganization?.id;
  const canManage = Boolean(organizationId) && hasPermission('businessOrder.manage');
  const ordersQuery = useApiQuery<BusinessOrderList>(organizationId ? '/api/business-orders?scope=all' : null);
  const productsQuery = useApiQuery<ProductsPayload>(canManage ? '/api/products?pageSize=100' : null);
  const createOrder = useApiMutation<BusinessOrderPayload>();
  const [showForm, setShowForm] = useState(false);
  const [orderType, setOrderType] = useState<BusinessOrderType>('B2B_WHOLESALE');
  const [productId, setProductId] = useState<string | null>(null);
  const [quantity, setQuantity] = useState('');
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState('');
  const [notice, setNotice] = useState('');

  const orders = ordersQuery.data?.orders ?? [];
  const products = useMemo(
    () => (productsQuery.data?.products ?? []).filter((product) => product.status === 'ACTIVE' && product.supplierOrgId !== organizationId),
    [productsQuery.data?.products, organizationId],
  );
  const selectedProduct = products.find((product) => product.id === productId) ?? null;

  const submit = async () => {
    setFormError('');
    setNotice('');
    if (!organizationId) {
      setFormError('ط§ط®طھط± ظ…ط¤ط³ط³ط© ظ‚ط¨ظ„ ط¥ظ†ط´ط§ط، ط£ظ…ط± ط§ظ„ط¹ظ…ظ„.');
      return;
    }
    if (!selectedProduct) {
      setFormError('ط§ط®طھط± ظ…ظ†طھط¬ط§ظ‹ ظ…ظ† ط§ظ„ظƒطھط§ظ„ظˆط¬.');
      return;
    }
    const parsedQuantity = Number(quantity);
    if (!Number.isFinite(parsedQuantity) || parsedQuantity < selectedProduct.minOrderQuantity) {
      setFormError(`ط§ظ„ط­ط¯ ط§ظ„ط£ط¯ظ†ظ‰ ظ„ظ„ط·ظ„ط¨ ظ‡ظˆ ${selectedProduct.minOrderQuantity}.`);
      return;
    }
    const unitPriceCents = Number(selectedProduct.priceCents ?? 0);
    try {
      const result = await createOrder.mutateAsync({
        path: '/api/business-orders',
        body: {
          orderType,
          buyerOrgId: organizationId,
          sellerOrgId: selectedProduct.supplierOrgId,
          currency: selectedProduct.currency,
          notes: notes.trim() || null,
          items: [
            {
              productId: selectedProduct.id,
              title: selectedProduct.title,
              sku: selectedProduct.sku ?? null,
              quantity: Math.round(parsedQuantity),
              unitPriceCents,
            },
          ],
        },
      });
      setNotice(`طھظ… ط¥ظ†ط´ط§ط، ط£ظ…ط± ط§ظ„ط¹ظ…ظ„ ${result.order.orderNumber}.`);
      setQuantity('');
      setNotes('');
      setProductId(null);
      setShowForm(false);
    } catch (cause) {
      setFormError(cause instanceof Error ? cause.message : 'طھط¹ط°ط± ط¥ظ†ط´ط§ط، ط£ظ…ط± ط§ظ„ط¹ظ…ظ„.');
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <AppHeader active="business" />
      <ScrollView contentContainerStyle={[styles.page, { paddingHorizontal: gutter }]} showsVerticalScrollIndicator={false}>
        <ScreenEntrance style={styles.content}>
          <View style={styles.headingRow}>
            <View style={styles.headingCopy}>
              <Text style={styles.kicker}>Business Orders & Payments</Text>
              <Text style={styles.pageTitle}>ط£ظˆط§ظ…ط± ط§ظ„ط£ط¹ظ…ط§ظ„ ظˆط§ظ„ظ…ط¯ظپظˆط¹ط§طھ</Text>
              <Text style={styles.pageSubtitle}>
                ط£ظ†ط´ط¦ ط£ظˆط§ظ…ط± ط´ط±ط§ط، طھط¬ط§ط±ظٹط©طŒ طھط§ط¨ط¹ ط­ط§ظ„ط© ط§ظ„ط¯ظپط¹ ظˆط§ظ„طھط³ظ„ظٹظ…طŒ ظˆط£ط¯ط± ط¹ظ…ظ„ظٹط§طھ ط§ظ„ط´ط­ظ† ظ…ظ† ظ…ظƒط§ظ† ظˆط§ط­ط¯.
              </Text>
            </View>
            {canManage ? (
              <MotionPressable
                accessibilityRole="button"
                onPress={() => setShowForm((open) => !open)}
                style={styles.primaryButton}
              >
                <Text style={styles.primaryButtonText}>{showForm ? 'ط¥ط؛ظ„ط§ظ‚ ط§ظ„ظ†ظ…ظˆط°ط¬' : 'ط£ظ…ط± ط¹ظ…ظ„ ط¬ط¯ظٹط¯'}</Text>
              </MotionPressable>
            ) : null}
          </View>

          {notice ? <FeedbackBanner text={notice} tone="success" /> : null}

          {showForm && canManage ? (
            <View style={styles.panel}>
              <Text style={styles.panelTitle}>ط¥ظ†ط´ط§ط، ط£ظ…ط± ط¹ظ…ظ„</Text>
              <Text style={styles.label}>ظ†ظˆط¹ ط§ظ„ط£ظ…ط±</Text>
              <View style={styles.chipRow}>
                {BUSINESS_ORDER_TYPES.map((type) => (
                  <MotionPressable
                    key={type}
                    accessibilityRole="button"
                    accessibilityState={{ selected: orderType === type }}
                    onPress={() => setOrderType(type)}
                    style={[styles.chip, orderType === type && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, orderType === type && styles.chipTextActive]}>{orderTypeLabels[type]}</Text>
                  </MotionPressable>
                ))}
              </View>
              <Text style={styles.label}>ط§ظ„ظ…ظ†طھط¬</Text>
              {products.length ? (
                <View style={styles.chipRow}>
                  {products.slice(0, 12).map((product) => (
                    <MotionPressable
                      key={product.id}
                      accessibilityRole="button"
                      accessibilityState={{ selected: productId === product.id }}
                      onPress={() => setProductId(product.id)}
                      style={[styles.chip, productId === product.id && styles.chipActive]}
                    >
                      <Text style={[styles.chipText, productId === product.id && styles.chipTextActive]}>{product.title}</Text>
                    </MotionPressable>
                  ))}
                </View>
              ) : (
                <Text style={styles.empty}>ظ„ط§ طھظˆط¬ط¯ ظ…ظ†طھط¬ط§طھ ظ…طھط§ط­ط© ظ„ظ„ط·ظ„ط¨ ط­ط§ظ„ظٹط§ظ‹.</Text>
              )}
              <Field label="ط§ظ„ظƒظ…ظٹط©" value={quantity} onChangeText={setQuantity} placeholder={selectedProduct ? String(selectedProduct.minOrderQuantity) : '100'} keyboardType="numeric" />
              <Field label="ظ…ظ„ط§ط­ط¸ط§طھ" value={notes} onChangeText={setNotes} placeholder="ط´ط±ظˆط· ط§ظ„طھط³ظ„ظٹظ… ط£ظˆ ط§ظ„طھط؛ظ„ظٹظپ" multiline />
              {formError ? <FeedbackBanner text={formError} tone="error" /> : null}
              <MotionPressable accessibilityRole="button" onPress={() => void submit()} style={styles.primaryButton}>
                <Text style={styles.primaryButtonText}>{createOrder.isPending ? 'ط¬ط§ط±ظچ ط§ظ„ط¥ظ†ط´ط§ط،â€¦' : 'طھط£ظƒظٹط¯ ط§ظ„ط£ظ…ط±'}</Text>
              </MotionPressable>
            </View>
          ) : null}

          {ordersQuery.isLoading ? <Text style={styles.empty}>ط¬ط§ط±ظچ طھط­ظ…ظٹظ„ ط£ظˆط§ظ…ط± ط§ظ„ط¹ظ…ظ„â€¦</Text> : null}
          {!ordersQuery.isLoading && !orders.length ? <Text style={styles.empty}>ظ„ط§ طھظˆط¬ط¯ ط£ظˆط§ظ…ط± ط¹ظ…ظ„ ط¨ط¹ط¯.</Text> : null}

          <View style={styles.list}>
            {orders.map((order) => (
              <Link key={order.id} href={`/business/${order.id}`} asChild>
                <MotionPressable accessibilityRole="link" style={styles.card}>
                  <View style={styles.cardHeader}>
                    <Text style={styles.cardTitle}>{order.orderNumber}</Text>
                    <StatusPill label={orderStatusMeta[order.status].label} tone={orderStatusMeta[order.status].tone} small />
                  </View>
                  <Text style={styles.meta}>
                    {orderTypeLabels[order.orderType]} آ· {order.sellerOrg?.displayName ?? 'ظ…ظˆط±ظ‘ط¯'} آ· {formatDate(order.createdAt)}
                  </Text>
                  <View style={styles.cardFooter}>
                    <Text style={styles.amount}>{formatMoney(order.totalCents, order.currency)}</Text>
                    <Text style={styles.meta}>{order.items?.length ?? 0} ط¨ظ†ط¯</Text>
                  </View>
                </MotionPressable>
              </Link>
            ))}
          </View>
        </ScreenEntrance>
      </ScrollView>
    </SafeAreaView>
  );
}

function Field({
  label,
  value,
  onChangeText,
  placeholder,
  multiline,
  keyboardType,
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder?: string;
  multiline?: boolean;
  keyboardType?: 'default' | 'numeric';
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.textMuted}
        keyboardType={keyboardType ?? 'default'}
        multiline={multiline}
        style={[styles.input, multiline && styles.inputMultiline]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.surfaceAlt },
  page: { paddingVertical: 28 },
  content: { ...containerStyle, gap: 18 },
  headingRow: { flexDirection: 'row-reverse', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 14 },
  headingCopy: { flex: 1, minWidth: 240, alignItems: 'flex-end', gap: 4 },
  kicker: { color: colors.accentDark, fontSize: 11, fontWeight: '700', letterSpacing: 1 },
  pageTitle: { color: colors.text, fontSize: 26, fontWeight: '800', textAlign: 'right', writingDirection: 'rtl' },
  pageSubtitle: { color: colors.textSoft, fontSize: 13, lineHeight: 21, textAlign: 'right', writingDirection: 'rtl' },
  primaryButton: { backgroundColor: colors.accentDark, paddingHorizontal: 20, paddingVertical: 12, borderRadius: 12, alignItems: 'center' },
  primaryButtonText: { color: colors.surface, fontWeight: '700', fontSize: 13, writingDirection: 'rtl' },
  panel: { backgroundColor: colors.surface, borderRadius: 16, borderWidth: 1, borderColor: colors.line, padding: 18, gap: 12 },
  panelTitle: { color: colors.text, fontSize: 16, fontWeight: '800', textAlign: 'right', writingDirection: 'rtl' },
  chipRow: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 8 },
  chip: { borderWidth: 1, borderColor: colors.line, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8 },
  chipActive: { backgroundColor: colors.accentDark, borderColor: colors.accentDark },
  chipText: { color: colors.textSoft, fontSize: 12, writingDirection: 'rtl' },
  chipTextActive: { color: colors.surface, fontWeight: '700' },
  field: { gap: 6 },
  label: { color: colors.textSoft, fontSize: 12, fontWeight: '600', textAlign: 'right', writingDirection: 'rtl' },
  input: { borderWidth: 1, borderColor: colors.line, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, color: colors.text, textAlign: 'right', writingDirection: 'rtl', backgroundColor: colors.surfaceAlt },
  inputMultiline: { minHeight: 84, textAlignVertical: 'top' },
  empty: { color: colors.textMuted, fontSize: 13, textAlign: 'right', writingDirection: 'rtl' },
  list: { gap: 12 },
  card: { backgroundColor: colors.surface, borderRadius: 16, borderWidth: 1, borderColor: colors.line, padding: 16, gap: 8 },
  cardHeader: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  cardTitle: { color: colors.text, fontSize: 15, fontWeight: '800', writingDirection: 'ltr' },
  meta: { color: colors.textMuted, fontSize: 12, textAlign: 'right', writingDirection: 'rtl' },
  cardFooter: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  amount: { color: colors.accentDark, fontSize: 15, fontWeight: '800', writingDirection: 'rtl' },
});
