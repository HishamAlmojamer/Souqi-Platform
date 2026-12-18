import { useState } from 'react';
import { ScrollView, Text, View } from '@/components/b2b/rn';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ApiFeedback } from '@/components/b2b/ApiFeedback';
import { AppHeader } from '@/components/b2b/AppHeader';
import { lifecycleStyles as s } from '@/components/b2b/lifecycleStyles';
import { MotionPressable, ScreenEntrance } from '@/components/b2b/motion';
import { formatDate, formatMoney, useApiMutation, useApiQuery } from '@/data/api';
import {
  financialRequestStatusMeta,
  type ApiFinancialServiceRequest,
  type FinancialRequestList,
  type FinancialServiceRequestStatus,
} from '@/data/business';

export default function AdminFinanceScreen() {
  const [filter, setFilter] = useState<FinancialServiceRequestStatus | 'ALL'>('SUBMITTED');
  const requestsQuery = useApiQuery<FinancialRequestList>(
    filter === 'ALL' ? '/api/admin/financial-services/requests' : `/api/admin/financial-services/requests?status=${filter}`,
    10_000,
    10_000,
  );
  const decide = useApiMutation();
  const requests = requestsQuery.data?.requests ?? [];

  const updateRequest = async (request: ApiFinancialServiceRequest, status: 'IN_REVIEW' | 'APPROVED' | 'DECLINED') => {
    try {
      await decide.mutateAsync({
        path: `/api/admin/financial-services/requests/${request.id}`,
        method: 'PATCH',
        body: { status },
      });
    } catch {
      // mutation error is surfaced by ApiFeedback
    }
  };

  return (
    <SafeAreaView style={s.safeArea} edges={['top']}>
      <AppHeader active="admin" />
      <ScrollView contentContainerStyle={s.page} showsVerticalScrollIndicator={false}>
        <ScreenEntrance style={s.content}>
          <View style={s.headingRow}>
            <View style={s.headingCopy}>
              <Text style={s.kicker}>Financial services review</Text>
              <Text style={s.pageTitle}>طلبات الخدمات المالية</Text>
              <Text style={s.pageSubtitle}>راجع طلبات التمويل المقدمة من المؤسسات وحدّث حالتها مع ملاحظات المراجع.</Text>
            </View>
          </View>

          <View style={s.chipRow}>
            {(['ALL', 'SUBMITTED', 'IN_REVIEW', 'APPROVED', 'DECLINED'] as const).map((status) => (
              <MotionPressable
                key={status}
                accessibilityRole="button"
                accessibilityState={{ selected: filter === status }}
                onPress={() => setFilter(status)}
                style={[s.chip, filter === status && s.chipActive]}
              >
                <Text style={[s.chipText, filter === status && s.chipTextActive]}>
                  {status === 'ALL' ? 'الكل' : financialRequestStatusMeta[status].label}
                </Text>
              </MotionPressable>
            ))}
          </View>

          <ApiFeedback
            loading={requestsQuery.isLoading}
            error={requestsQuery.error ?? decide.error}
            empty={!requestsQuery.isLoading && requests.length === 0}
            emptyTitle="لا توجد طلبات في هذا التصنيف"
            emptyBody="ستظهر هنا طلبات التمويل التي تقدمها المؤسسات."
            onRetry={() => { void requestsQuery.refetch(); }}
          />

          <View style={s.list}>
            {requests.map((request) => (
              <View key={request.id} style={s.card}>
                <View style={s.cardHeader}>
                  <View style={{ flex: 1, alignItems: 'flex-end' }}>
                    <Text style={s.cardTitle}>{request.service?.titleAr ?? request.serviceId}</Text>
                    <Text style={s.meta}>
                      {request.organization?.displayName ?? request.organizationId} · {financialRequestStatusMeta[request.status].label}
                    </Text>
                  </View>
                </View>
                <View style={s.detailRow}>
                  <Text style={s.detailLabel}>المبلغ</Text>
                  <Text style={s.detailValue}>{formatMoney(request.requestedAmountCents, request.currency)}</Text>
                </View>
                <View style={s.detailRow}>
                  <Text style={s.detailLabel}>الغرض</Text>
                  <Text style={s.detailValue}>{request.purpose}</Text>
                </View>
                <View style={s.detailRow}>
                  <Text style={s.detailLabel}>مقدم الطلب</Text>
                  <Text style={s.detailValue}>{request.requester?.fullName ?? '—'}</Text>
                </View>
                <View style={s.detailRow}>
                  <Text style={s.detailLabel}>التاريخ</Text>
                  <Text style={s.detailValue}>{formatDate(request.createdAt)}</Text>
                </View>
                {request.status !== 'APPROVED' && request.status !== 'DECLINED' ? (
                  <View style={s.chipRow}>
                    {request.status === 'SUBMITTED' ? (
                      <MotionPressable
                        accessibilityRole="button"
                        disabled={decide.isPending}
                        onPress={() => { void updateRequest(request, 'IN_REVIEW'); }}
                        style={s.chip}
                      >
                        <Text style={s.chipText}>قيد المراجعة</Text>
                      </MotionPressable>
                    ) : null}
                    <MotionPressable
                      accessibilityRole="button"
                      disabled={decide.isPending}
                      onPress={() => { void updateRequest(request, 'APPROVED'); }}
                      style={s.chip}
                    >
                      <Text style={s.chipText}>موافقة</Text>
                    </MotionPressable>
                    <MotionPressable
                      accessibilityRole="button"
                      disabled={decide.isPending}
                      onPress={() => { void updateRequest(request, 'DECLINED'); }}
                      style={[s.chip, { borderColor: '#C97B63' }]}
                    >
                      <Text style={[s.chipText, { color: '#9B4A32' }]}>رفض</Text>
                    </MotionPressable>
                  </View>
                ) : null}
                {request.reviewerNotes ? (
                  <Text style={s.meta}>ملاحظات المراجع: {request.reviewerNotes}</Text>
                ) : null}
              </View>
            ))}
          </View>
        </ScreenEntrance>
      </ScrollView>
    </SafeAreaView>
  );
}
