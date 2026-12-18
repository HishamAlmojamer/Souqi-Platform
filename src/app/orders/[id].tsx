import { Link, useLocalSearchParams } from 'expo-router';
import { useState, type ReactNode, useMemo } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from '@/components/b2b/rn';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ApiFeedback } from '@/components/b2b/ApiFeedback';
import { AppHeader } from '@/components/b2b/AppHeader';
import { FeedbackBanner, MotionPressable, ScreenEntrance } from '@/components/b2b/motion';
import { StatusPill } from '@/components/b2b/StatusPill';
import { containerStyle, useResponsive } from '@/components/b2b/responsive';
import {
  errorMessage,
  formatDate,
  formatNumber,
  MILESTONE_STATUS,
  PO_STATUS,
  SAMPLE_STATUS,
  statusInfo,
  useApiMutation,
  useApiQuery,
  type ApiEvidence,
  type ApiPurchaseOrder,
} from '@/data/api';
import { pickEvidenceFile, type EvidenceUploadCandidate } from '@/data/uploads';
import { useAuth } from '@/state/AuthContext';

import { useTheme } from '@/state/ThemeContext';

type OrderPayload = { purchaseOrder: ApiPurchaseOrder };

type PresignResponse = {
  upload: {
    objectKey: string;
    uploadUrl: string;
    method: string;
    headers: Record<string, string>;
    expiresAt: string;
  };
  storage: string;
};

export default function PurchaseOrderDetailScreen() {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const { id } = useLocalSearchParams<{ id: string }>();
  const { gutter } = useResponsive();
  const { activeOrganization, apiFetch, hasPermission } = useAuth();
  const orderQuery = useApiQuery<OrderPayload>(id ? `/api/purchase-orders/${id}` : null);
  const order = orderQuery.data?.purchaseOrder;
  const registerEvidence = useApiMutation<{ evidence: ApiEvidence }>();

  const [file, setFile] = useState<EvidenceUploadCandidate | null>(null);
  const [classification, setClassification] = useState('أدلة الجودة');
  const [milestoneId, setMilestoneId] = useState('');
  const [isPicking, setIsPicking] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [formError, setFormError] = useState('');
  const [formSuccess, setFormSuccess] = useState('');

  const milestones = order?.milestones ?? [];
  const samples = order?.samples ?? [];
  const evidenceFiles = order?.evidenceFiles ?? [];
  const status = statusInfo(PO_STATUS, order?.status ?? 'ACTIVE');

  const handlePickFile = async () => {
    setFormError('');
    setFormSuccess('');
    setIsPicking(true);
    try {
      const candidate = await pickEvidenceFile();
      if (candidate) {
        setFile(candidate);
        setFormSuccess(`تم اختيار ${candidate.name}.`);
      }
    } catch (cause) {
      setFormError(errorMessage(cause));
    } finally {
      setIsPicking(false);
    }
  };

  const handleEvidence = async () => {
    setFormError('');
    setFormSuccess('');
    if (!activeOrganization) {
      setFormError('لم يتم تحميل المؤسسة الحالية بعد.');
      return;
    }
    if (!file) {
      setFormError('يرجى اختيار ملف الدليل أولاً.');
      return;
    }
    if (!classification.trim()) {
      setFormError('يرجى إدخال تصنيف الدليل.');
      return;
    }
    setIsUploading(true);
    try {
      const presign = await apiFetch<PresignResponse>('/api/uploads/presign', {
        method: 'POST',
        body: JSON.stringify({
          organizationId: activeOrganization.id,
          purpose: 'evidence',
          fileName: file.name,
          mimeType: file.mimeType,
          sizeBytes: file.sizeBytes,
        }),
      });
      if (presign.upload.uploadUrl) {
        await file.upload(presign.upload.uploadUrl, presign.upload.method, presign.upload.headers);
      }
      const result = await registerEvidence.mutateAsync({
        path: '/api/evidence',
        method: 'POST',
        body: {
          organizationId: activeOrganization.id,
          purchaseOrderId: id,
          milestoneId: milestoneId || null,
          objectKey: presign.upload.objectKey,
          checksum: file.checksum,
          mimeType: file.mimeType,
          sizeBytes: file.sizeBytes,
          classification: classification.trim(),
        },
      });
      setFormSuccess(`تم رفع وتسجيل الدليل ${result.evidence?.id ?? ''}.`);
      setFile(null);
    } catch (cause) {
      setFormError(errorMessage(cause));
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <AppHeader active="orders" />
      <ScrollView contentContainerStyle={[styles.page, { paddingHorizontal: gutter }]} showsVerticalScrollIndicator={false}>
        <ScreenEntrance style={styles.content}>
          <View style={styles.topRow}>
            <View style={{ flexDirection: 'row-reverse', gap: 8 }}>
              <Link href={{ pathname: '/orders/[id]/escrow' as any, params: { id } } as any} asChild>
                <MotionPressable accessibilityRole="link" style={styles.backButton}>
                  <Text style={styles.backButtonText}>الضمان والشحن ←</Text>
                </MotionPressable>
              </Link>
              <Link href={'/production' as any} asChild>
                <MotionPressable accessibilityRole="button" style={styles.backButton}>
                  <Text style={styles.backButtonText}>← عودة للتنفيذ</Text>
                </MotionPressable>
              </Link>
            </View>
            <View style={styles.headerMeta}>
              <Text style={styles.kicker}>تفاصيل أمر التوريد</Text>
              <Text style={styles.requestId}>{order?.id ?? id}</Text>
            </View>
          </View>

          <ApiFeedback
            loading={orderQuery.isLoading}
            error={orderQuery.error}
            empty={!orderQuery.isLoading && !order}
            emptyTitle="أمر الشراء غير متاح"
            emptyBody="تأكد من أن لديك صلاحية الاطلاع على هذا الأمر."
            onRetry={() => { void orderQuery.refetch(); }}
          />

          {order ? (
            <>
              <View style={styles.summaryCard}>
                <View style={styles.summaryHeader}>
                  <View style={styles.summaryCopy}>
                    <Text style={styles.title}>{order.rfq?.title ?? 'أمر توريد'}</Text>
                    <Text style={styles.subtitle}>{order.supplierOrg?.displayName ?? '—'}</Text>
                  </View>
                  <StatusPill label={status.label} tone={status.tone} />
                </View>
                <View style={styles.facts}>
                  <Fact label="الكمية" value={order.rfq ? `${formatNumber(order.rfq.quantity)} ${order.rfq.unit}` : '—'} />
                  <Fact label="مراجعة العرض" value={formatNumber(order.quote?.revision ?? 0)} />
                  <Fact label="تاريخ الإنشاء" value={formatDate(order.createdAt)} />
                  <Fact label="آخر تحديث" value={formatDate(order.updatedAt)} />
                </View>
                <View style={styles.partyRow}>
                  <Text style={styles.partyText}>المشتري: {order.buyerOrganization?.displayName ?? '—'}</Text>
                  <Text style={styles.partyText}>المورد: {order.supplierOrg?.displayName ?? '—'}</Text>
                </View>
              </View>

              <View style={styles.grid}>
                <View style={styles.card}>
                  <Text style={styles.sectionTitle}>مراحل الإنتاج</Text>
                  {milestones.length > 0 ? milestones.map((milestone) => {
                    const milestoneStatus = statusInfo(MILESTONE_STATUS, milestone.status);
                    return (
                      <View key={milestone.id} style={styles.row}>
                        <View style={styles.rowCopy}>
                          <Text style={styles.rowTitle}>{milestone.code}</Text>
                          <Text style={styles.rowMeta}>
                            {milestone.plannedAt ? formatDate(milestone.plannedAt) : 'بدون موعد مخطط'}
                            {milestone.completedAt ? ` · اكتمل ${formatDate(milestone.completedAt)}` : ''}
                          </Text>
                        </View>
                        <StatusPill label={milestoneStatus.label} tone={milestoneStatus.tone} small />
                      </View>
                    );
                  }) : <Text style={styles.emptyDetail}>لا توجد مراحل مسجلة على هذا الأمر.</Text>}
                </View>

                <View style={styles.card}>
                  <Text style={styles.sectionTitle}>العينات</Text>
                  {samples.length > 0 ? samples.map((sample) => {
                    const sampleStatus = statusInfo(SAMPLE_STATUS, sample.status);
                    return (
                      <View key={sample.id} style={styles.row}>
                        <View style={styles.rowCopy}>
                          <Text style={styles.rowTitle}>العينة {formatNumber(sample.version)}</Text>
                          <Text style={styles.rowMeta}>
                            {formatDate(sample.receivedAt ?? sample.shippedAt ?? sample.createdAt)}
                            {sample.notes ? ` · ${sample.notes}` : ''}
                          </Text>
                        </View>
                        <StatusPill label={sampleStatus.label} tone={sampleStatus.tone} small />
                      </View>
                    );
                  }) : <Text style={styles.emptyDetail}>لا توجد عينات مسجلة على هذا الأمر.</Text>}
                </View>
              </View>

              <View style={styles.card}>
                <Text style={styles.sectionTitle}>ملفات الأدلة</Text>
                {evidenceFiles.length > 0 ? evidenceFiles.map((evidence) => (
                  <View key={evidence.id} style={styles.evidenceRow}>
                    <View style={styles.rowCopy}>
                      <Text style={styles.rowTitle}>{evidence.classification}</Text>
                      <Text style={styles.rowMeta} numberOfLines={1}>{evidence.objectKey}</Text>
                      <Text style={styles.rowMeta}>
                        {evidence.mimeType ?? '—'} · {evidence.sizeBytes ? `${formatNumber(evidence.sizeBytes)} بايت` : '—'} · {formatDate(evidence.createdAt)}
                      </Text>
                    </View>
                    <View style={styles.evidenceBadge}>
                      <Text style={styles.evidenceBadgeText}>{evidence.scanStatus}</Text>
                    </View>
                  </View>
                )) : <Text style={styles.emptyDetail}>لم تُسجّل أدلة على هذا الأمر بعد.</Text>}

                {hasPermission('evidence.upload') ? (
                  <View style={styles.evidenceForm}>
                    <Text style={styles.formTitle}>رفع دليل جديد</Text>
                    <View style={styles.formGrid}>
                      <Field label="الملف">
                        <MotionPressable
                          accessibilityRole="button"
                          disabled={isPicking || isUploading}
                          onPress={() => { void handlePickFile(); }}
                          style={[styles.filePicker, (isPicking || isUploading) && styles.submitDisabled]}
                        >
                          <Text style={styles.filePickerText}>
                            {isPicking ? 'جارٍ تحديد الملف…' : file ? 'تغيير الملف' : 'اختيار ملف'}
                          </Text>
                        </MotionPressable>
                        {file ? (
                          <View style={styles.fileMeta}>
                            <Text style={styles.fileMetaName} numberOfLines={1}>{file.name}</Text>
                            <Text style={styles.fileMetaDetail}>
                              {file.mimeType} · {formatNumber(file.sizeBytes)} بايت
                            </Text>
                            <Text style={styles.fileMetaDetail} numberOfLines={1}>{file.checksum}</Text>
                          </View>
                        ) : (
                          <Text style={styles.fileHint}>PDF أو صورة أو فيديو MP4 · بحد أقصى ٢٥ ميغابايت</Text>
                        )}
                      </Field>
                      <Field label="التصنيف">
                        <TextInput accessibilityLabel="التصنيف" value={classification} onChangeText={setClassification} style={styles.input} textAlign="right" />
                      </Field>
                    </View>
                    <Field label="المرحلة (اختياري)">
                      <View style={styles.chips}>
                        <MotionPressable
                          accessibilityRole="button"
                          onPress={() => setMilestoneId('')}
                          style={[styles.chip, !milestoneId && styles.chipActive]}
                        >
                          <Text style={[styles.chipText, !milestoneId && styles.chipTextActive]}>بدون</Text>
                        </MotionPressable>
                        {milestones.map((milestone) => (
                          <MotionPressable
                            key={milestone.id}
                            accessibilityRole="button"
                            onPress={() => setMilestoneId(milestone.id)}
                            style={[styles.chip, milestoneId === milestone.id && styles.chipActive]}
                          >
                            <Text style={[styles.chipText, milestoneId === milestone.id && styles.chipTextActive]}>{milestone.code}</Text>
                          </MotionPressable>
                        ))}
                      </View>
                    </Field>
                    {formError ? <FeedbackBanner text={formError} tone="error" /> : null}
                    {formSuccess ? <FeedbackBanner text={formSuccess} tone="success" /> : null}
                    <MotionPressable
                      accessibilityRole="button"
                      disabled={isUploading || isPicking || registerEvidence.isPending || !file}
                      onPress={() => { void handleEvidence(); }}
                      style={[styles.submit, (isUploading || isPicking || registerEvidence.isPending || !file) && styles.submitDisabled]}
                    >
                      <Text style={styles.submitText}>
                        {isUploading ? 'جارٍ رفع الملف…' : registerEvidence.isPending ? 'جارٍ التسجيل…' : 'رفع وتسجيل الدليل'}
                      </Text>
                    </MotionPressable>
                  </View>
                ) : null}
              </View>
            </>
          ) : null}
        </ScreenEntrance>
      </ScrollView>
    </SafeAreaView>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  return (
    <View style={styles.fact}>
      <Text style={styles.factLabel}>{label}</Text>
      <Text style={styles.factValue}>{value}</Text>
  
  </View>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      {children}
    </View>
  );
}

function makeStyles(colors: any) {
  return StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.cream },
  page: { paddingBottom: 32 },
  content: { ...containerStyle, paddingTop: 28 },
  topRow: { flexDirection: 'row-reverse', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  backButton: { minHeight: 42, paddingHorizontal: 14, borderRadius: 8, backgroundColor: colors.greenLight, alignItems: 'center', justifyContent: 'center' },
  backButtonText: { color: colors.greenDark, fontSize: 11, fontWeight: '800', writingDirection: 'rtl' },
  headerMeta: { alignItems: 'flex-end' },
  kicker: { color: colors.green, fontSize: 11, fontWeight: '800', writingDirection: 'rtl' },
  requestId: { color: colors.ink, fontSize: 13, fontWeight: '800', writingDirection: 'rtl', marginTop: 5 },
  summaryCard: { marginTop: 18, backgroundColor: colors.paper, borderWidth: 1, borderColor: colors.line, borderRadius: 12, padding: 16 },
  summaryHeader: { flexDirection: 'row-reverse', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  summaryCopy: { flex: 1, minWidth: 180, alignItems: 'flex-end' },
  title: { color: colors.ink, fontSize: 21, fontWeight: '900', textAlign: 'right', writingDirection: 'rtl' },
  subtitle: { color: colors.muted, fontSize: 11, textAlign: 'right', writingDirection: 'rtl', marginTop: 7 },
  facts: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 10, marginTop: 16 },
  fact: { flex: 1, minWidth: 120, backgroundColor: colors.surfaceAlt, borderRadius: 8, padding: 10 },
  factLabel: { color: colors.muted, fontSize: 8, textAlign: 'right', writingDirection: 'rtl' },
  factValue: { color: colors.ink, fontSize: 11, fontWeight: '800', textAlign: 'right', writingDirection: 'rtl', marginTop: 5 },
  partyRow: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 12, marginTop: 14 },
  partyText: { color: colors.inkSoft, fontSize: 10, fontWeight: '700', writingDirection: 'rtl' },
  grid: { marginTop: 18, gap: 18 },
  card: { marginTop: 18, backgroundColor: colors.paper, borderWidth: 1, borderColor: colors.line, borderRadius: 12, padding: 16 },
  sectionTitle: { color: colors.ink, fontSize: 15, fontWeight: '900', textAlign: 'right', writingDirection: 'rtl', marginBottom: 12 },
  row: { flexDirection: 'row-reverse', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.surfaceAlt },
  rowCopy: { flex: 1, minWidth: 140, alignItems: 'flex-end' },
  rowTitle: { color: colors.ink, fontSize: 11, fontWeight: '800', textAlign: 'right', writingDirection: 'rtl' },
  rowMeta: { color: colors.muted, fontSize: 9, textAlign: 'right', writingDirection: 'rtl', marginTop: 5 },
  emptyDetail: { color: colors.muted, fontSize: 10, textAlign: 'right', writingDirection: 'rtl', marginTop: 8 },
  evidenceRow: { flexDirection: 'row-reverse', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8, paddingVertical: 11, borderBottomWidth: 1, borderBottomColor: colors.surfaceAlt },
  evidenceBadge: { backgroundColor: colors.greenLight, borderRadius: 6, paddingHorizontal: 8, paddingVertical: 5 },
  evidenceBadgeText: { color: colors.greenDark, fontSize: 8, fontWeight: '800', writingDirection: 'rtl' },
  evidenceForm: { marginTop: 20, borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 16 },
  formTitle: { color: colors.ink, fontSize: 13, fontWeight: '900', textAlign: 'right', writingDirection: 'rtl', marginBottom: 12 },
  formGrid: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 12 },
  field: { flex: 1, minWidth: 140, marginBottom: 12 },
  fieldLabel: { color: colors.inkSoft, fontSize: 10, fontWeight: '800', textAlign: 'right', writingDirection: 'rtl', marginBottom: 6 },
  input: { minHeight: 44, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surfaceAlt, borderRadius: 8, paddingHorizontal: 11, paddingVertical: 9, color: colors.ink, fontSize: 11, textAlign: 'right', writingDirection: 'rtl' },
  filePicker: { minHeight: 44, borderRadius: 8, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.greenDark, backgroundColor: colors.surfaceAlt, alignItems: 'center', justifyContent: 'center' },
  filePickerText: { color: colors.greenDark, fontSize: 11, fontWeight: '900', writingDirection: 'rtl' },
  fileHint: { color: colors.muted, fontSize: 9, textAlign: 'right', writingDirection: 'rtl', marginTop: 6 },
  fileMeta: { marginTop: 8, backgroundColor: colors.surfaceAlt, borderRadius: 8, padding: 10, alignItems: 'flex-end' },
  fileMetaName: { color: colors.ink, fontSize: 10, fontWeight: '800', textAlign: 'right', writingDirection: 'rtl' },
  fileMetaDetail: { color: colors.muted, fontSize: 9, textAlign: 'right', writingDirection: 'rtl', marginTop: 4 },
  chips: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 8 },
  chip: { minHeight: 34, paddingHorizontal: 12, borderRadius: 17, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surfaceAlt, alignItems: 'center', justifyContent: 'center' },
  chipActive: { backgroundColor: colors.greenLight, borderColor: colors.greenDark },
  chipText: { color: colors.inkSoft, fontSize: 10, fontWeight: '800', writingDirection: 'rtl' },
  chipTextActive: { color: colors.greenDark },
  error: { color: colors.red, fontSize: 10, textAlign: 'right', writingDirection: 'rtl', marginTop: 10 },
  success: { color: colors.greenDark, fontSize: 10, textAlign: 'right', writingDirection: 'rtl', marginTop: 10, fontWeight: '800' },
  submit: { minHeight: 44, borderRadius: 8, backgroundColor: colors.greenDark, alignItems: 'center', justifyContent: 'center', marginTop: 12 },
  submitDisabled: { opacity: 0.55 },
  submitText: { color: colors.onDark, fontSize: 11, fontWeight: '900', writingDirection: 'rtl' },
});
}
