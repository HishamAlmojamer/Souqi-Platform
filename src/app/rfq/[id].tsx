import { Link, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ApiFeedback } from '@/components/b2b/ApiFeedback';
import { AppHeader } from '@/components/b2b/AppHeader';
import { FeedbackBanner, MotionPressable, ScreenEntrance } from '@/components/b2b/motion';
import { colors } from '@/components/b2b/palette';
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

type RfqPayload = { rfq: ApiRfq };
type QuotesPayload = { quotes: ApiQuote[] };
type SchemaPayload = { version: ApiSchemaVersion };
type AwardPayload = { purchaseOrder: { id: string } };
type SuppliersPayload = { suppliers: ApiSupplier[] };
type InvitationsPayload = { invitations: ApiRfqInvitation[] };

const invitationLabels: Record<string, string> = {
  PENDING: 'ط¨ط§ظ†طھط¸ط§ط± ط§ظ„ط±ط¯',
  ACCEPTED: 'طھظ… طھظ‚ط¯ظٹظ… ط§ظ„ط¹ط±ط¶',
  DECLINED: 'ظ…ط¹طھط°ط±ط©',
  EXPIRED: 'ظ…ظ†طھظ‡ظٹط©',
};

export default function RFQDetailScreen() {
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
      setActionError('ط§ط®طھط± ظ…ظˆط±ط¯ظ‹ط§ ظˆط§ط­ط¯ظ‹ط§ ط¹ظ„ظ‰ ط§ظ„ط£ظ‚ظ„ ظ‚ط¨ظ„ ط§ظ„ط¥ط±ط³ط§ظ„.');
      return;
    }
    try {
      const result = await invite.mutateAsync({
        path: `/api/rfqs/${id}/invitations`,
        method: 'POST',
        body: { supplierOrgIds: selectedSuppliers },
      });
      setInviteMessage(`طھظ… ط¥ط±ط³ط§ظ„ ${formatNumber(result.invited)} ط¯ط¹ظˆط©.`);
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
                <Text style={styles.secondaryButtonText}>â†گ ط¹ظˆط¯ط©</Text>
              </MotionPressable>
            </Link>
            <View style={styles.headerMeta}>
              <Text style={styles.kicker}>طھظپط§طµظٹظ„ ط·ظ„ط¨ ط§ظ„طھظˆط±ظٹط¯</Text>
              <Text style={styles.requestId}>{rfq?.id ?? id}</Text>
            </View>
          </View>

          <ApiFeedback
            loading={loading}
            error={error}
            empty={!loading && !rfq}
            emptyTitle="ط§ظ„ط·ظ„ط¨ ط؛ظٹط± ظ…ظˆط¬ظˆط¯"
            emptyBody="ظ‚ط¯ ظٹظƒظˆظ† ط§ظ„ط·ظ„ط¨ ط­ط°ظپظ‡ طµط§ط­ط¨ظ‡ ط£ظˆ ط£ظ†ظƒ ظ„ط§ طھظ…ظ„ظƒ طµظ„ط§ط­ظٹط© ط§ظ„ط§ط·ظ„ط§ط¹ ط¹ظ„ظٹظ‡."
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
                    <Text style={styles.secondaryActionText}>ط§ظپطھط­ ظ…ط­ط§ط¯ط«ط© ط§ظ„طھظپط§ظˆط¶</Text>
                  </MotionPressable>
                </Link>
                {rfq.status === 'DRAFT' && hasPermission('rfq.manage') ? (
                  <Link
                    href={{ pathname: '/rfq/[id]/edit' as any, params: { id: rfq.id } } as any}
                    asChild
                  >
                    <MotionPressable accessibilityRole="button" style={styles.editButton}>
                      <Text style={styles.editButtonText}>طھط¹ط¯ظٹظ„ ط§ظ„ظ…ط³ظˆط¯ط©</Text>
                    </MotionPressable>
                  </Link>
                ) : null}
                <View style={styles.quickFacts}>
                  <QuickFact label="ط§ظ„ظ‚ط·ط§ط¹" value={rfq.industry?.nameAr ?? rfq.category ?? 'â€”'} />
                  <QuickFact label="ط§ظ„ظƒظ…ظٹط©" value={`${formatNumber(rfq.quantity)} ${rfq.unit}`} />
                  <QuickFact label="ط§ظ„ط³ط¹ط± ط§ظ„ظ…ط³طھظ‡ط¯ظپ" value={rfq.targetUnitPriceCents ? formatMoney(rfq.targetUnitPriceCents, rfq.currency) : 'â€”'} />
                  <QuickFact label="Incoterms" value={rfq.incoterm ?? 'â€”'} />
                  <QuickFact label="ط§ظ„ظ…ظˆط¹ط¯" value={formatDate(rfq.targetDate)} />
                  <QuickFact label="طھط§ط±ظٹط® ط§ظ„ط¥ظ†ط´ط§ط،" value={formatDate(rfq.createdAt)} />
                </View>
                {rfq.status === 'DRAFT' && hasPermission('rfq.publish') ? (
                  <MotionPressable
                    accessibilityRole="button"
                    disabled={changeStatus.isPending}
                    style={styles.actionButton}
                    onPress={() => { void runAction(`/api/rfqs/${rfq.id}/status`, { status: 'PUBLISHED' }); }}
                  >
                    <Text style={styles.actionButtonText}>{changeStatus.isPending ? 'ط¬ط§ط±ظچ ط§ظ„ظ†ط´ط±â€¦' : 'ظ†ط´ط± ط§ظ„ط·ظ„ط¨ ظ„ظ„ظ…ظˆط±ط¯ظٹظ†'}</Text>
                  </MotionPressable>
                ) : null}
                {rfq.status === 'PUBLISHED' && hasPermission('rfq.publish') ? (
                  <MotionPressable
                    accessibilityRole="button"
                    disabled={changeStatus.isPending}
                    style={styles.secondaryAction}
                    onPress={() => { void runAction(`/api/rfqs/${rfq.id}/status`, { status: 'CLOSED' }); }}
                  >
                    <Text style={styles.secondaryActionText}>{changeStatus.isPending ? 'ط¬ط§ط±ظچ ط§ظ„ط¥ط؛ظ„ط§ظ‚â€¦' : 'ط¥ط؛ظ„ط§ظ‚ ط§ظ„ط·ظ„ط¨'}</Text>
                  </MotionPressable>
                ) : null}
              </View>

              {actionError ? <FeedbackBanner text={actionError} tone="error" /> : null}
              {awardedPoId ? (
                <Link href={'/production' as any} asChild>
                  <MotionPressable accessibilityRole="button" style={styles.successBanner}>
                    <Text style={styles.successBannerText}>طھظ… ط¥ظ†ط´ط§ط، ط£ظ…ط± ط§ظ„طھظˆط±ظٹط¯ {awardedPoId} آ· ط§ظپطھط­ ظ„ظˆط­ط© ط§ظ„طھظ†ظپظٹط°</Text>
                  </MotionPressable>
                </Link>
              ) : null}

              <View style={styles.grid}>
                <View style={styles.card}>
                  <Text style={styles.sectionTitle}>ظ…ظˆط§طµظپط§طھ ط§ظ„ط·ظ„ط¨</Text>
                  {fields.length > 0 ? fields.map((field) => (
                    <View key={field.id} style={styles.detailRow}>
                      <Text style={styles.detailLabel}>{field.label}</Text>
                      <Text style={styles.detailValue}>{String(rfq.requirements?.[field.id] ?? 'â€”')}</Text>
                    </View>
                  )) : (
                    <Text style={styles.emptyDetail}>ظ„ط§ طھظˆط¬ط¯ ط­ظ‚ظˆظ„ ظ…ظˆط§طµظپط§طھ ظپظٹ ط¥طµط¯ط§ط± ط§ظ„ظ…ط®ط·ط· ط§ظ„ظ…ط±طھط¨ط· ط¨ظ‡ط°ط§ ط§ظ„ط·ظ„ط¨.</Text>
                  )}
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>ط¥طµط¯ط§ط± ط§ظ„ظ…ط®ط·ط·</Text>
                    <Text style={styles.detailValue}>{schemaQuery.data?.version?.version ?? 'â€”'}</Text>
                  </View>
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>ظ…طھط·ظ„ط¨ط§طھ ط§ظ„ط¹ظ„ط§ظ…ط©</Text>
                    <Text style={styles.detailValue}>{rfq.brandingRequirements ?? 'â€”'}</Text>
                  </View>
                </View>

                <View style={styles.card}>
                  <Text style={styles.sectionTitle}>ط§ظ„ظ…ط±ظپظ‚ط§طھ ط§ظ„ظ‡ظ†ط¯ط³ظٹط©</Text>
                  {(rfq.attachments ?? []).length === 0 ? (
                    <Text style={styles.emptyDetail}>ظ„ط§ طھظˆط¬ط¯ ظ…ط±ظپظ‚ط§طھ ظ…ط¶ط§ظپط© ط¥ظ„ظ‰ ظ‡ط°ظ‡ ط§ظ„ظ…ط³ظˆط¯ط©.</Text>
                  ) : rfq.attachments?.map((attachment) => (
                    <View key={attachment.id} style={styles.detailRow}>
                      <Text style={styles.detailLabel}>{attachment.label}</Text>
                      <Text style={styles.detailValue}>{attachment.objectKey}</Text>
                    </View>
                  ))}
                </View>

                <View style={styles.card}>
                  <Text style={styles.sectionTitle}>ط§ظ„ط¹ط±ظˆط¶ ط§ظ„ط­ط§ظ„ظٹط©</Text>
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
                              <Text style={styles.offerMeta}>ظ…ط±ط§ط¬ط¹ط© {offer.revision} آ· {formatNumber(offer.leadTimeDays)} ظٹظˆظ…</Text>
                            </View>
                            <Text style={styles.offerTotal}>{formatMoney(total, offer.currency)}</Text>
                          </View>
                          <Text style={styles.offerNotes}>{offer.notes || 'ظ„ط§ طھظˆط¬ط¯ ظ…ظ„ط§ط­ط¸ط§طھ ظ…ط±ظپظ‚ط© ط¨ط§ظ„ط¹ط±ط¶.'}</Text>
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
                                <Text style={styles.awardButtonText}>{award.isPending ? 'ط¬ط§ط±ظچ ط§ظ„طھط±ط³ظٹط©â€¦' : 'طھط±ط³ظٹط© ط§ظ„ط¹ط±ط¶'}</Text>
                              </MotionPressable>
                            ) : null}
                          </View>
                        </View>
                      );
                    }) : (
                      <Text style={styles.emptyDetail}>ظ„ط§ طھظˆط¬ط¯ ط¹ط±ظˆط¶ ظ…ظ‚ط¯ظ…ط© ط¹ظ„ظ‰ ظ‡ط°ط§ ط§ظ„ط·ظ„ط¨ ط­طھظ‰ ط§ظ„ط¢ظ†.</Text>
                    )}
                  </View>
                </View>

                <View style={styles.card}>
                  <Text style={styles.sectionTitle}>ط¯ط¹ظˆط© ط§ظ„ظ…ظˆط±ط¯ظٹظ†</Text>
                  {rfq.status === 'PUBLISHED' && hasPermission('rfq.invite') ? (
                    <>
                      <Text style={styles.cardHint}>ط§ط®طھط± ط§ظ„ظ…ظˆط±ط¯ظٹظ† ط§ظ„ظ…ط¹طھظ…ط¯ظٹظ† ط§ظ„ط°ظٹظ† ط³ظٹطھظ„ظ‚ظˆظ† ظ‡ط°ط§ ط§ظ„ط·ظ„ط¨.</Text>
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
                                {invited ? 'ظ…ط¯ط¹ظˆ ط¨ط§ظ„ظپط¹ظ„' : selected ? 'ظ…ط­ط¯ط¯ ظ„ظ„ط¥ط±ط³ط§ظ„' : supplier.countryCode}
                              </Text>
                            </MotionPressable>
                          );
                        })}
                        {suppliers.length === 0 ? <Text style={styles.emptyDetail}>ظ„ط§ ظٹظˆط¬ط¯ ظ…ظˆط±ط¯ظˆظ† ظ…طھط§ط­ظˆظ† ظ„ظ„ط¯ط¹ظˆط©.</Text> : null}
                      </View>
                      <MotionPressable
                        accessibilityRole="button"
                        disabled={invite.isPending || selectedSuppliers.length === 0}
                        onPress={() => { void sendInvitations(); }}
                        style={[styles.inviteButton, invite.isPending && styles.inviteButtonDisabled]}
                      >
                        <Text style={styles.inviteButtonText}>{invite.isPending ? 'ط¬ط§ط±ظچ ط§ظ„ط¥ط±ط³ط§ظ„â€¦' : 'ط¥ط±ط³ط§ظ„ ط§ظ„ط¯ط¹ظˆط§طھ ط§ظ„ظ…ط­ط¯ط¯ط©'}</Text>
                      </MotionPressable>
                      {inviteMessage ? <FeedbackBanner text={inviteMessage} tone="success" /> : null}
                    </>
                  ) : (
                    <Text style={styles.cardHint}>طھط¸ظ‡ط± ط£ط¯ظˆط§طھ ط§ظ„ط¯ط¹ظˆط© ط¨ط¹ط¯ ظ†ط´ط± ط§ظ„ط·ظ„ط¨ ظˆظ„ظ„ظ…ط³طھط®ط¯ظ…ظٹظ† ط§ظ„ط°ظٹظ† ظٹظ…ظ„ظƒظˆظ† طµظ„ط§ط­ظٹط© ط§ظ„ط¯ط¹ظˆط©.</Text>
                  )}

                  <Text style={styles.invitationsTitle}>ط§ظ„ط¯ط¹ظˆط§طھ ط§ظ„ظ…ط³ط¬ظ„ط©</Text>
                  {invitations.length > 0 ? invitations.map((invitation) => (
                    <View key={invitation.id} style={styles.invitationRow}>
                      <View style={styles.invitationCopy}>
                        <Text style={styles.invitationName}>
                          {invitation.supplierOrg?.displayName ?? invitation.supplierOrgId}
                        </Text>
                        <Text style={styles.invitationDate}>ط£ظڈط±ط³ظ„طھ ظپظٹ {formatDate(invitation.sentAt)}</Text>
                      </View>
                      <View style={styles.invitationStatus}>
                        <Text style={styles.invitationStatusText}>
                          {invitationLabels[invitation.status] ?? invitation.status}
                        </Text>
                      </View>
                    </View>
                  )) : <Text style={styles.emptyDetail}>ظ„ظ… طھظڈط±ط³ظ„ ط£ظٹ ط¯ط¹ظˆط§طھ ط¹ظ„ظ‰ ظ‡ط°ط§ ط§ظ„ط·ظ„ط¨ ط¨ط¹ط¯.</Text>}
                </View>

                <View style={styles.card}>
                  <Text style={styles.sectionTitle}>ظ…ط³ط§ط± ط§ظ„طھظˆط±ظٹط¯</Text>
                  <View style={styles.timeline}>
                    <TimelineStep title="طھظ… ط¥ظ†ط´ط§ط، ط§ظ„ط·ظ„ط¨" note={`ط£ظ†ط´ط¦ ظپظٹ ${formatDate(rfq.createdAt)}`} done />
                    <TimelineStep
                      title="ظ†ط´ط± ط§ظ„ط·ظ„ط¨ ظˆط§ط³طھظ‚ط¨ط§ظ„ ط§ظ„ط¹ط±ظˆط¶"
                      note={rfq.publishedAt ? `ظ†ظڈط´ط± ظپظٹ ${formatDate(rfq.publishedAt)}` : 'ظ„ظ… ظٹظڈظ†ط´ط± ط¨ط¹ط¯'}
                      done={rfq.status !== 'DRAFT'}
                      active={rfq.status === 'PUBLISHED'}
                    />
                    <TimelineStep
                      title="طھط±ط³ظٹط© ط§ظ„ط¹ط±ط¶ ظˆط§ظ„طھظ†ظپظٹط°"
                      note={awardedPoId || rfq.status === 'CLOSED' ? 'طھظ…طھ ط§ظ„طھط±ط³ظٹط© ظˆط¥ظ†ط´ط§ط، ط£ظ…ط± ط§ظ„طھظˆط±ظٹط¯' : 'ط¨ط§ظ†طھط¸ط§ط± ط§ط®طھظٹط§ط± ط£ط­ط¯ ط§ظ„ط¹ط±ظˆط¶'}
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

function StatusPill({ label, tone }: { label: string; tone: 'green' | 'amber' | 'blue' | 'muted' }) {
  const stylesMap = {
    green: { bg: '#E6F0EB', text: colors.green },
    amber: { bg: '#F8E9D7', text: '#8E5B1D' },
    blue: { bg: '#E8F1F5', text: '#356477' },
    muted: { bg: '#F1F2EF', text: colors.muted },
  };
  const palette = stylesMap[tone];
  return (
    <View style={[styles.pill, { backgroundColor: palette.bg }]}>
      <Text style={[styles.pillText, { color: palette.text }]}>{label}</Text>
    </View>
  );
}

function QuickFact({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.quickFact}>
      <Text style={styles.quickFactLabel}>{label}</Text>
      <Text style={styles.quickFactValue}>{value}</Text>
    </View>
  );
}

function TimelineStep({ title, note, done, active }: { title: string; note: string; done?: boolean; active?: boolean }) {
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

const styles = StyleSheet.create({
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
  quickFact: { minWidth: 120, paddingVertical: 10, paddingHorizontal: 12, borderRadius: 9, backgroundColor: '#F3F4F0', borderWidth: 1, borderColor: '#EAEDE7' },
  quickFactLabel: { color: colors.muted, fontSize: 9, textAlign: 'right', writingDirection: 'rtl' },
  quickFactValue: { color: colors.ink, fontSize: 12, fontWeight: '800', marginTop: 6, textAlign: 'right', writingDirection: 'rtl' },
  actionButton: { marginTop: 16, minHeight: 42, backgroundColor: colors.greenDark, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  actionButtonText: { color: '#FFFFFF', fontSize: 11, fontWeight: '800', writingDirection: 'rtl' },
  secondaryAction: { marginTop: 10, minHeight: 40, borderWidth: 1, borderColor: colors.line, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  secondaryActionText: { color: colors.inkSoft, fontSize: 11, fontWeight: '800', writingDirection: 'rtl' },
  successBanner: { marginTop: 12, minHeight: 44, backgroundColor: colors.greenLight, borderRadius: 8, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 },
  successBannerText: { color: colors.greenDark, fontSize: 11, fontWeight: '800', textAlign: 'center', writingDirection: 'rtl' },
  error: { color: colors.red, fontSize: 11, marginTop: 12, textAlign: 'right', writingDirection: 'rtl' },
  grid: { marginTop: 18, gap: 18 },
  card: { backgroundColor: colors.paper, borderWidth: 1, borderColor: colors.line, borderRadius: 12, padding: 16 },
  sectionTitle: { fontSize: 16, fontWeight: '900', color: colors.ink, textAlign: 'right', writingDirection: 'rtl' },
  detailRow: { flexDirection: 'row-reverse', flexWrap: 'wrap', justifyContent: 'space-between', gap: 12, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#EEF0EC' },
  detailLabel: { flex: 1, minWidth: 100, fontSize: 11, color: colors.muted, textAlign: 'right', writingDirection: 'rtl' },
  detailValue: { flex: 1.3, minWidth: 140, fontSize: 11, fontWeight: '700', color: colors.ink, textAlign: 'right', writingDirection: 'rtl' },
  emptyDetail: { color: colors.muted, fontSize: 11, marginTop: 12, textAlign: 'right', writingDirection: 'rtl' },
  timeline: { marginTop: 18 },
  timelineRow: { flexDirection: 'row-reverse', alignItems: 'flex-start', gap: 12 },
  timelineRail: { width: 18, alignItems: 'center' },
  timelineDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: '#CFD7D1' },
  timelineDotDone: { backgroundColor: colors.green },
  timelineDotActive: { backgroundColor: colors.amber },
  timelineCopy: { flex: 1, paddingBottom: 16 },
  timelineTitle: { color: colors.ink, fontSize: 12, fontWeight: '800', textAlign: 'right', writingDirection: 'rtl' },
  timelineNote: { color: colors.muted, fontSize: 10, marginTop: 6, lineHeight: 18, textAlign: 'right', writingDirection: 'rtl' },
  offerList: { marginTop: 18, gap: 12 },
  offerItem: { backgroundColor: '#F9FAF7', borderWidth: 1, borderColor: colors.line, borderRadius: 10, padding: 12 },
  offerHeader: { flexDirection: 'row-reverse', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 },
  offerHeaderText: { flex: 1, minWidth: 0, alignItems: 'flex-end' },
  offerSupplier: { color: colors.ink, fontSize: 12, fontWeight: '800', textAlign: 'right', writingDirection: 'rtl' },
  offerMeta: { color: colors.muted, fontSize: 9, marginTop: 5, textAlign: 'right', writingDirection: 'rtl' },
  offerTotal: { color: colors.greenDark, fontSize: 14, fontWeight: '900', textAlign: 'right', writingDirection: 'rtl' },
  offerNotes: { color: colors.muted, fontSize: 10, marginTop: 10, textAlign: 'right', writingDirection: 'rtl' },
  offerFooter: { marginTop: 12, flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  offerBadge: { minHeight: 26, paddingHorizontal: 8, borderRadius: 6, backgroundColor: '#EAEFEA', justifyContent: 'center' },
  offerBadgeText: { color: colors.muted, fontSize: 9, fontWeight: '800', writingDirection: 'rtl' },
  awardButton: { minHeight: 34, paddingHorizontal: 12, borderRadius: 7, backgroundColor: colors.greenDark, justifyContent: 'center' },
  awardButtonText: { color: '#FFFFFF', fontSize: 10, fontWeight: '800', writingDirection: 'rtl' },
  pill: { minHeight: 28, paddingHorizontal: 10, borderRadius: 8, justifyContent: 'center' },
  pillText: { fontSize: 9, fontWeight: '800', writingDirection: 'rtl' },
  editButton: { alignSelf: 'flex-end', marginTop: 12, minHeight: 36, paddingHorizontal: 12, borderRadius: 7, backgroundColor: colors.goldLight, alignItems: 'center', justifyContent: 'center' },
  editButtonText: { color: colors.goldDeep, fontSize: 10, fontWeight: '800', writingDirection: 'rtl' },
  cardHint: { color: colors.muted, fontSize: 10, textAlign: 'right', writingDirection: 'rtl', marginTop: 10, lineHeight: 18 },
  supplierOptions: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 8, marginTop: 14 },
  supplierOption: { minWidth: 130, flexGrow: 1, backgroundColor: '#F8F9F6', borderWidth: 1, borderColor: colors.line, borderRadius: 8, padding: 10 },
  supplierOptionSelected: { backgroundColor: colors.greenLight, borderColor: colors.green },
  supplierOptionInvited: { opacity: 0.6 },
  supplierOptionName: { color: colors.ink, fontSize: 11, fontWeight: '800', textAlign: 'right', writingDirection: 'rtl' },
  supplierOptionNameSelected: { color: colors.greenDark },
  supplierOptionMeta: { color: colors.muted, fontSize: 8, textAlign: 'right', writingDirection: 'rtl', marginTop: 5 },
  inviteButton: { marginTop: 14, minHeight: 40, borderRadius: 8, backgroundColor: colors.greenDark, alignItems: 'center', justifyContent: 'center' },
  inviteButtonDisabled: { opacity: 0.5 },
  inviteButtonText: { color: '#FFFFFF', fontSize: 11, fontWeight: '800', writingDirection: 'rtl' },
  inviteSuccess: { color: colors.greenDark, fontSize: 10, fontWeight: '800', textAlign: 'right', writingDirection: 'rtl', marginTop: 10 },
  invitationsTitle: { color: colors.ink, fontSize: 12, fontWeight: '900', textAlign: 'right', writingDirection: 'rtl', marginTop: 20, marginBottom: 10 },
  invitationRow: { flexDirection: 'row-reverse', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8, paddingVertical: 9, borderBottomWidth: 1, borderBottomColor: '#EEF0EC' },
  invitationCopy: { flex: 1, minWidth: 120, alignItems: 'flex-end' },
  invitationName: { color: colors.ink, fontSize: 11, fontWeight: '800', textAlign: 'right', writingDirection: 'rtl' },
  invitationDate: { color: colors.muted, fontSize: 8, textAlign: 'right', writingDirection: 'rtl', marginTop: 5 },
  invitationStatus: { backgroundColor: colors.greenLight, borderRadius: 6, paddingHorizontal: 8, paddingVertical: 5 },
  invitationStatusText: { color: colors.greenDark, fontSize: 8, fontWeight: '800', writingDirection: 'rtl' },
});
