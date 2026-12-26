import { Link, useLocalSearchParams } from 'expo-router';
import { useState, useMemo } from 'react';
import { ScrollView, StyleSheet, Text, View } from '@/components/b2b/rn';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ApiFeedback } from '@/components/b2b/ApiFeedback';
import { AppHeader } from '@/components/b2b/AppHeader';
import { FeedbackBanner, MotionPressable, ScreenEntrance } from '@/components/b2b/motion';
import { containerStyle, useResponsive } from '@/components/b2b/responsive';
import {
  errorMessage,
  formatDate,
  formatMoney,
  formatNumber,
  RFQ_STATUS,
  schemaFields,
  statusInfo,
  useApiMutation,
  useApiQuery,
  type ApiQuote,
  type ApiRfq,
  type ApiRfqInvitation,
  type ApiSchemaVersion,
  type ApiSupplier,
} from '@/data/api';
import { useAuth } from '@/state/AuthContext';

import { useTheme } from '@/state/ThemeContext';

type RfqPayload = { rfq: ApiRfq };
type QuotesPayload = { quotes: ApiQuote[] };
type SchemaPayload = { version: ApiSchemaVersion };
type AwardPayload = { purchaseOrder: { id: string } };
type SuppliersPayload = { suppliers: ApiSupplier[] };
type InvitationsPayload = { invitations: ApiRfqInvitation[] };

const invitationLabels: Record<string, string> = {
  PENDING: 'بانتظار الرد',
  ACCEPTED: 'تم تقديم العرض',
  DECLINED: 'معتذرة',
  EXPIRED: 'منتهية',
};

export default function RFQDetailScreen() {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const { id } = useLocalSearchParams<{ id: string }>();
  const { hasPermission } = useAuth();
  const [actionError, setActionError] = useState('');
  const [awardedPoId, setAwardedPoId] = useState('');
  const [selectedSuppliers, setSelectedSuppliers] = useState<string[]>([]);
  const [inviteMessage, setInviteMessage] = useState('');
  const { gutter } = useResponsive();
  const rfqQuery = useApiQuery<RfqPayload>(id ? `/api/rfqs/${id}` : null);
  const quotesQuery = useApiQuery<QuotesPayload>(id ? `/api/rfqs/${id}/quotes?pageSize=100` : null);
  const suppliersQuery = useApiQuery<SuppliersPayload>(hasPermission('rfq.invite') ? '/api/suppliers?pageSize=100' : null);
  const invitationsQuery = useApiQuery<InvitationsPayload>(id && hasPermission('rfq.view') ? `/api/rfqs/${id}/invitations` : null);
  const rfq = rfqQuery.data?.rfq;
  const schemaQuery = useApiQuery<SchemaPayload>(rfq?.schemaVersionId ? `/api/schema-versions/${rfq.schemaVersionId}` : null);
  const changeStatus = useApiMutation();
  const award = useApiMutation<AwardPayload>();
  const invite = useApiMutation<{ invited: number }>();
  const suppliers = suppliersQuery.data?.suppliers ?? [];
  const invitations = invitationsQuery.data?.invitations ?? rfq?.invitations ?? [];
  const fields = schemaFields(schemaQuery.data?.version?.schemaJson);
  const status = statusInfo(RFQ_STATUS, rfq?.status ?? 'DRAFT');

  const runAction = async (path: string, body: unknown) => {
    setActionError('');
    try {
      await changeStatus.mutateAsync({ path, body });
    } catch (cause) {
      setActionError(errorMessage(cause));
    }
  };

  const awardQuote = async (quoteId: string) => {
    setActionError('');
    try {
      const result = await award.mutateAsync({
        path: `/api/rfqs/${id}/award`,
        body: { quoteId },
      });
      setAwardedPoId(result.purchaseOrder.id);
    } catch (cause) {
      setActionError(errorMessage(cause));
    }
  };

  const sendInvitations = async () => {
    setActionError('');
    setInviteMessage('');
    if (selectedSuppliers.length === 0) {
      setActionError('اختر موردًا واحدًا على الأقل قبل الإرسال.');
      return;
    }
    try {
      const result = await invite.mutateAsync({
        path: `/api/rfqs/${id}/invitations`,
        method: 'POST',
        body: { supplierOrgIds: selectedSuppliers },
      });
      setInviteMessage(`تم إرسال ${formatNumber(result.invited)} دعوة.`);
      setSelectedSuppliers([]);
    } catch (cause) {
      setActionError(errorMessage(cause));
    }
  };

  const toggleSupplier = (supplierOrgId: string) => {
    setSelectedSuppliers((current) => current.includes(supplierOrgId)
      ? current.filter((item) => item !== supplierOrgId)
      : [...current, supplierOrgId]);
  };

  const loading = rfqQuery.isLoading || quotesQuery.isLoading;
  const error = rfqQuery.error ?? quotesQuery.error;

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <AppHeader active="orders" />
      <ScrollView contentContainerStyle={[styles.page, { paddingHorizontal: gutter }]} showsVerticalScrollIndicator={false}>
        <ScreenEntrance style={styles.content}>
          <View style={styles.topRow}>
            <Link href={'/workspace' as any} asChild>
              <MotionPressable accessibilityRole="button" style={styles.secondaryButton}>
                <Text style={styles.secondaryButtonText}>â†گ عودة</Text>
              </MotionPressable>
            </Link>
            <View style={styles.headerMeta}>
              <Text style={styles.kicker}>تفاصيل طلب التوريد</Text>
              <Text style={styles.requestId}>{rfq?.id ?? id}</Text>
            </View>
          </View>

          <ApiFeedback
            loading={loading}
            error={error}
            empty={!loading && !rfq}
            emptyTitle="الطلب غير موجود"
            emptyBody="قد يكون الطلب حذفه صاحبه أو أنك لا تملك صلاحية الاطلاع عليه."
            onRetry={() => { void rfqQuery.refetch(); void quotesQuery.refetch(); }}
          />

          {rfq ? (
            <>
              <View style={styles.summaryCard}>
                <View style={styles.summaryHeader}>
                  <Text style={styles.title}>{rfq.title}</Text>
                  <StatusPill label={status.label} tone={status.tone} />
                </View>
                <Text style={styles.summary}>{rfq.destination}</Text>
                <Link href={{ pathname: '/rfq/[id]/messages' as any, params: { id: rfq.id } } as any} asChild>
                  <MotionPressable accessibilityRole="link" style={styles.secondaryAction}>
                    <Text style={styles.secondaryActionText}>افتح محادثة التفاوض</Text>
                  </MotionPressable>
                </Link>
                {rfq.status === 'DRAFT' && hasPermission('rfq.manage') ? (
                  <Link
                    href={{ pathname: '/rfq/[id]/edit' as any, params: { id: rfq.id } } as any}
                    asChild
                  >
                    <MotionPressable accessibilityRole="button" style={styles.editButton}>
                      <Text style={styles.editButtonText}>تعديل المسودة</Text>
                    </MotionPressable>
                  </Link>
                ) : null}
                <View style={styles.quickFacts}>
                  <QuickFact label="القطاع" value={rfq.industry?.nameAr ?? rfq.category ?? '—'} />
                  <QuickFact label="الكمية" value={`${formatNumber(rfq.quantity)} ${rfq.unit}`} />
                  <QuickFact label="السعر المستهدف" value={rfq.targetUnitPriceCents ? formatMoney(rfq.targetUnitPriceCents, rfq.currency) : '—'} />
                  <QuickFact label="Incoterms" value={rfq.incoterm ?? '—'} />
                  <QuickFact label="الموعد" value={formatDate(rfq.targetDate)} />
                  <QuickFact label="تاريخ الإنشاء" value={formatDate(rfq.createdAt)} />
                </View>
                {rfq.status === 'DRAFT' && hasPermission('rfq.publish') ? (
                  <MotionPressable
                    accessibilityRole="button"
                    disabled={changeStatus.isPending}
                    style={styles.actionButton}
                    onPress={() => { void runAction(`/api/rfqs/${rfq.id}/status`, { status: 'PUBLISHED' }); }}
                  >
                    <Text style={styles.actionButtonText}>{changeStatus.isPending ? 'جارٍ النشر…' : 'نشر الطلب للموردين'}</Text>
                  </MotionPressable>
                ) : null}
                {rfq.status === 'PUBLISHED' && hasPermission('rfq.publish') ? (
                  <MotionPressable
                    accessibilityRole="button"
                    disabled={changeStatus.isPending}
                    style={styles.secondaryAction}
                    onPress={() => { void runAction(`/api/rfqs/${rfq.id}/status`, { status: 'CLOSED' }); }}
                  >
                    <Text style={styles.secondaryActionText}>{changeStatus.isPending ? 'جارٍ الإغلاق…' : 'إغلاق الطلب'}</Text>
                  </MotionPressable>
                ) : null}
              </View>

              {actionError ? <FeedbackBanner text={actionError} tone="error" /> : null}
              {awardedPoId ? (
                <Link href={'/production' as any} asChild>
                  <MotionPressable accessibilityRole="button" style={styles.successBanner}>
                    <Text style={styles.successBannerText}>تم إنشاء أمر التوريد {awardedPoId} · افتح لوحة التنفيذ</Text>
                  </MotionPressable>
                </Link>
              ) : null}

              <View style={styles.grid}>
                <View style={styles.card}>
                  <Text style={styles.sectionTitle}>مواصفات الطلب</Text>
                  {fields.length > 0 ? fields.map((field) => (
                    <View key={field.id} style={styles.detailRow}>
                      <Text style={styles.detailLabel}>{field.label}</Text>
                      <Text style={styles.detailValue}>{String(rfq.requirements?.[field.id] ?? '—')}</Text>
                    </View>
                  )) : (
                    <Text style={styles.emptyDetail}>لا توجد حقول مواصفات في إصدار المخطط المرتبط بهذا الطلب.</Text>
                  )}
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>إصدار المخطط</Text>
                    <Text style={styles.detailValue}>{schemaQuery.data?.version?.version ?? '—'}</Text>
                  </View>
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>متطلبات العلامة</Text>
                    <Text style={styles.detailValue}>{rfq.brandingRequirements ?? '—'}</Text>
                  </View>
                </View>

                <View style={styles.card}>
                  <Text style={styles.sectionTitle}>المرفقات الهندسية</Text>
                  {(rfq.attachments ?? []).length === 0 ? (
                    <Text style={styles.emptyDetail}>لا توجد مرفقات مضافة إلى هذه المسودة.</Text>
                  ) : rfq.attachments?.map((attachment) => (
                    <View key={attachment.id} style={styles.detailRow}>
                      <Text style={styles.detailLabel}>{attachment.label}</Text>
                      <Text style={styles.detailValue}>{attachment.objectKey}</Text>
                    </View>
                  ))}
                </View>

                <View style={styles.card}>
                  <Text style={styles.sectionTitle}>العروض الحالية</Text>
                  <Link href={{ pathname: '/rfq/[id]/compare' as any, params: { id: rfq.id } } as any} asChild>
                    <MotionPressable accessibilityRole="link" style={styles.secondaryAction}>
                      <Text style={styles.secondaryActionText}>مقارنة العروض</Text>
                    </MotionPressable>
                  </Link>                  <View style={styles.offerList}>
                    {(quotesQuery.data?.quotes ?? []).length > 0 ? quotesQuery.data?.quotes.map((offer) => {
                      const total = offer.lines.reduce((sum, line) => sum + Number(line.totalPriceCents ?? 0), 0);
                      return (
                        <View key={offer.id} style={styles.offerItem}>
                          <View style={styles.offerHeader}>
                            <View style={styles.offerHeaderText}>
                              <Text style={styles.offerSupplier}>{offer.supplierOrg?.displayName ?? offer.supplierOrgId}</Text>
                              <Text style={styles.offerMeta}>مراجعة {offer.revision} · {formatNumber(offer.leadTimeDays)} يوم</Text>
                            </View>
                            <Text style={styles.offerTotal}>{formatMoney(total, offer.currency)}</Text>
                          </View>
                          <Text style={styles.offerNotes}>{offer.notes || 'لا توجد ملاحظات مرفقة بالعرض.'}</Text>
                          <View style={styles.offerFooter}>
                            <View style={styles.offerBadge}>
                              <Text style={styles.offerBadgeText}>{offer.status}</Text>
                            </View>
                            {rfq.status === 'PUBLISHED' && hasPermission('rfq.award') && offer.status === 'SUBMITTED' ? (
                              <MotionPressable
                                accessibilityRole="button"
                                disabled={award.isPending}
                                onPress={() => { void awardQuote(offer.id); }}
                                style={styles.awardButton}
                              >
                                <Text style={styles.awardButtonText}>{award.isPending ? 'جارٍ الترسية…' : 'ترسية العرض'}</Text>
                              </MotionPressable>
                            ) : null}
                          </View>
                        </View>
                      );
                    }) : (
                      <Text style={styles.emptyDetail}>لا توجد عروض مقدمة على هذا الطلب حتى الآن.</Text>
                    )}
                  </View>
                </View>

                <View style={styles.card}>
                  <Text style={styles.sectionTitle}>دعوة الموردين</Text>
                  {rfq.status === 'PUBLISHED' && hasPermission('rfq.invite') ? (
                    <>
                      <Text style={styles.cardHint}>اختر الموردين المعتمدين الذين سيتلقون هذا الطلب.</Text>
                      <View style={styles.supplierOptions}>
                        {suppliers.map((supplier) => {
                          const invited = invitations.some((item) => item.supplierOrgId === supplier.id);
                          const selected = selectedSuppliers.includes(supplier.id);
                          return (
                            <MotionPressable
                              key={supplier.id}
                              accessibilityRole="button"
                              accessibilityState={{ selected }}
                              disabled={invited}
                              onPress={() => { toggleSupplier(supplier.id); setActionError(''); setInviteMessage(''); }}
                              style={[styles.supplierOption, selected && styles.supplierOptionSelected, invited && styles.supplierOptionInvited]}
                            >
                              <Text style={[styles.supplierOptionName, selected && styles.supplierOptionNameSelected]} numberOfLines={1}>
                                {supplier.displayName}
                              </Text>
                              <Text style={styles.supplierOptionMeta}>
                                {invited ? 'مدعو بالفعل' : selected ? 'محدد للإرسال' : supplier.countryCode}
                              </Text>
                            </MotionPressable>
                          );
                        })}
                        {suppliers.length === 0 ? <Text style={styles.emptyDetail}>لا يوجد موردون متاحون للدعوة.</Text> : null}
                      </View>
                      <MotionPressable
                        accessibilityRole="button"
                        disabled={invite.isPending || selectedSuppliers.length === 0}
                        onPress={() => { void sendInvitations(); }}
                        style={[styles.inviteButton, invite.isPending && styles.inviteButtonDisabled]}
                      >
                        <Text style={styles.inviteButtonText}>{invite.isPending ? 'جارٍ الإرسال…' : 'إرسال الدعوات المحددة'}</Text>
                      </MotionPressable>
                      {inviteMessage ? <FeedbackBanner text={inviteMessage} tone="success" /> : null}
                    </>
                  ) : (
                    <Text style={styles.cardHint}>تظهر أدوات الدعوة بعد نشر الطلب وللمستخدمين الذين يملكون صلاحية الدعوة.</Text>
                  )}

                  <Text style={styles.invitationsTitle}>الدعوات المسجلة</Text>
                  {invitations.length > 0 ? invitations.map((invitation) => (
                    <View key={invitation.id} style={styles.invitationRow}>
                      <View style={styles.invitationCopy}>
                        <Text style={styles.invitationName}>
                          {invitation.supplierOrg?.displayName ?? invitation.supplierOrgId}
                        </Text>
                        <Text style={styles.invitationDate}>أُرسلت في {formatDate(invitation.sentAt)}</Text>
                      </View>
                      <View style={styles.invitationStatus}>
                        <Text style={styles.invitationStatusText}>
                          {invitationLabels[invitation.status] ?? invitation.status}
                        </Text>
                      </View>
                    </View>
                  )) : <Text style={styles.emptyDetail}>لم تُرسل أي دعوات على هذا الطلب بعد.</Text>}
                </View>

                <View style={styles.card}>
                  <Text style={styles.sectionTitle}>مسار التوريد</Text>
                  <View style={styles.timeline}>
                    <TimelineStep title="تم إنشاء الطلب" note={`أنشئ في ${formatDate(rfq.createdAt)}`} done />
                    <TimelineStep
                      title="نشر الطلب واستقبال العروض"
                      note={rfq.publishedAt ? `نُشر في ${formatDate(rfq.publishedAt)}` : 'لم يُنشر بعد'}
                      done={rfq.status !== 'DRAFT'}
                      active={rfq.status === 'PUBLISHED'}
                    />
                    <TimelineStep
                      title="ترسية العرض والتنفيذ"
                      note={awardedPoId || rfq.status === 'CLOSED' ? 'تمت الترسية وإنشاء أمر التوريد' : 'بانتظار اختيار أحد العروض'}
                      done={rfq.status === 'CLOSED'}
                    />
                  </View>
                </View>
              </View>
            </>
          ) : null}
        </ScreenEntrance>
      </ScrollView>
    </SafeAreaView>
  );
}

function StatusPill({ label, tone }: { label: string; tone: 'green' | 'amber' | 'blue' | 'muted' }) {  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const stylesMap = {
    green: { bg: colors.successBg, text: colors.success },
    amber: { bg: colors.warningBg, text: colors.warning },
    blue: { bg: colors.infoBg, text: colors.info },
    muted: { bg: colors.surfaceAlt, text: colors.textMuted },
  };
  const palette = stylesMap[tone];
  return (
    <View style={[styles.pill, { backgroundColor: palette.bg }]}>
      <Text style={[styles.pillText, { color: palette.text }]}>{label}</Text>
    </View>
  );
}

function QuickFact({ label, value }: { label: string; value: string }) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  return (
    <View style={styles.quickFact}>
      <Text style={styles.quickFactLabel}>{label}</Text>
      <Text style={styles.quickFactValue}>{value}</Text>
    </View>
  );
}

function TimelineStep({ title, note, done, active }: { title: string; note: string; done?: boolean; active?: boolean }) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  return (
    <View style={styles.timelineRow}>
      <View style={styles.timelineRail}>
        <View style={[styles.timelineDot, done && styles.timelineDotDone, active && styles.timelineDotActive]} />
      </View>
      <View style={styles.timelineCopy}>
        <Text style={styles.timelineTitle}>{title}</Text>
        <Text style={styles.timelineNote}>{note}</Text>
      </View>
    </View>
  );
}

function makeStyles(colors: any) {
  return StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.cream },
  page: { paddingBottom: 30 },
  content: { ...containerStyle, paddingTop: 28 },
  topRow: { flexDirection: 'row-reverse', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  headerMeta: { alignItems: 'flex-end' },
  kicker: { fontSize: 11, color: colors.green, fontWeight: '800', writingDirection: 'rtl' },
  requestId: { fontSize: 14, color: colors.ink, fontWeight: '800', marginTop: 4, writingDirection: 'rtl' },
  secondaryButton: { minHeight: 42, paddingHorizontal: 14, borderRadius: 8, backgroundColor: colors.greenLight, alignItems: 'center', justifyContent: 'center' },
  secondaryButtonText: { color: colors.greenDark, fontSize: 11, fontWeight: '800', writingDirection: 'rtl' },
  summaryCard: { marginTop: 18, backgroundColor: colors.paper, borderRadius: 12, borderWidth: 1, borderColor: colors.line, padding: 18 },
  summaryHeader: { flexDirection: 'row-reverse', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  title: { fontSize: 24, fontWeight: '900', color: colors.ink, textAlign: 'right', flexShrink: 1, minWidth: 0, writingDirection: 'rtl' },
  summary: { fontSize: 12, color: colors.muted, marginTop: 14, lineHeight: 22, textAlign: 'right', writingDirection: 'rtl' },
  quickFacts: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 12, marginTop: 18 },
  quickFact: { minWidth: 120, paddingVertical: 10, paddingHorizontal: 12, borderRadius: 9, backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border },
  quickFactLabel: { color: colors.muted, fontSize: 9, textAlign: 'right', writingDirection: 'rtl' },
  quickFactValue: { color: colors.ink, fontSize: 12, fontWeight: '800', marginTop: 6, textAlign: 'right', writingDirection: 'rtl' },
  actionButton: { marginTop: 16, minHeight: 42, backgroundColor: colors.greenDark, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  actionButtonText: { color: colors.onDark, fontSize: 11, fontWeight: '800', writingDirection: 'rtl' },
  secondaryAction: { marginTop: 10, minHeight: 40, borderWidth: 1, borderColor: colors.line, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  secondaryActionText: { color: colors.inkSoft, fontSize: 11, fontWeight: '800', writingDirection: 'rtl' },
  successBanner: { marginTop: 12, minHeight: 44, backgroundColor: colors.greenLight, borderRadius: 8, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 },
  successBannerText: { color: colors.greenDark, fontSize: 11, fontWeight: '800', textAlign: 'center', writingDirection: 'rtl' },
  error: { color: colors.red, fontSize: 11, marginTop: 12, textAlign: 'right', writingDirection: 'rtl' },
  grid: { marginTop: 18, gap: 18 },
  card: { backgroundColor: colors.paper, borderWidth: 1, borderColor: colors.line, borderRadius: 12, padding: 16 },
  sectionTitle: { fontSize: 16, fontWeight: '900', color: colors.ink, textAlign: 'right', writingDirection: 'rtl' },
  detailRow: { flexDirection: 'row-reverse', flexWrap: 'wrap', justifyContent: 'space-between', gap: 12, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.surfaceAlt },
  detailLabel: { flex: 1, minWidth: 100, fontSize: 11, color: colors.muted, textAlign: 'right', writingDirection: 'rtl' },
  detailValue: { flex: 1.3, minWidth: 140, fontSize: 11, fontWeight: '700', color: colors.ink, textAlign: 'right', writingDirection: 'rtl' },
  emptyDetail: { color: colors.muted, fontSize: 11, marginTop: 12, textAlign: 'right', writingDirection: 'rtl' },
  timeline: { marginTop: 18 },
  timelineRow: { flexDirection: 'row-reverse', alignItems: 'flex-start', gap: 12 },
  timelineRail: { width: 18, alignItems: 'center' },
  timelineDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.surfaceAlt },
  timelineDotDone: { backgroundColor: colors.green },
  timelineDotActive: { backgroundColor: colors.amber },
  timelineCopy: { flex: 1, paddingBottom: 16 },
  timelineTitle: { color: colors.ink, fontSize: 12, fontWeight: '800', textAlign: 'right', writingDirection: 'rtl' },
  timelineNote: { color: colors.muted, fontSize: 10, marginTop: 6, lineHeight: 18, textAlign: 'right', writingDirection: 'rtl' },
  offerList: { marginTop: 18, gap: 12 },
  offerItem: { backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.line, borderRadius: 10, padding: 12 },
  offerHeader: { flexDirection: 'row-reverse', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 },
  offerHeaderText: { flex: 1, minWidth: 0, alignItems: 'flex-end' },
  offerSupplier: { color: colors.ink, fontSize: 12, fontWeight: '800', textAlign: 'right', writingDirection: 'rtl' },
  offerMeta: { color: colors.muted, fontSize: 9, marginTop: 5, textAlign: 'right', writingDirection: 'rtl' },
  offerTotal: { color: colors.greenDark, fontSize: 14, fontWeight: '900', textAlign: 'right', writingDirection: 'rtl' },
  offerNotes: { color: colors.muted, fontSize: 10, marginTop: 10, textAlign: 'right', writingDirection: 'rtl' },
  offerFooter: { marginTop: 12, flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  offerBadge: { minHeight: 26, paddingHorizontal: 8, borderRadius: 6, backgroundColor: colors.greenLight, justifyContent: 'center' },
  offerBadgeText: { color: colors.muted, fontSize: 9, fontWeight: '800', writingDirection: 'rtl' },
  awardButton: { minHeight: 34, paddingHorizontal: 12, borderRadius: 7, backgroundColor: colors.greenDark, justifyContent: 'center' },
  awardButtonText: { color: colors.onDark, fontSize: 10, fontWeight: '800', writingDirection: 'rtl' },
  pill: { minHeight: 28, paddingHorizontal: 10, borderRadius: 8, justifyContent: 'center' },
  pillText: { fontSize: 9, fontWeight: '800', writingDirection: 'rtl' },
  editButton: { alignSelf: 'flex-end', marginTop: 12, minHeight: 36, paddingHorizontal: 12, borderRadius: 7, backgroundColor: colors.goldLight, alignItems: 'center', justifyContent: 'center' },
  editButtonText: { color: colors.goldDeep, fontSize: 10, fontWeight: '800', writingDirection: 'rtl' },
  cardHint: { color: colors.muted, fontSize: 10, textAlign: 'right', writingDirection: 'rtl', marginTop: 10, lineHeight: 18 },
  supplierOptions: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 8, marginTop: 14 },
  supplierOption: { minWidth: 130, flexGrow: 1, backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.line, borderRadius: 8, padding: 10 },
  supplierOptionSelected: { backgroundColor: colors.greenLight, borderColor: colors.green },
  supplierOptionInvited: { opacity: 0.6 },
  supplierOptionName: { color: colors.ink, fontSize: 11, fontWeight: '800', textAlign: 'right', writingDirection: 'rtl' },
  supplierOptionNameSelected: { color: colors.greenDark },
  supplierOptionMeta: { color: colors.muted, fontSize: 8, textAlign: 'right', writingDirection: 'rtl', marginTop: 5 },
  inviteButton: { marginTop: 14, minHeight: 40, borderRadius: 8, backgroundColor: colors.greenDark, alignItems: 'center', justifyContent: 'center' },
  inviteButtonDisabled: { opacity: 0.5 },
  inviteButtonText: { color: colors.onDark, fontSize: 11, fontWeight: '800', writingDirection: 'rtl' },
  inviteSuccess: { color: colors.greenDark, fontSize: 10, fontWeight: '800', textAlign: 'right', writingDirection: 'rtl', marginTop: 10 },
  invitationsTitle: { color: colors.ink, fontSize: 12, fontWeight: '900', textAlign: 'right', writingDirection: 'rtl', marginTop: 20, marginBottom: 10 },
  invitationRow: { flexDirection: 'row-reverse', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8, paddingVertical: 9, borderBottomWidth: 1, borderBottomColor: colors.surfaceAlt },
  invitationCopy: { flex: 1, minWidth: 120, alignItems: 'flex-end' },
  invitationName: { color: colors.ink, fontSize: 11, fontWeight: '800', textAlign: 'right', writingDirection: 'rtl' },
  invitationDate: { color: colors.muted, fontSize: 8, textAlign: 'right', writingDirection: 'rtl', marginTop: 5 },
  invitationStatus: { backgroundColor: colors.greenLight, borderRadius: 6, paddingHorizontal: 8, paddingVertical: 5 },
  invitationStatusText: { color: colors.greenDark, fontSize: 8, fontWeight: '800', writingDirection: 'rtl' },
});
}
