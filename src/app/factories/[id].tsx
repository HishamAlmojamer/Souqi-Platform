import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState, useMemo } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from '@/components/b2b/rn';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ApiFeedback } from '@/components/b2b/ApiFeedback';
import { AppHeader } from '@/components/b2b/AppHeader';
import { MotionPressable, ScreenEntrance } from '@/components/b2b/motion';
import { ReviewsPanel } from '@/components/b2b/ReviewsPanel';
import { containerStyle, useResponsive } from '@/components/b2b/responsive';
import { errorMessage, formatDate, formatNumber, statusInfo, useApiQuery, VERIFICATION_STATUS } from '@/data/api';
import {
  CERTIFICATE_STATUS,
  FACTORY_DOCUMENT_KINDS,
  factoryCountryLabel,
  factoryDocumentKindLabel,
  factoryHeadcount,
  factoryRating,
  type ApiCertificate,
  type ApiFactory,
} from '@/data/factories';
import { pickEvidenceFile } from '@/data/uploads';
import { useAuth } from '@/state/AuthContext';

import { useTheme } from '@/state/ThemeContext';

type FactoryPayload = { factory: ApiFactory; canManage: boolean };

export default function FactoryDetailScreen() {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const params = useLocalSearchParams<{ id: string }>();
  const id = typeof params.id === 'string' ? params.id : '';
  const router = useRouter();
  const { gutter } = useResponsive();
  const factoryQuery = useApiQuery<FactoryPayload>(id ? `/api/factories/${id}` : null);
  const factory = factoryQuery.data?.factory ?? null;
  const canManage = factoryQuery.data?.canManage === true;
  const certificates = factory?.certificates ?? [];
  const status = statusInfo(VERIFICATION_STATUS, factory?.verificationStatus ?? 'UNVERIFIED');
  const verified = factory ? ['APPROVED', 'AUDITED_SUPPLIER'].includes(factory.verificationStatus) : false;

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <AppHeader active="factories" />
      <ScrollView contentContainerStyle={[styles.page, { paddingHorizontal: gutter }]} showsVerticalScrollIndicator={false}>
        <ScreenEntrance style={styles.content}>
          <View style={styles.headingRow}>
            <View style={styles.headingCopy}>
              <Text style={styles.kicker}>ملف المصنع</Text>
              <Text style={styles.pageTitle}>{factory?.name ?? 'جارٍ التحميل...'}</Text>
              {factory ? (
                <Text style={styles.pageSubtitle}>
                  {factory.organization?.displayName ?? 'مورد'} · {factoryCountryLabel(factory.countryCode)}
                  {factory.city ? ` · ${factory.city}` : ''}
                </Text>
              ) : null}
            </View>
            <View style={styles.headingActions}>
              <MotionPressable accessibilityRole="button" onPress={() => router.navigate('/factories' as any)} style={styles.secondaryButton}>
                <Text style={styles.secondaryButtonText}>← الدليل</Text>
              </MotionPressable>
              {factory ? (
                <View style={[styles.badge, verified ? styles.badgeVerified : styles.badgeDraft]}>
                  <Text style={[styles.badgeText, verified && styles.badgeTextVerified]}>{status.label}</Text>
                </View>
              ) : null}
            </View>
          </View>

          <ApiFeedback
            loading={factoryQuery.isLoading}
            error={factoryQuery.error}
            empty={!factoryQuery.isLoading && !factory}
            emptyTitle="المصنع غير موجود"
            emptyBody="قد يكون الرابط غير صحيح أو تم نقل المصنع."
            onRetry={() => { void factoryQuery.refetch(); }}
          />

          {factory ? (
            <>
              <View style={styles.statsRow}>
                <Stat label="التقييم" value={factoryRating(factory.ratingAvg)} detail={`${formatNumber(factory.reviewCount)} مراجعة`} />
                <Stat label="المهلة" value={factory.leadTimeDays ? `${formatNumber(factory.leadTimeDays)} يوم` : '—'} detail="من الطلب للتسليم" />
                <Stat label="الحد الأدنى" value={factory.minOrderQuantity ? formatNumber(factory.minOrderQuantity) : '—'} detail="وحدة للطلب" />
                <Stat label="القوة العاملة" value={factoryHeadcount(factory.workerCount)} detail={factory.productionLines ? `${formatNumber(factory.productionLines)} خط إنتاج` : 'خطوط غير محددة'} />
              </View>

              <View style={[styles.grid, canManage && styles.gridWide]}>
                <View style={styles.mainColumn}>
                  <View style={styles.panel}>
                    <Text style={styles.sectionTitle}>نبذة</Text>
                    <Text style={styles.bodyText}>{factory.description ?? 'لم يضف المصنع وصفاً بعد.'}</Text>
                    {factory.industries.length > 0 ? (
                      <View style={styles.chips}>
                        {factory.industries.map((industry) => (
                          <View key={industry} style={styles.chip}>
                            <Text style={styles.chipText}>{industry}</Text>
                          </View>
                        ))}
                      </View>
                    ) : null}
                    <View style={styles.capabilityRow}>
                      <Capability active={factory.oemAvailable} label="OEM" />
                      <Capability active={factory.odmAvailable} label="ODM" />
                      <Capability active={factory.privateLabelSupported} label="علامة خاصة" />
                    </View>
                    <View style={styles.detailRows}>
                      <DetailRow label="الطاقة السنوية" value={factory.annualCapacity ?? '—'} />
                      <DetailRow label="رقم الرخصة" value={factory.licenseNumber ?? '—'} />
                      <DetailRow label="المساحة" value={factory.floorAreaSqm ? `${formatNumber(factory.floorAreaSqm)} م²` : '—'} />
                      <DetailRow label="العنوان" value={factory.address ?? '—'} />
                    </View>
                  </View>

                  <View style={styles.panel}>
                    <Text style={styles.sectionTitle}>الشهادات</Text>
                    {certificates.length === 0 ? (
                      <Text style={styles.emptyText}>لا توجد شهادات مسجلة لهذا المصنع.</Text>
                    ) : (
                      <View style={styles.list}>
                        {certificates.map((certificate) => (
                          <CertificateRow key={certificate.id} certificate={certificate} />
                        ))}
                      </View>
                    )}
                  </View>

                  {factory.products && factory.products.length > 0 ? (
                    <View style={styles.panel}>
                      <Text style={styles.sectionTitle}>منتجات نشطة</Text>
                      <View style={styles.list}>
                        {factory.products.map((product) => (
                          <View key={product.id} style={styles.productRow}>
                            <View style={styles.productCopy}>
                              <Text style={styles.productTitle}>{product.title}</Text>
                              <Text style={styles.meta}>{product.category} · {product.unit}</Text>
                            </View>
                            <Text style={styles.productLead}>{product.leadTimeDays ? `${formatNumber(product.leadTimeDays)} يوم` : '—'}</Text>
                          </View>
                        ))}
                      </View>
                    </View>
                  ) : null}
                </View>

                {canManage ? (
                  <ManagePanel factory={factory} onChanged={() => { void factoryQuery.refetch(); }} />
                ) : null}
              </View>

              <ReviewsPanel targetType="FACTORY" targetId={factory.id} />
            </>
          ) : null}
        </ScreenEntrance>
      </ScrollView>
    </SafeAreaView>
  );
}

function ManagePanel({ factory, onChanged }: { factory: ApiFactory; onChanged: () => void }) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const { apiFetch } = useAuth();
  const [busy, setBusy] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionNote, setActionNote] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [documentKind, setDocumentKind] = useState(FACTORY_DOCUMENT_KINDS[0].value);
  const [city, setCity] = useState(factory.city ?? '');
  const [description, setDescription] = useState(factory.description ?? '');
  const [leadTimeDays, setLeadTimeDays] = useState(factory.leadTimeDays == null ? '' : String(factory.leadTimeDays));
  const [minOrderQuantity, setMinOrderQuantity] = useState(factory.minOrderQuantity == null ? '' : String(factory.minOrderQuantity));
  const [oemAvailable, setOemAvailable] = useState(factory.oemAvailable);
  const [odmAvailable, setOdmAvailable] = useState(factory.odmAvailable);
  const [privateLabelSupported, setPrivateLabelSupported] = useState(factory.privateLabelSupported);
  const [certName, setCertName] = useState('');
  const [certStandard, setCertStandard] = useState('');
  const [certIssuer, setCertIssuer] = useState('');
  const documents = factory.documents ?? [];
  const verifications = factory.verifications ?? [];

  const runAction = async (label: string, action: () => Promise<void>) => {
    setBusy(label);
    setActionError(null);
    setActionNote(null);
    try {
      await action();
      onChanged();
    } catch (error) {
      setActionError(errorMessage(error));
    } finally {
      setBusy(null);
    }
  };

  const saveDetails = async () => {
    await runAction('save', async () => {
      await apiFetch(`/api/factories/${factory.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          city: city.trim() || null,
          description: description.trim() || null,
          leadTimeDays: numberOrNull(leadTimeDays),
          minOrderQuantity: numberOrNull(minOrderQuantity),
          oemAvailable,
          odmAvailable,
          privateLabelSupported,
        }),
      });
      setEditing(false);
      setActionNote('تم تحديث بيانات المصنع.');
    });
  };

  const uploadDocument = async () => {
    await runAction('document', async () => {
      const candidate = await pickEvidenceFile();
      if (!candidate) return;
      if (candidate.mimeType === 'video/mp4') {
        throw new Error('وثائق المصنع تقبل ملفات PDF أو الصور فقط.');
      }
      const presign = await apiFetch<{
        upload: { objectKey: string; uploadUrl: string; method: string; headers: Record<string, string> };
        storage: string;
      }>('/api/uploads/presign', {
        method: 'POST',
        body: JSON.stringify({
          organizationId: factory.organizationId,
          purpose: 'factory-documents',
          fileName: candidate.name,
          mimeType: candidate.mimeType,
          sizeBytes: candidate.sizeBytes,
        }),
      });
      if (presign.storage !== 'local' && presign.upload.uploadUrl) {
        await candidate.upload(presign.upload.uploadUrl, presign.upload.method, presign.upload.headers);
      }
      await apiFetch(`/api/factories/${factory.id}/documents`, {
        method: 'POST',
        body: JSON.stringify({
          kind: documentKind,
          title: candidate.name,
          objectKey: presign.upload.objectKey,
          checksum: candidate.checksum,
          mimeType: candidate.mimeType,
          sizeBytes: candidate.sizeBytes,
        }),
      });
      setActionNote('تم رفع الوثيقة.');
    });
  };

  const submitVerification = async () => {
    await runAction('verification', async () => {
      await apiFetch(`/api/factories/${factory.id}/verification`, {
        method: 'POST',
        body: JSON.stringify({ checklist: { documents: documents.length } }),
      });
      setActionNote('تم إرسال طلب التوثيق للمراجعة.');
    });
  };

  const createCertificate = async () => {
    if (!certName.trim() || !certStandard.trim() || !certIssuer.trim()) {
      setActionError('أكمل اسم الشهادة والرمز والجهة المصدرة.');
      return;
    }
    await runAction('certificate', async () => {
      await apiFetch('/api/certificates', {
        method: 'POST',
        body: JSON.stringify({
          organizationId: factory.organizationId,
          factoryId: factory.id,
          name: certName.trim(),
          standardCode: certStandard.trim(),
          issuer: certIssuer.trim(),
        }),
      });
      setCertName('');
      setCertStandard('');
      setCertIssuer('');
      setActionNote('تم حفظ الشهادة بانتظار التوثيق.');
    });
  };

  return (
    <View style={styles.sideColumn}>
      <View style={styles.panel}>
        <View style={styles.panelHeader}>
          <Text style={styles.sectionTitle}>إدارة المصنع</Text>
          <MotionPressable accessibilityRole="button" onPress={() => setEditing((value) => !value)} style={styles.smallButton}>
            <Text style={styles.smallButtonText}>{editing ? 'إغلاق' : 'تعديل'}</Text>
          </MotionPressable>
        </View>

        {editing ? (
          <View style={styles.form}>
            <Field label="المدينة" value={city} onChangeText={setCity} placeholder="الرياض" />
            <Field label="الوصف" value={description} onChangeText={setDescription} placeholder="وصف المصنع" multiline />
            <View style={styles.formRow}>
              <View style={styles.formItem}>
                <Field label="المهلة (أيام)" value={leadTimeDays} onChangeText={setLeadTimeDays} keyboardType="number-pad" />
              </View>
              <View style={styles.formItem}>
                <Field label="الحد الأدنى" value={minOrderQuantity} onChangeText={setMinOrderQuantity} keyboardType="number-pad" />
              </View>
            </View>
            <View style={styles.toggleRow}>
              <Toggle active={oemAvailable} onPress={() => setOemAvailable((value) => !value)} label="OEM" />
              <Toggle active={odmAvailable} onPress={() => setOdmAvailable((value) => !value)} label="ODM" />
              <Toggle active={privateLabelSupported} onPress={() => setPrivateLabelSupported((value) => !value)} label="علامة خاصة" />
            </View>
            <MotionPressable
              accessibilityRole="button"
              disabled={busy === 'save'}
              onPress={() => void saveDetails()}
              style={[styles.primaryButton, busy === 'save' && styles.buttonDisabled]}
            >
              <Text style={styles.primaryButtonText}>{busy === 'save' ? 'جارٍ الحفظ...' : 'حفظ التعديلات'}</Text>
            </MotionPressable>
          </View>
        ) : null}

        <View style={styles.divider} />
        <Text style={styles.subTitle}>الوثائق ({formatNumber(documents.length)})</Text>
        {documents.length === 0 ? (
          <Text style={styles.emptyText}>لم ترفع وثائق بعد. أضف السجل التجاري والرخصة الصناعية.</Text>
        ) : (
          <View style={styles.list}>
            {documents.map((document) => (
              <View key={document.id} style={styles.documentRow}>
                <View style={styles.productCopy}>
                  <Text style={styles.productTitle}>{document.title}</Text>
                  <Text style={styles.meta}>{factoryDocumentKindLabel(document.kind)} · {statusInfo(CERTIFICATE_STATUS, document.status).label}</Text>
                </View>
                <Text style={styles.documentDate}>{formatDate(document.createdAt)}</Text>
              </View>
            ))}
          </View>
        )}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.kindRow}>
          {FACTORY_DOCUMENT_KINDS.map((kind) => (
            <MotionPressable
              key={kind.value}
              accessibilityRole="button"
              accessibilityState={{ selected: documentKind === kind.value }}
              onPress={() => setDocumentKind(kind.value)}
              style={[styles.kindChip, documentKind === kind.value && styles.kindChipActive]}
            >
              <Text style={[styles.kindChipText, documentKind === kind.value && styles.kindChipTextActive]}>{kind.label}</Text>
            </MotionPressable>
          ))}
        </ScrollView>
        <MotionPressable
          accessibilityRole="button"
          disabled={busy === 'document'}
          onPress={() => void uploadDocument()}
          style={[styles.secondaryButton, busy === 'document' && styles.buttonDisabled]}
        >
          <Text style={styles.secondaryButtonText}>{busy === 'document' ? 'جارٍ الرفع...' : '+ رفع وثيقة'}</Text>
        </MotionPressable>

        <View style={styles.divider} />
        <Text style={styles.subTitle}>التوثيق</Text>
        {verifications.length > 0 ? (
          <View style={styles.list}>
            {verifications.slice(0, 3).map((verification) => (
              <View key={verification.id} style={styles.verificationRow}>
                <Text style={styles.verificationStatus}>{statusInfo(VERIFICATION_STATUS, verification.status).label}</Text>
                <Text style={styles.meta}>{formatDate(verification.submittedAt)}</Text>
              </View>
            ))}
          </View>
        ) : (
          <Text style={styles.emptyText}>لا يوجد طلب توثيق سابق.</Text>
        )}
        <MotionPressable
          accessibilityRole="button"
          disabled={busy === 'verification' || documents.length === 0}
          onPress={() => void submitVerification()}
          style={[styles.primaryButton, (busy === 'verification' || documents.length === 0) && styles.buttonDisabled]}
        >
          <Text style={styles.primaryButtonText}>
            {busy === 'verification' ? 'جارٍ الإرسال...' : 'إرسال طلب التوثيق'}
          </Text>
        </MotionPressable>
        {documents.length === 0 ? <Text style={styles.hint}>أضف وثيقة واحدة على الأقل قبل طلب التوثيق.</Text> : null}

        <View style={styles.divider} />
        <Text style={styles.subTitle}>إضافة شهادة</Text>
        <View style={styles.form}>
          <Field label="اسم الشهادة" value={certName} onChangeText={setCertName} placeholder="ISO 9001" />
          <View style={styles.formRow}>
            <View style={styles.formItem}>
              <Field label="الرمز" value={certStandard} onChangeText={setCertStandard} placeholder="ISO 9001:2015" />
            </View>
            <View style={styles.formItem}>
              <Field label="الجهة المصدرة" value={certIssuer} onChangeText={setCertIssuer} placeholder="SGS" />
            </View>
          </View>
          <MotionPressable
            accessibilityRole="button"
            disabled={busy === 'certificate'}
            onPress={() => void createCertificate()}
            style={[styles.secondaryButton, busy === 'certificate' && styles.buttonDisabled]}
          >
            <Text style={styles.secondaryButtonText}>{busy === 'certificate' ? 'جارٍ الحفظ...' : 'حفظ الشهادة'}</Text>
          </MotionPressable>
        </View>

        {actionError ? <Text style={styles.error}>{actionError}</Text> : null}
        {actionNote ? <Text style={styles.success}>{actionNote}</Text> : null}
      </View>
    </View>
  );
}

function Stat({ label, value, detail }: { label: string; value: string; detail: string }) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  return (
    <View style={styles.statCard}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statDetail}>{detail}</Text>
 
   </View>
  );
}

function Capability({ active, label }: { active: boolean; label: string }) {  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  return (
    <View style={[styles.capability, active && styles.capabilityActive]}>

      <Text style={[styles.capabilityText, active && styles.capabilityTextActive]}>{label}</Text>
    </View>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  return (
    <View style={styles.detailRow}>
      <Text style={styles.detailLabel}>{label}</Text>
      <Text style={styles.detailValue}>{value}</Text>
    </View>
  );
}

function CertificateRow({ certificate }: { certificate: ApiCertificate }) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const status = statusInfo(CERTIFICATE_STATUS, certificate.status);
  return (
    <View style={styles.certificateRow}>
      <View style={styles.productCopy}>
        <Text style={styles.productTitle}>{certificate.name}</Text>
        <Text style={styles.meta}>{certificate.standardCode} · {certificate.issuer}</Text>
      </View>
      <View style={[styles.badge, status.tone === 'green' ? styles.badgeVerified : styles.badgeDraft]}>
        <Text style={[styles.badgeText, status.tone === 'green' && styles.badgeTextVerified]}>{status.label}</Text>
      </View>
    </View>
  );
}

function Toggle({ active, onPress, label }: { active: boolean; onPress: () => void; label: string }) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  return (
    <MotionPressable
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      onPress={onPress}
      style={[styles.toggle, active && styles.toggleActive]}
    >
      <Text style={[styles.toggleText, active && styles.toggleTextActive]}>{label}</Text>
    </MotionPressable>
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
  keyboardType?: 'default' | 'number-pad';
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
        placeholderTextColor={colors.textMuted}
        style={[styles.input, multiline && styles.inputMultiline]}
        textAlign="right"
        multiline={multiline}
        keyboardType={keyboardType}
      />
    </View>
  );
}

function numberOrNull(value: string): number | null {
  const numeric = Number(value.replace(/[^0-9]/g, ''));
  return Number.isFinite(numeric) && numeric > 0 ? numeric : null;
}

function makeStyles(colors: any) {
  return StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.cream },
  page: { paddingBottom: 30 },
  content: { ...containerStyle, paddingTop: 28 },
  headingRow: { flexDirection: 'row-reverse', flexWrap: 'wrap', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 },
  headingCopy: { flex: 1, minWidth: 220, alignItems: 'flex-end' },
  headingActions: { flexDirection: 'row-reverse', alignItems: 'center', gap: 8 },
  kicker: { color: colors.goldDeep, fontSize: 11, fontWeight: '800', writingDirection: 'rtl' },
  pageTitle: { color: colors.ink, fontSize: 28, fontWeight: '900', marginTop: 8, textAlign: 'right', writingDirection: 'rtl' },
  pageSubtitle: { color: colors.muted, fontSize: 10, marginTop: 6, textAlign: 'right', writingDirection: 'rtl' },
  statsRow: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 11, marginTop: 18 },
  statCard: { flexGrow: 1, flexBasis: 160, minHeight: 104, backgroundColor: colors.paper, borderWidth: 1, borderColor: colors.line, borderRadius: 9, padding: 14 },
  statLabel: { color: colors.muted, fontSize: 10, fontWeight: '700', writingDirection: 'rtl' },
  statValue: { color: colors.ink, fontSize: 22, fontWeight: '900', marginTop: 10, textAlign: 'right' },
  statDetail: { color: colors.textMuted, fontSize: 9, marginTop: 4, writingDirection: 'rtl' },
  grid: { marginTop: 20, gap: 16 },
  gridWide: { flexDirection: 'row-reverse', flexWrap: 'wrap', alignItems: 'flex-start' },
  mainColumn: { flex: 1.5, minWidth: 280, gap: 14 },
  sideColumn: { flex: 1, minWidth: 280 },
  panel: { backgroundColor: colors.paper, borderWidth: 1, borderColor: colors.line, borderRadius: 12, padding: 15, marginBottom: 14 },
  panelHeader: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  sectionTitle: { color: colors.ink, fontSize: 15, fontWeight: '900', textAlign: 'right', writingDirection: 'rtl' },
  subTitle: { color: colors.inkSoft, fontSize: 11, fontWeight: '900', textAlign: 'right', writingDirection: 'rtl', marginBottom: 8 },
  bodyText: { color: colors.inkSoft, fontSize: 11, lineHeight: 19, textAlign: 'right', writingDirection: 'rtl', marginTop: 8 },
  chips: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  chip: { backgroundColor: colors.surfaceAlt, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 5 },
  chipText: { color: colors.inkSoft, fontSize: 9, fontWeight: '700', writingDirection: 'rtl' },
  capabilityRow: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 7, marginTop: 12 },
  capability: { borderRadius: 7, borderWidth: 1, borderColor: colors.line, paddingHorizontal: 9, paddingVertical: 4 },
  capabilityActive: { backgroundColor: colors.greenLight, borderColor: colors.green },
  capabilityText: { color: colors.muted, fontSize: 9, fontWeight: '700', writingDirection: 'rtl' },
  capabilityTextActive: { color: colors.greenDark },
  detailRows: { marginTop: 14, gap: 8 },
  detailRow: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', gap: 10, borderBottomWidth: 1, borderBottomColor: colors.border, paddingBottom: 6 },
  detailLabel: { color: colors.muted, fontSize: 9, writingDirection: 'rtl' },
  detailValue: { color: colors.ink, fontSize: 10, fontWeight: '700', textAlign: 'left', writingDirection: 'rtl' },
  list: { gap: 8 },
  productRow: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', gap: 10, backgroundColor: colors.surfaceAlt, borderRadius: 8, padding: 9 },
  productCopy: { flex: 1, alignItems: 'flex-end' },
  productTitle: { color: colors.ink, fontSize: 11, fontWeight: '800', textAlign: 'right', writingDirection: 'rtl' },
  productLead: { color: colors.goldDeep, fontSize: 9, fontWeight: '800', writingDirection: 'rtl' },
  meta: { color: colors.muted, fontSize: 9, marginTop: 4, textAlign: 'right', writingDirection: 'rtl' },
  emptyText: { color: colors.muted, fontSize: 10, textAlign: 'right', writingDirection: 'rtl', paddingVertical: 6 },
  badge: { minHeight: 24, paddingHorizontal: 8, borderRadius: 6, justifyContent: 'center' },
  badgeVerified: { backgroundColor: colors.greenLight },
  badgeDraft: { backgroundColor: colors.surfaceAlt },
  badgeText: { fontSize: 9, fontWeight: '800', writingDirection: 'rtl' },
  badgeTextVerified: { color: colors.greenDark },
  certificateRow: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', gap: 10, backgroundColor: colors.surfaceAlt, borderRadius: 8, padding: 9 },
  divider: { height: 1, backgroundColor: colors.line, marginVertical: 14 },
  form: { gap: 10 },
  formRow: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 10 },
  formItem: { flex: 1, minWidth: 140 },
  field: { gap: 5, flex: 1 },
  fieldLabel: { color: colors.inkSoft, fontSize: 9, fontWeight: '800', textAlign: 'right', writingDirection: 'rtl' },
  input: { minHeight: 40, borderWidth: 1, borderColor: colors.line, borderRadius: 8, backgroundColor: colors.surfaceAlt, paddingHorizontal: 11, paddingVertical: 7, color: colors.ink, fontSize: 11, writingDirection: 'rtl' },
  inputMultiline: { minHeight: 74, textAlignVertical: 'top' },
  toggleRow: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 7 },
  toggle: { minHeight: 34, paddingHorizontal: 11, borderRadius: 7, borderWidth: 1, borderColor: colors.line, justifyContent: 'center' },
  toggleActive: { backgroundColor: colors.greenLight, borderColor: colors.green },
  toggleText: { color: colors.inkSoft, fontSize: 9, fontWeight: '800', writingDirection: 'rtl' },
  toggleTextActive: { color: colors.greenDark },
  primaryButton: { minHeight: 42, paddingHorizontal: 16, borderRadius: 8, backgroundColor: colors.gold, justifyContent: 'center', alignItems: 'center' },
  primaryButtonText: { color: colors.obsidian, fontSize: 11, fontWeight: '900', writingDirection: 'rtl' },
  secondaryButton: { minHeight: 40, paddingHorizontal: 14, borderRadius: 8, borderWidth: 1, borderColor: colors.line, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.paper },
  secondaryButtonText: { color: colors.inkSoft, fontSize: 10, fontWeight: '800', writingDirection: 'rtl' },
  smallButton: { minHeight: 32, paddingHorizontal: 12, borderRadius: 7, backgroundColor: colors.goldLight, justifyContent: 'center' },
  smallButtonText: { color: colors.goldDeep, fontSize: 9, fontWeight: '900', writingDirection: 'rtl' },
  buttonDisabled: { opacity: 0.55 },
  kindRow: { flexDirection: 'row-reverse', gap: 7, paddingVertical: 8 },
  kindChip: { minHeight: 32, paddingHorizontal: 11, borderRadius: 7, backgroundColor: colors.surfaceAlt, justifyContent: 'center' },
  kindChipActive: { backgroundColor: colors.goldLight },
  kindChipText: { color: colors.inkSoft, fontSize: 9, fontWeight: '700', writingDirection: 'rtl' },
  kindChipTextActive: { color: colors.goldDeep, fontWeight: '900' },
  documentRow: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', gap: 8, backgroundColor: colors.surfaceAlt, borderRadius: 8, padding: 9 },
  documentDate: { color: colors.muted, fontSize: 8, writingDirection: 'rtl' },
  verificationRow: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  verificationStatus: { color: colors.ink, fontSize: 10, fontWeight: '800', writingDirection: 'rtl' },
  hint: { color: colors.muted, fontSize: 8, textAlign: 'right', writingDirection: 'rtl', marginTop: 6 },
  error: { color: colors.danger, fontSize: 10, textAlign: 'right', writingDirection: 'rtl', marginTop: 10 },
  success: { color: colors.greenDark, fontSize: 10, textAlign: 'right', writingDirection: 'rtl', marginTop: 10 },
});
}
