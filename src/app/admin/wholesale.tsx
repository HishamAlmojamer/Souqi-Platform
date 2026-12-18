import { useState } from 'react';
import { ScrollView, Text, View } from '@/components/b2b/rn';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ApiFeedback } from '@/components/b2b/ApiFeedback';
import { AppHeader } from '@/components/b2b/AppHeader';
import { lifecycleStyles as s } from '@/components/b2b/lifecycleStyles';
import { MotionPressable, ScreenEntrance } from '@/components/b2b/motion';
import { formatDate, formatMoney, useApiMutation, useApiQuery } from '@/data/api';
import {
  businessTypeLabels,
  tierLabels,
  wholesaleStatusLabels,
  WHOLESALE_STATUSES,
  WHOLESALE_TIERS,
  type ApiWholesaleAccount,
  type WholesaleAccountStatus,
  type WholesaleTier,
} from '@/data/wholesale';

type AccountsPayload = { accounts: ApiWholesaleAccount[] };

export default function AdminWholesaleScreen() {
  const [filter, setFilter] = useState<WholesaleAccountStatus | 'ALL'>('PENDING');
  const accountsQuery = useApiQuery<AccountsPayload>(
    filter === 'ALL' ? '/api/admin/wholesale/accounts' : `/api/admin/wholesale/accounts?status=${filter}`,
    10_000,
    10_000,
  );
  const decide = useApiMutation();
  const accounts = accountsQuery.data?.accounts ?? [];

  const updateAccount = async (accountId: string, status: 'APPROVED' | 'REJECTED' | 'SUSPENDED', tier?: WholesaleTier) => {
    try {
      await decide.mutateAsync({
        path: `/api/admin/wholesale/accounts/${accountId}`,
        method: 'PATCH',
        body: { status, ...(tier ? { tier } : {}) },
      });
    } catch {
      // handled by mutation error rendering
    }
  };

  return (
    <SafeAreaView style={s.safeArea} edges={['top']}>
      <AppHeader active="admin" />
      <ScrollView contentContainerStyle={s.page} showsVerticalScrollIndicator={false}>
        <ScreenEntrance style={s.content}>
          <View style={s.headingRow}>
            <View style={s.headingCopy}>
              <Text style={s.kicker}>Wholesale approvals</Text>
              <Text style={s.pageTitle}>حسابات الجملة</Text>
              <Text style={s.pageSubtitle}>راجع طلبات مؤسسات المشترين وامنح فئات الأسعار المتدرجة وحدود الائتمان.</Text>
            </View>
          </View>

          <View style={s.chipRow}>
            {(['ALL', ...WHOLESALE_STATUSES] as const).map((status) => (
              <MotionPressable
                key={status}
                accessibilityRole="button"
                accessibilityState={{ selected: filter === status }}
                onPress={() => setFilter(status)}
                style={[s.chip, filter === status && s.chipActive]}
              >
                <Text style={[s.chipText, filter === status && s.chipTextActive]}>
                  {status === 'ALL' ? 'الكل' : wholesaleStatusLabels[status]}
                </Text>
              </MotionPressable>
            ))}
          </View>

          <ApiFeedback
            loading={accountsQuery.isLoading}
            error={accountsQuery.error ?? decide.error}
            empty={!accountsQuery.isLoading && accounts.length === 0}
            emptyTitle="لا توجد طلبات في هذه الحالة"
            emptyBody="ستظهر طلبات حسابات الجملة هنا بعد تقديمها من بوابة المشتري."
            onRetry={() => { void accountsQuery.refetch(); }}
          />

          <View style={s.list}>
            {accounts.map((account) => (
              <View key={account.id} style={s.card}>
                <View style={s.cardHeader}>
                  <View style={{ flex: 1, alignItems: 'flex-end' }}>
                    <Text style={s.cardTitle}>{account.organization?.displayName ?? account.organizationId}</Text>
                    <Text style={s.meta}>
                      {businessTypeLabels[account.businessType]} · {wholesaleStatusLabels[account.status]} · {tierLabels[account.tier]}
                    </Text>
                  </View>
                </View>
                <View style={s.detailRow}>
                  <Text style={s.detailLabel}>حد الائتمان</Text>
                  <Text style={s.detailValue}>
                    {account.creditLimitCents ? formatMoney(account.creditLimitCents, account.currency) : '—'}
                  </Text>
                </View>
                <View style={s.detailRow}>
                  <Text style={s.detailLabel}>شروط الدفع</Text>
                  <Text style={s.detailValue}>{account.paymentTerms || '—'}</Text>
                </View>
                <View style={s.detailRow}>
                  <Text style={s.detailLabel}>السجل التجاري</Text>
                  <Text style={s.detailValue}>{account.commercialRegNumber || '—'}</Text>
                </View>
                <View style={s.detailRow}>
                  <Text style={s.detailLabel}>تاريخ الطلب</Text>
                  <Text style={s.detailValue}>{formatDate(account.createdAt)}</Text>
                </View>
                {account.status === 'PENDING' ? (
                  <View style={s.chipRow}>
                    {WHOLESALE_TIERS.map((tier) => (
                      <MotionPressable
                        key={tier}
                        accessibilityRole="button"
                        disabled={decide.isPending}
                        onPress={() => { void updateAccount(account.id, 'APPROVED', tier); }}
                        style={s.chip}
                      >
                        <Text style={s.chipText}>اعتماد {tierLabels[tier]}</Text>
                      </MotionPressable>
                    ))}
                    <MotionPressable
                      accessibilityRole="button"
                      disabled={decide.isPending}
                      onPress={() => { void updateAccount(account.id, 'REJECTED'); }}
                      style={[s.chip, { borderColor: '#C97B63' }]}
                    >
                      <Text style={[s.chipText, { color: '#9B4A32' }]}>رفض</Text>
                    </MotionPressable>
                  </View>
                ) : null}
                {account.status === 'APPROVED' ? (
                  <MotionPressable
                    accessibilityRole="button"
                    disabled={decide.isPending}
                    onPress={() => { void updateAccount(account.id, 'SUSPENDED'); }}
                    style={[s.button, { marginTop: 12 }]}
                  >
                    <Text style={s.buttonText}>إيقاف الحساب</Text>
                  </MotionPressable>
                ) : null}
              </View>
            ))}
          </View>
        </ScreenEntrance>
      </ScrollView>
    </SafeAreaView>
  );
}
