import { ScrollView, Text, View } from '@/components/b2b/rn';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ApiFeedback } from '@/components/b2b/ApiFeedback';
import { AppHeader } from '@/components/b2b/AppHeader';
import { StatusPill } from '@/components/b2b/StatusPill';
import { lifecycleStyles as s } from '@/components/b2b/lifecycleStyles';
import { MotionPressable, ScreenEntrance } from '@/components/b2b/motion';
import {
  formatDate,
  INSPECTION_STATUS,
  statusInfo,
  useApiMutation,
  useApiQuery,
  type ApiInspectionReport,
} from '@/data/api';
import {
  inspectionKindLabels,
  inspectionStatusLabels,
  type ApiQualityInspection,
  type ApiQualityInspectionList,
  type QualityInspectionStatus,
} from '@/data/manufacturing';

type ReportsPayload = { reports: ApiInspectionReport[] };

export default function AdminInspectionsScreen() {
  const reportsQuery = useApiQuery<ReportsPayload>('/api/admin/inspection-reports', 10_000, 10_000);
  const qualityQuery = useApiQuery<ApiQualityInspectionList>('/api/admin/quality-inspections', 10_000, 10_000);
  const changeStatus = useApiMutation<{ report: ApiInspectionReport }>();
  const decideQuality = useApiMutation<{ inspection: ApiQualityInspection }>();
  const reports = reportsQuery.data?.reports ?? [];
  const qualityInspections = qualityQuery.data?.inspections ?? [];

  const updateQuality = async (inspection: ApiQualityInspection, status: QualityInspectionStatus) => {
    try {
      await decideQuality.mutateAsync({
        path: `/api/quality-inspections/${inspection.id}`,
        method: 'PATCH',
        body: { status },
      });
    } catch {
      // handled by mutation error rendering
    }
  };

  const update = async (report: ApiInspectionReport, status: 'APPROVED' | 'REJECTED') => {
    try {
      await changeStatus.mutateAsync({
        path: `/api/inspection-reports/${report.id}/status`,
        body: { status, notes: status === 'APPROVED' ? 'تمت المراجعة من قبل إدارة المنصة.' : 'مرفوض بعد المراجعة.' },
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
              <Text style={s.kicker}>Audit review queue</Text>
              <Text style={s.pageTitle}>مراجعة تقارير التدقيق والفحص</Text>
              <Text style={s.pageSubtitle}>تعتمد هنا تقارير المصانع قبل ظهورها للمشترين كـ «مصنع مدقق».</Text>
            </View>
          </View>

          <ApiFeedback
            loading={reportsQuery.isLoading}
            error={reportsQuery.error ?? changeStatus.error}
            empty={!reportsQuery.isLoading && reports.length === 0}
            emptyTitle="لا توجد تقارير بانتظار المراجعة"
            emptyBody="ستظهر التقارير المقدمة من المصانع والجهات المستقلة هنا."
            onRetry={() => { void reportsQuery.refetch(); }}
          />

          <View style={s.list}>
            {reports.map((report) => {
              const info = statusInfo(INSPECTION_STATUS, report.status);
              return (
                <View key={report.id} style={s.card}>
                  <View style={s.cardHeader}>
                    <View style={{ flex: 1, alignItems: 'flex-end' }}>
                      <Text style={s.cardTitle}>{report.kind} · {report.issuer}</Text>
                      <Text style={s.meta}>{report.organization?.displayName ?? 'مصنع'}</Text>
                    </View>
                    <StatusPill label={info.label} tone={info.tone} small />
                  </View>
                  <View style={s.detailRow}><Text style={s.detailLabel}>رقم التقرير</Text><Text style={s.detailValue}>{report.reportNumber ?? '—'}</Text></View>
                  <View style={s.detailRow}><Text style={s.detailLabel}>تاريخ الإصدار</Text><Text style={s.detailValue}>{formatDate(report.issuedAt)}</Text></View>
                  <View style={s.detailRow}><Text style={s.detailLabel}>النتيجة</Text><Text style={s.detailValue}>{report.score === null ? '—' : `${report.score}/100`}</Text></View>
                  <Text style={s.body}>{report.notes ?? report.scope ?? 'لا توجد ملاحظات.'}</Text>
                  <Text style={s.meta}>الملف: {report.objectKey}</Text>
                  <View style={s.buttonRow}>
                    <MotionPressable accessibilityRole="button" style={s.button} onPress={() => { void update(report, 'APPROVED'); }}>
                      <Text style={s.buttonText}>اعتماد التقرير</Text>
                    </MotionPressable>
                    <MotionPressable accessibilityRole="button" style={[s.button, { backgroundColor: '#FBECE2' }]} onPress={() => { void update(report, 'REJECTED'); }}>
                      <Text style={[s.buttonText, { color: '#8A4A29' }]}>رفض</Text>
                    </MotionPressable>
                  </View>
                </View>
              );
            })}
          </View>

          <View style={{ marginTop: 24, gap: 12 }}>
            <View style={s.card}>
              <Text style={s.panelTitle}>طلبات فحص الجودة</Text>
              <Text style={s.panelSubtitle}>فحوصات التصنيع والعلامة الخاصة عبر المنصة.</Text>
            </View>
            <ApiFeedback
              loading={qualityQuery.isLoading}
              error={qualityQuery.error ?? decideQuality.error}
              empty={!qualityQuery.isLoading && qualityInspections.length === 0}
              emptyTitle="لا توجد فحوصات جودة"
              emptyBody="ستظهر طلبات الفحص الواردة من مشاريع التصنيع هنا."
              onRetry={() => { void qualityQuery.refetch(); }}
            />
            <View style={s.list}>
              {qualityInspections.map((inspection) => (
                <View key={inspection.id} style={s.card}>
                  <View style={s.cardHeader}>
                    <View style={{ flex: 1, alignItems: 'flex-end' }}>
                      <Text style={s.cardTitle}>{inspectionKindLabels[inspection.kind]} · {inspection.manufacturingProject?.title ?? inspection.organization?.displayName ?? 'فحص'}</Text>
                      <Text style={s.meta}>
                        {inspection.factory?.name ?? 'بدون مصنع'} · {inspection.scheduledAt ? formatDate(inspection.scheduledAt) : 'بدون موعد'} · {inspection.inspector?.fullName ?? 'بدون مفتش'}
                      </Text>
                    </View>
                    <StatusPill label={inspectionStatusLabels[inspection.status]} tone={inspection.status === 'PASSED' ? 'green' : inspection.status === 'FAILED' ? 'amber' : 'blue'} small />
                  </View>
                  {inspection.notes ? <Text style={s.body}>{inspection.notes}</Text> : null}
                  {inspection.score !== null ? <Text style={s.meta}>النتيجة: {inspection.score}/100</Text> : null}
                  <View style={s.buttonRow}>
                    {inspection.status === 'REQUESTED' ? (
                      <MotionPressable accessibilityRole="button" style={s.button} onPress={() => { void updateQuality(inspection, 'ASSIGNED'); }}>
                        <Text style={s.buttonText}>تعيين</Text>
                      </MotionPressable>
                    ) : null}
                    {inspection.status === 'ASSIGNED' ? (
                      <MotionPressable accessibilityRole="button" style={s.button} onPress={() => { void updateQuality(inspection, 'IN_PROGRESS'); }}>
                        <Text style={s.buttonText}>بدء الفحص</Text>
                      </MotionPressable>
                    ) : null}
                    {inspection.status === 'IN_PROGRESS' ? (
                      <>
                        <MotionPressable accessibilityRole="button" style={s.button} onPress={() => { void updateQuality(inspection, 'PASSED'); }}>
                          <Text style={s.buttonText}>ناجح</Text>
                        </MotionPressable>
                        <MotionPressable accessibilityRole="button" style={s.button} onPress={() => { void updateQuality(inspection, 'CONDITIONAL_PASS'); }}>
                          <Text style={s.buttonText}>نجاح مشروط</Text>
                        </MotionPressable>
                        <MotionPressable accessibilityRole="button" style={[s.button, { backgroundColor: '#FBECE2' }]} onPress={() => { void updateQuality(inspection, 'FAILED'); }}>
                          <Text style={[s.buttonText, { color: '#8A4A29' }]}>فاشل</Text>
                        </MotionPressable>
                      </>
                    ) : null}
                  </View>
                </View>
              ))}
            </View>
          </View>
        </ScreenEntrance>
      </ScrollView>
    </SafeAreaView>
  );
}
