import { Link, useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from '@/components/b2b/rn';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ApiFeedback } from '@/components/b2b/ApiFeedback';
import { AppHeader } from '@/components/b2b/AppHeader';
import { StatusPill } from '@/components/b2b/StatusPill';
import { lifecycleStyles as s } from '@/components/b2b/lifecycleStyles';
import { FeedbackBanner, MotionPressable, ScreenEntrance } from '@/components/b2b/motion';
import { formatDate, formatMoney, formatNumber, useApiMutation, useApiQuery } from '@/data/api';
import {
  inspectionKindLabels,
  inspectionStatusLabels,
  MANUFACTURING_STEPS,
  projectStatusLabels,
  projectTypeLabels,
  QUALITY_INSPECTION_KINDS,
  type ApiManufacturingProject,
  type ApiQualityInspection,
  type ManufacturingProjectStatus,
  type QualityInspectionKind,
  type QualityInspectionStatus,
} from '@/data/manufacturing';
import { useAuth } from '@/state/AuthContext';

import { useTheme } from '@/state/ThemeContext';

type ProjectPayload = { project: ApiManufacturingProject };
type InspectionPayload = { inspection: ApiQualityInspection };

const NEXT_STATUSES: Record<ManufacturingProjectStatus, ManufacturingProjectStatus[]> = {
  DRAFT: ['SCOPING', 'CANCELLED'],
  SCOPING: ['SAMPLING', 'IN_PRODUCTION', 'CANCELLED'],
  SAMPLING: ['IN_PRODUCTION', 'CANCELLED'],
  IN_PRODUCTION: ['QUALITY_CHECK', 'CANCELLED'],
  QUALITY_CHECK: ['COMPLETED', 'IN_PRODUCTION', 'CANCELLED'],
  COMPLETED: [],
  CANCELLED: [],
};

type PillTone = 'green' | 'amber' | 'blue' | 'muted';

const statusTone: Record<ManufacturingProjectStatus, PillTone> = {
  DRAFT: 'muted',
  SCOPING: 'blue',
  SAMPLING: 'amber',
  IN_PRODUCTION: 'blue',
  QUALITY_CHECK: 'amber',
  COMPLETED: 'green',
  CANCELLED: 'muted',
};

const inspectionTone: Record<QualityInspectionStatus, PillTone> = {
  REQUESTED: 'amber',
  ASSIGNED: 'blue',
  IN_PROGRESS: 'blue',
  PASSED: 'green',
  FAILED: 'amber',
  CONDITIONAL_PASS: 'green',
};

export default function PrivateLabelProjectScreen() {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { hasPermission, account, activeOrganization } = useAuth();
  const projectId = typeof id === 'string' ? id : Array.isArray(id) ? id[0] : undefined;
  const projectQuery = useApiQuery<ProjectPayload>(projectId ? `/api/manufacturing/projects/${projectId}` : null);
  const changeStatus = useApiMutation<ProjectPayload>();
  const requestInspection = useApiMutation<InspectionPayload>();
  const decideInspection = useApiMutation<InspectionPayload>();
  const [kind, setKind] = useState<QualityInspectionKind>('PRE_SHIPMENT');
  const [scheduled, setScheduled] = useState('');
  const [notes, setNotes] = useState('');
  const [score, setScore] = useState('');
  const [formError, setFormError] = useState('');
  const [notice, setNotice] = useState('');

  const project = projectQuery.data?.project ?? null;
  const canManage = hasPermission('manufacturing.manage');
  const canInspect = hasPermission('qualityInspection.manage');
  const nextStatuses = useMemo(() => (project ? NEXT_STATUSES[project.status] : []), [project]);
  const stepIndex = project ? MANUFACTURING_STEPS.indexOf(project.status) : -1;

  const moveTo = async (status: ManufacturingProjectStatus) => {
    if (!project) return;
    setFormError('');
    setNotice('');
    try {
      await changeStatus.mutateAsync({
        path: `/api/manufacturing/projects/${project.id}/status`,
        body: { status },
      });
      setNotice(`تم تحديث حالة المشروع إلى ${projectStatusLabels[status]}.`);
    } catch (cause) {
      setFormError(cause instanceof Error ? cause.message : 'تعذر تحديث حالة المشروع.');
    }
  };

  const submitInspection = async () => {
    if (!project) return;
    setFormError('');
    setNotice('');
    let scheduledAt: string | null = null;
    if (scheduled.trim()) {
      const date = new Date(scheduled.trim());
      if (Number.isNaN(date.getTime())) {
        setFormError('صيغة التاريخ غير صحيحة. استخدم YYYY-MM-DD.');
        return;
      }
      scheduledAt = date.toISOString();
    }
    try {
      await requestInspection.mutateAsync({
        path: `/api/manufacturing/projects/${project.id}/inspections`,
        body: { kind, scheduledAt, notes: notes.trim() || null },
      });
      setNotice('تم إرسال طلب الفحص.');
      setNotes('');
      setScheduled('');
      await projectQuery.refetch();
    } catch (cause) {
      setFormError(cause instanceof Error ? cause.message : 'تعذر طلب الفحص.');
    }
  };

  const decide = async (inspection: ApiQualityInspection, status: QualityInspectionStatus) => {
    setFormError('');
    setNotice('');
    const parsedScore = score.trim() ? Number(score) : null;
    if (parsedScore !== null && (!Number.isFinite(parsedScore) || parsedScore < 0 || parsedScore > 100)) {
      setFormError('النتيجة يجب أن تكون بين ٠ و١٠٠.');
      return;
    }
    try {
      await decideInspection.mutateAsync({
        path: `/api/quality-inspections/${inspection.id}`,
        method: 'PATCH',
        body: { status, ...(parsedScore === null ? {} : { score: Math.round(parsedScore) }) },
      });
      setNotice(`تم تسجيل نتيجة الفحص: ${inspectionStatusLabels[status]}.`);
      await projectQuery.refetch();
    } catch (cause) {
      setFormError(cause instanceof Error ? cause.message : 'تعذر تحديث الفحص.');
    }
  };

  const inspectorAccount = account?.id;
  const canDecide = Boolean(canInspect || hasPermission('platform.admin'));

  return (
    <SafeAreaView style={s.safeArea} edges={['top']}>
      <AppHeader active="privateLabel" />
      <ScrollView contentContainerStyle={s.page} showsVerticalScrollIndicator={false}>
        <ScreenEntrance style={s.content}>
          <View style={s.headingRow}>
            <View style={s.headingCopy}>
              <Text style={s.kicker}>Manufacturing workspace</Text>
              <Text style={s.pageTitle}>{project?.title ?? 'مشروع التصنيع'}</Text>
              <Text style={s.pageSubtitle}>
                {project ? `${projectTypeLabels[project.projectType]} · ${activeOrganization?.displayName ?? project.buyerOrg?.displayName ?? ''}` : 'جارٍ تحميل المشروع...'}
              </Text>
            </View>
            <MotionPressable accessibilityRole="button" onPress={() => router.navigate('/private-label' as any)} style={s.returnButton}>
              <Text style={s.returnButtonText}>العودة إلى الاستوديو</Text>
            </MotionPressable>
          </View>

          <ApiFeedback
            loading={projectQuery.isLoading}
            error={projectQuery.error}
            empty={!projectQuery.isLoading && !project}
            emptyTitle="المشروع غير موجود"
            emptyBody="تحقق من الرابط أو عد إلى قائمة المشاريع."
            onRetry={() => { void projectQuery.refetch(); }}
          />

          {project ? (
            <>
              {notice ? <FeedbackBanner text={notice} tone="success" /> : null}
              {formError ? <FeedbackBanner text={formError} tone="error" /> : null}

              <View style={s.card}>
                <View style={s.cardHeader}>
                  <View style={{ flex: 1, alignItems: 'flex-end' }}>
                    <Text style={s.cardTitle}>{project.title}</Text>
                    <Text style={s.meta}>
                      {formatNumber(project.targetQuantity)} {project.unit} · {project.currency}
                    </Text>
                  </View>
                  <StatusPill label={projectStatusLabels[project.status]} tone={statusTone[project.status]} small />
                </View>
                <View style={s.detailRow}><Text style={s.detailLabel}>الميزانية المستهدفة</Text><Text style={s.detailValue}>{project.targetBudgetCents ? formatMoney(project.targetBudgetCents, project.currency) : 'غير محددة'}</Text></View>
                <View style={s.detailRow}><Text style={s.detailLabel}>فئة المنتج</Text><Text style={s.detailValue}>{project.productCategory ?? '—'}</Text></View>
                <View style={s.detailRow}><Text style={s.detailLabel}>المصنع</Text><Text style={s.detailValue}>{project.factory?.name ?? 'غير معيّن'}</Text></View>
                <View style={s.detailRow}><Text style={s.detailLabel}>المورّد</Text><Text style={s.detailValue}>{project.supplierOrg?.displayName ?? 'غير معيّن'}</Text></View>
                <View style={s.detailRow}><Text style={s.detailLabel}>آخر تحديث</Text><Text style={s.detailValue}>{formatDate(project.updatedAt)}</Text></View>
                <Text style={s.body}>{project.description ?? 'لا يوجد وصف للمشروع.'}</Text>
                {project.brandingSpecs ? <Text style={s.meta}>متطلبات العلامة: {JSON.stringify(project.brandingSpecs)}</Text> : null}
                {project.packagingSpecs ? <Text style={s.meta}>متطلبات التغليف: {JSON.stringify(project.packagingSpecs)}</Text> : null}
              </View>

              <View style={s.card}>
                <Text style={s.panelTitle}>مسار المشروع</Text>
                <View style={styles.stepRow}>
                  {MANUFACTURING_STEPS.map((step, index) => {
                    const reached = stepIndex >= index;
                    return (
                      <View key={step} style={[styles.step, reached && styles.stepActive]}>
                        <Text style={[styles.stepText, reached && styles.stepTextActive]}>{projectStatusLabels[step]}</Text>
                      </View>
                    );
                  })}
                </View>
                {canManage && nextStatuses.length > 0 ? (
                  <View style={s.buttonRow}>
                    {nextStatuses.map((status) => (
                      <MotionPressable
                        key={status}
                        accessibilityRole="button"
                        disabled={changeStatus.isPending}
                        onPress={() => { void moveTo(status); }}
                        style={[s.button, status === 'CANCELLED' && { backgroundColor: '#FBECE2' }]}
                      >
                        <Text style={[s.buttonText, status === 'CANCELLED' && { color: '#8A4A29' }]}>
                          {status === 'CANCELLED' ? 'إلغاء المشروع' : `نقل إلى ${projectStatusLabels[status]}`}
                        </Text>
                      </MotionPressable>
                    ))}
                  </View>
                ) : null}
              </View>

              <View style={s.card}>
                <View style={s.cardHeader}>
                  <View style={{ flex: 1, alignItems: 'flex-end' }}>
                    <Text style={s.panelTitle}>فحوصات الجودة</Text>
                    <Text style={s.meta}>طلبات الفحص ونتائجها المرتبطة بالمشروع.</Text>
                  </View>
                  <StatusPill label={`${project.qualityInspections?.length ?? 0} فحص`} tone="blue" small />
                </View>

                <View style={s.list}>
                  {(project.qualityInspections ?? []).map((inspection) => (
                    <View key={inspection.id} style={styles.inspectionCard}>
                      <View style={s.cardHeader}>
                        <View style={{ flex: 1, alignItems: 'flex-end' }}>
                          <Text style={s.cardTitle}>{inspectionKindLabels[inspection.kind]}</Text>
                          <Text style={s.meta}>
                            {inspection.scheduledAt ? formatDate(inspection.scheduledAt) : 'بدون موعد'} · {inspection.inspector?.fullName ?? 'بدون مفتش'}
                          </Text>
                        </View>
                        <StatusPill label={inspectionStatusLabels[inspection.status]} tone={inspectionTone[inspection.status]} small />
                      </View>
                      {inspection.notes ? <Text style={s.body}>{inspection.notes}</Text> : null}
                      {inspection.score !== null ? <Text style={s.meta}>النتيجة: {inspection.score}/100</Text> : null}
                      {canDecide && inspection.status !== 'PASSED' && inspection.status !== 'FAILED' ? (
                        <View style={s.buttonRow}>
                          <MotionPressable accessibilityRole="button" style={s.button} onPress={() => { void decide(inspection, inspection.status === 'REQUESTED' ? 'ASSIGNED' : 'IN_PROGRESS'); }}>
                            <Text style={s.buttonText}>{inspection.status === 'REQUESTED' ? 'تعيين' : 'بدء الفحص'}</Text>
                          </MotionPressable>
                          <MotionPressable accessibilityRole="button" style={s.button} onPress={() => { void decide(inspection, 'PASSED'); }}>
                            <Text style={s.buttonText}>ناجح</Text>
                          </MotionPressable>
                          <MotionPressable accessibilityRole="button" style={[s.button, { backgroundColor: '#FBECE2' }]} onPress={() => { void decide(inspection, 'FAILED'); }}>
                            <Text style={[s.buttonText, { color: '#8A4A29' }]}>فاشل</Text>
                          </MotionPressable>
                          <MotionPressable accessibilityRole="button" style={s.button} onPress={() => { void decide(inspection, 'CONDITIONAL_PASS'); }}>
                            <Text style={s.buttonText}>نجاح مشروط</Text>
                          </MotionPressable>
                        </View>
                      ) : null}
                    </View>
                  ))}
                  {!project.qualityInspections?.length ? <Text style={s.empty}>لا توجد فحوصات مرتبطة بهذا المشروع.</Text> : null}
                </View>

                {canInspect ? (
                  <View style={styles.inspectionForm}>
                    <Text style={s.label}>طلب فحص جديد</Text>
                    <View style={styles.chipRow}>
                      {QUALITY_INSPECTION_KINDS.map((option) => (
                        <MotionPressable
                          key={option}
                          accessibilityRole="button"
                          accessibilityState={{ selected: kind === option }}
                          onPress={() => setKind(option)}
                          style={[styles.chip, kind === option && styles.chipActive]}
                        >
                          <Text style={[styles.chipText, kind === option && styles.chipTextActive]}>{inspectionKindLabels[option]}</Text>
                        </MotionPressable>
                      ))}
                    </View>
                    <Text style={s.label}>موعد الفحص (YYYY-MM-DD)</Text>
                    <TextInput
                      value={scheduled}
                      onChangeText={setScheduled}
                      placeholder="2026-03-10"
                      placeholderTextColor={colors.muted}
                      style={s.input}
                    />
                    <Text style={s.label}>ملاحظات</Text>
                    <TextInput
                      value={notes}
                      onChangeText={setNotes}
                      placeholder="تغطية الفحص ونقاط التركيز"
                      placeholderTextColor={colors.muted}
                      multiline
                      style={s.inputMultiline}
                    />
                    <Text style={s.label}>النتيجة (عند الإغلاق)</Text>
                    <TextInput
                      value={score}
                      onChangeText={setScore}
                      placeholder="94"
                      keyboardType="numeric"
                      placeholderTextColor={colors.muted}
                      style={s.input}
                    />
                    <MotionPressable accessibilityRole="button" style={s.button} onPress={() => { void submitInspection(); }}>
                      <Text style={s.buttonText}>إرسال طلب الفحص</Text>
                    </MotionPressable>
                  </View>
                ) : null}
              </View>

              <View style={s.card}>
                <Text style={s.panelTitle}>روابط مرتبطة</Text>
                {project.rfq ? (
                  <Link href={{ pathname: '/rfq/[id]' as any, params: { id: project.rfq.id } } as any} asChild>
                    <MotionPressable accessibilityRole="link" style={s.button}>
                      <Text style={s.buttonText}>طلب عرض السعر: {project.rfq.title}</Text>
                    </MotionPressable>
                  </Link>
                ) : null}
                {project.purchaseOrder ? (
                  <Link href={{ pathname: '/orders/[id]' as any, params: { id: project.purchaseOrder.id } } as any} asChild>
                    <MotionPressable accessibilityRole="link" style={s.button}>
                      <Text style={s.buttonText}>أمر الشراء المرتبط</Text>
                    </MotionPressable>
                  </Link>
                ) : null}
                {!project.rfq && !project.purchaseOrder ? <Text style={s.empty}>لا توجد مستندات مرتبطة بعد.</Text> : null}
                {inspectorAccount ? <Text style={s.meta}>الحساب الحالي: {inspectorAccount}</Text> : null}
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
  stepRow: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  step: { flexGrow: 1, minWidth: 90, borderRadius: 8, borderWidth: 1, borderColor: colors.line, paddingVertical: 8, paddingHorizontal: 10, alignItems: 'center', backgroundColor: colors.surfaceAlt },
  stepActive: { backgroundColor: colors.greenDark, borderColor: colors.greenDark },
  stepText: { color: colors.muted, fontSize: 10, fontWeight: '800', writingDirection: 'rtl' },
  stepTextActive: { color: colors.onDark },
  inspectionCard: { borderWidth: 1, borderColor: colors.line, borderRadius: 10, padding: 14, backgroundColor: colors.surfaceAlt, gap: 6 },
  inspectionForm: { marginTop: 16, gap: 8 },
  chipRow: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 8 },
  chip: { borderWidth: 1, borderColor: colors.line, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8 },
  chipActive: { backgroundColor: colors.greenDark, borderColor: colors.greenDark },
  chipText: { color: colors.inkSoft, fontSize: 10, fontWeight: '800', writingDirection: 'rtl' },
  chipTextActive: { color: colors.onDark },
});
}
