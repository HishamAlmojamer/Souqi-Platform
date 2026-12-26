import { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from '@/components/b2b/rn';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppHeader } from '@/components/b2b/AppHeader';
import { Badge, Button, Card, Input, useToast } from '@/components/b2b/ui';
import { radii, spacing, type ThemeColors } from '@/components/b2b/palette';
import { fonts } from '@/components/b2b/typography';
import { useApiMutation, useApiQuery } from '@/data/api';
import {
  statusTone,
  type AdminVerificationItem,
  type VerificationStatus,
} from '@/data/verification';
import { useLanguage } from '@/state/LanguageContext';
import { useTheme } from '@/state/ThemeContext';

type VerificationsPayload = { total: number; verifications: AdminVerificationItem[] };

const FILTERS: readonly (VerificationStatus | 'ALL')[] = [
  'SUBMITTED',
  'IN_REVIEW',
  'APPROVED',
  'REJECTED',
  'ALL',
];

export default function AdminVerificationsScreen() {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const { t, isRTL, language, tr } = useLanguage();
  const { show } = useToast();

  const [filter, setFilter] = useState<VerificationStatus | 'ALL'>('SUBMITTED');
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const decide = useApiMutation<{ verification: AdminVerificationItem }>();

  const query = useApiQuery<VerificationsPayload>(
    filter === 'ALL' ? '/api/admin/verifications' : `/api/admin/verifications?status=${filter}`,
    15_000,
  );
  const items = query.data?.verifications ?? [];

  const label = (ar: string, en: string) => (isRTL ? ar : language === 'en' ? en : tr(ar));

  const makeDecision = async (item: AdminVerificationItem, status: VerificationStatus) => {
    setBusyId(item.id);
    try {
      await decide.mutateAsync({
        path: `/api/admin/verifications/${item.id}`,
        method: 'PATCH',
        body: JSON.stringify({ status, decisionNotes: notes[item.id]?.trim() || null }),
      });
      show(t('verification.submitted'), 'success');
      await query.refetch();
    } catch (error) {
      show(error instanceof Error ? error.message : t('verification.error'), 'danger');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <AppHeader active="admin" />
      <View style={styles.container}>
        <Text style={styles.title}>{t('admin.verificationTitle')}</Text>
        <Text style={styles.subtitle}>{t('admin.verificationHint')}</Text>

        <View style={styles.filters}>
          {FILTERS.map((status) => (
            <Button
              key={status}
              compact
              variant={filter === status ? 'primary' : 'secondary'}
              label={status === 'ALL' ? t('verification.status.ALL', 'الكل') : t(`verification.status.${status}`)}
              onPress={() => setFilter(status)}
            />
          ))}
        </View>

        {query.isLoading ? <Text style={styles.subtitle}>…</Text> : null}
        {query.isError ? (
          <Card>
            <Text style={styles.bodyText}>{query.error?.message ?? t('verification.error')}</Text>
            <Button label={t('verification.retry')} onPress={() => void query.refetch()} />
          </Card>
        ) : null}
        {!query.isLoading && items.length === 0 ? (
          <Card>
            <Text style={styles.bodyText}>{t('admin.noVerifications')}</Text>
          </Card>
        ) : null}

        {items.map((item) => {
          const open = Boolean(expanded[item.id]);
          const busy = busyId === item.id;
          return (
            <Card key={item.id} style={styles.card}>
              <View style={styles.row}>
                <View style={styles.info}>
                  <Text style={styles.orgName}>
                    {item.organization.displayName || item.organization.legalName || item.account.companyName}
                  </Text>
                  <Text style={styles.meta}>
                    {label(item.schema?.labelAr ?? item.kind, item.schema?.labelEn ?? item.kind)} ·{' '}
                    {item.account.fullName} · {item.account.email}
                  </Text>
                  <Text style={styles.meta}>
                    {t('verification.completeness')}: {item.completeness}% ·{' '}
                    {item.documents.length} {t('verification.documentsTitle')}
                  </Text>
                </View>
                <Badge label={t(`verification.status.${item.status}`, item.status)} tone={statusTone(item.status)} />
              </View>

              <View style={styles.row}>
                <Button
                  compact
                  variant="ghost"
                  label={open ? t('verification.back') : t('admin.review')}
                  onPress={() => setExpanded((current) => ({ ...current, [item.id]: !open }))}
                />
                <Button
                  compact
                  variant="secondary"
                  label={t('admin.markReview')}
                  disabled={busy}
                  onPress={() => void makeDecision(item, 'IN_REVIEW')}
                />
              </View>

              {open ? (
                <View style={styles.details}>
                  <Text style={styles.sectionTitle}>{t('verification.documentsTitle')}</Text>
                  {item.documents.length === 0 ? <Text style={styles.bodyText}>{t('verification.notUploaded')}</Text> : null}
                  {item.documents.map((doc) => (
                    <Text key={doc.id} style={styles.meta}>
                      • {label(
                        item.schema?.documents.find((spec) => spec.kind === doc.kind)?.labelAr ?? doc.kind,
                        item.schema?.documents.find((spec) => spec.kind === doc.kind)?.labelEn ?? doc.kind,
                      )} — {doc.title} ({doc.status})
                    </Text>
                  ))}

                  <Text style={styles.sectionTitle}>{t('verification.summary')}</Text>
                  {Object.entries(item.data ?? {})
                    .filter(([, value]) => value !== undefined && value !== '')
                    .slice(0, 30)
                    .map(([key, value]) => (
                      <Text key={key} style={styles.meta}>
                        {key}: {Array.isArray(value) ? value.join(', ') : String(value)}
                      </Text>
                    ))}

                  {item.decisionNotes ? (
                    <Text style={styles.notes}>{t('verification.decisionNotes')}: {item.decisionNotes}</Text>
                  ) : null}
                </View>
              ) : null}

              <Input
                label={t('admin.notes')}
                placeholder={t('admin.notesPlaceholder')}
                value={notes[item.id] ?? ''}
                onChangeText={(text) => setNotes((current) => ({ ...current, [item.id]: text }))}
                multiline
                numberOfLines={2}
                textAlign="right"
              />

              <View style={styles.decisionRow}>
                <Button compact variant="primary" label={t('admin.approve')} disabled={busy} onPress={() => void makeDecision(item, 'APPROVED')} />
                <Button compact variant="danger" label={t('admin.reject')} disabled={busy} onPress={() => void makeDecision(item, 'REJECTED')} />
                <Button compact variant="ghost" label={t('admin.suspend')} disabled={busy} onPress={() => void makeDecision(item, 'SUSPENDED')} />
              </View>
            </Card>
          );
        })}
      </View>
    </SafeAreaView>
  );
}

function makeStyles(colors: ThemeColors) {
  return StyleSheet.create({
    safe: { flex: 1, backgroundColor: colors.pageBg },
    container: { flex: 1, padding: spacing.lg, gap: spacing.md, maxWidth: 960, width: '100%', alignSelf: 'center' },
    title: { fontFamily: fonts.bold, fontSize: 20, color: colors.textHeading, writingDirection: 'rtl' },
    subtitle: { fontFamily: fonts.regular, fontSize: 12, color: colors.textSecondary, writingDirection: 'rtl' },
    bodyText: { fontFamily: fonts.regular, fontSize: 12, color: colors.textSecondary, writingDirection: 'rtl' },
    filters: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: spacing.xs },
    card: { gap: spacing.sm },
    row: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm, flexWrap: 'wrap' },
    info: { flex: 1, gap: 4, minWidth: 220 },
    orgName: { fontFamily: fonts.bold, fontSize: 15, color: colors.textHeading, writingDirection: 'rtl' },
    meta: { fontFamily: fonts.regular, fontSize: 11, color: colors.textSecondary, writingDirection: 'rtl' },
    details: { gap: 4, padding: spacing.sm, borderRadius: radii.md, backgroundColor: colors.surfaceAlt ?? colors.cardBg },
    sectionTitle: { fontFamily: fonts.semiBold, fontSize: 13, color: colors.textHeading, writingDirection: 'rtl' },
    notes: { fontFamily: fonts.regular, fontSize: 12, color: colors.danger ?? colors.text, writingDirection: 'rtl' },
    decisionRow: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: spacing.xs },
  });
}
