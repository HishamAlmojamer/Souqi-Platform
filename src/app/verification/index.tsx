import { useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from '@/components/b2b/rn';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppHeader } from '@/components/b2b/AppHeader';
import { useResponsive } from '@/components/b2b/responsive';
import { Badge, Button, Card, Input, useToast } from '@/components/b2b/ui';
import { radii, spacing, type ThemeColors } from '@/components/b2b/palette';
import { fonts } from '@/components/b2b/typography';
import { pickUploadFile } from '@/data/uploads';
import { useApiMutation, useApiQuery } from '@/data/api';
import {
  chunkFields,
  isEditableStatus,
  statusTone,
  VERIFICATION_MIME_TYPES,
  type AccountVerification,
  type VerificationField,
  type VerificationFormData,
  type VerificationPayload,
  type VerificationValue,
} from '@/data/verification';
import { homeDestination, safeDestination } from '@/data/navigation';
import { useAuth } from '@/state/AuthContext';
import { useLanguage } from '@/state/LanguageContext';
import { useTheme } from '@/state/ThemeContext';

type VerificationResponse = { verification: AccountVerification; missingDocuments?: string[] };

function toDisplayValue(value: VerificationValue | undefined): string {
  if (value === undefined || value === null) return '';
  if (Array.isArray(value)) return value.join(', ');
  return String(value);
}

function initialForm(payload: VerificationPayload, account: ReturnType<typeof useAuth>['account']): VerificationFormData {
  const verification = payload.verification;
  return {
    legalName: verification?.data?.legalName ?? payload.organization?.legalName ?? account?.companyName ?? '',
    countryCode: verification?.data?.countryCode ?? payload.organization?.countryCode ?? 'SA',
    city: verification?.data?.city ?? account?.city ?? '',
    address: verification?.data?.address ?? account?.location ?? '',
    contactPersonName: verification?.data?.contactPersonName ?? account?.fullName ?? '',
    contactPhone: verification?.data?.contactPhone ?? account?.phone ?? '',
    ...(verification?.data ?? {}),
  };
}

export default function VerificationScreen() {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const { t } = useLanguage();
  const query = useApiQuery<VerificationPayload>('/api/verification', 10_000);

  if (query.isLoading) {
    return (
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <AppHeader />
        <View style={styles.centered}>
          <ActivityIndicator color={colors.accent} />
        </View>
      </SafeAreaView>
    );
  }

  if (query.isError || !query.data?.schema) {
    return (
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <AppHeader />
        <View style={styles.container}>
          <Card>
            <Text style={styles.title}>{t('verification.title')}</Text>
            <Text style={styles.bodyText}>{query.error?.message ?? t('verification.error')}</Text>
            <View style={styles.actions}>
              <Button label={t('verification.retry')} onPress={() => void query.refetch()} />
            </View>
          </Card>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <VerificationFlow
      key={`${query.data.kind}:${query.data.verification?.id ?? 'new'}`}
      payload={query.data}
    />
  );
}

function VerificationFlow({ payload }: { payload: VerificationPayload }) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const router = useRouter();
  const { account, apiFetch, permissions, isPlatformAdmin } = useAuth();
  const { t, isRTL, language, tr } = useLanguage();
  const { isCompact } = useResponsive();
  const { show } = useToast();

  const query = useApiQuery<VerificationPayload>('/api/verification', 10_000);
  const saveDraft = useApiMutation<VerificationResponse>();
  const submit = useApiMutation<VerificationResponse>();
  const addDocument = useApiMutation<{ verification: AccountVerification | null }>();
  const removeDocument = useApiMutation<{ verification: AccountVerification | null }>();

  const schema = payload.schema ?? payload.verification?.schema;
  const verification = payload.verification ?? null;
  const organizationId = payload.organization?.id ?? verification?.organizationId ?? '';
  const editable = isEditableStatus(verification?.status);

  const [form, setForm] = useState<VerificationFormData>(() => initialForm(payload, account));
  const [step, setStep] = useState(0);
  const [declaration, setDeclaration] = useState(
    () => verification?.data?.declarationAccepted === true,
  );
  const [busy, setBusy] = useState(false);
  const [localError, setLocalError] = useState('');

  const label = useCallback(
    (ar: string, en: string) => (isRTL ? ar : language === 'en' ? en : tr(ar)),
    [isRTL, language, tr],
  );

  const fieldPages = useMemo(
    () => chunkFields(schema?.fields ?? [], isCompact ? 4 : 6),
    [schema, isCompact],
  );
  const totalSteps = fieldPages.length + 1;
  const docStep = fieldPages.length;

  const setValue = (key: string, value: VerificationValue | undefined) => {
    setForm((current) => ({ ...current, [key]: value }));
  };

  const runAction = async (action: () => Promise<void>) => {
    setLocalError('');
    setBusy(true);
    try {
      await action();
    } catch (error) {
      const message = error instanceof Error ? error.message : t('verification.error');
      setLocalError(message);
      show(message, 'danger');
    } finally {
      setBusy(false);
    }
  };

  const saveDraftNow = async () => {
    if (!organizationId) return;
    const response = await saveDraft.mutateAsync({
      path: '/api/verification/draft',
      method: 'PUT',
      body: JSON.stringify({ organizationId, data: form }),
    });
    show(t('verification.draftSaved'), 'success');
    await query.refetch();
    return response;
  };

  const handleNext = () => {
    if (step < docStep) {
      setStep((current) => Math.min(current + 1, docStep));
      return;
    }
    void runAction(async () => {
      if (!organizationId) throw new Error(t('verification.noOrganization'));
      if (payload?.requireDocuments && !payload.storageConfigured) {
        throw new Error(t('verification.storageUnavailable'));
      }
      const response = await submit.mutateAsync({
        path: '/api/verification/submit',
        method: 'POST',
        body: JSON.stringify({
          organizationId,
          data: { ...form, declarationAccepted: declaration },
        }),
      });
      const missing = response.missingDocuments ?? [];
      show(
        missing.length > 0
          ? `${t('verification.submitted')} · ${t('verification.missingDocs')}: ${missing.join(', ')}`
          : t('verification.submitted'),
        'success',
      );
      await query.refetch();
      router.replace(safeDestination('/dashboard', homeDestination({
        accountType: account?.accountType,
        isPlatformAdmin,
        permissions,
      })) as any);
    });
  };

  const uploadDocument = (kind: string) =>
    runAction(async () => {
      if (!organizationId) throw new Error(t('verification.noOrganization'));
      if (!payload?.storageConfigured) throw new Error(t('verification.storageUnavailable'));
      const candidate = await pickUploadFile({ allowedMimeTypes: VERIFICATION_MIME_TYPES });
      if (!candidate) return;
      const presign = await apiFetch<{
        upload: { objectKey: string; uploadUrl: string; method: string; headers: Record<string, string> };
        storage: string;
      }>('/api/uploads/presign', {
        method: 'POST',
        body: JSON.stringify({
          organizationId,
          purpose: 'account-verification',
          fileName: candidate.name,
          mimeType: candidate.mimeType,
          sizeBytes: candidate.sizeBytes,
        }),
      });
      if (presign.storage !== 'local' && presign.upload.uploadUrl) {
        await candidate.upload(presign.upload.uploadUrl, presign.upload.method, presign.upload.headers);
      }
      await addDocument.mutateAsync({
        path: '/api/verification/documents',
        method: 'POST',
        body: JSON.stringify({
          organizationId,
          kind,
          title: candidate.name,
          objectKey: presign.upload.objectKey,
          checksum: candidate.checksum,
          mimeType: candidate.mimeType,
          sizeBytes: candidate.sizeBytes,
        }),
      });
      await query.refetch();
      show(t('verification.documentUploaded'), 'success');
    });

  if (!schema) return null;

  const status = verification?.status ?? 'UNVERIFIED';
  const completeness = verification?.completeness ?? 0;
  const documents = verification?.documents ?? [];

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <AppHeader />
      <View style={styles.container}>
        <View style={styles.headerRow}>
          <View style={styles.headerText}>
            <Text style={styles.title}>{t('verification.title')}</Text>
            <Text style={styles.subtitle}>
              {label(schema.labelAr, schema.labelEn)} · {t('verification.subtitle')}
            </Text>
          </View>
          <Badge label={t(`verification.status.${status}`, status)} tone={statusTone(status)} />
        </View>

        <Card style={styles.progressCard}>
          <View style={styles.progressRow}>
            <Text style={styles.metricLabel}>{t('verification.completeness')}</Text>
            <Text style={styles.metricValue}>{completeness}%</Text>
          </View>
          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, { width: `${Math.min(100, Math.max(0, completeness))}%` }]} />
          </View>
          {verification?.decisionNotes ? (
            <View style={styles.notesBox}>
              <Text style={styles.notesTitle}>{t('verification.decisionNotes')}</Text>
              <Text style={styles.notesText}>{verification.decisionNotes}</Text>
            </View>
          ) : null}
          {status === 'SUBMITTED' || status === 'IN_REVIEW' ? (
            <Text style={styles.infoText}>{t('verification.pendingReview')}</Text>
          ) : null}
          {status === 'APPROVED' ? (
            <Text style={styles.infoText}>{t('verification.approved')}</Text>
          ) : null}
        </Card>

        {editable ? (
          <>
            <View style={styles.stepTabs}>
              {Array.from({ length: totalSteps }, (_, index) => (
                <View
                  key={index}
                  style={[styles.stepSegment, index <= step && styles.stepSegmentActive]}
                />
              ))}
            </View>
            <Text style={styles.stepLabel}>
              {step < docStep
                ? `${t('verification.step')} ${step + 1} / ${totalSteps}`
                : t('verification.documentsStep')}
            </Text>

            <Card style={styles.formCard}>
              {step < docStep
                ? (fieldPages[step] ?? []).map((field) => (
                    <VerificationFieldControl
                      key={field.key}
                      field={field}
                      value={form[field.key]}
                      onChange={(value) => setValue(field.key, value)}
                      label={label}
                      t={t}
                    />
                  ))
                : (
                  <>
                    <Text style={styles.sectionTitle}>{t('verification.documentsTitle')}</Text>
                    <Text style={styles.bodyText}>{t('verification.documentsHint')}</Text>
                    {schema.documents.map((doc) => {
                      const uploaded = documents.find((item) => item.kind === doc.kind);
                      return (
                        <View key={doc.kind} style={styles.documentRow}>
                          <View style={styles.documentInfo}>
                            <Text style={styles.documentName}>
                              {label(doc.labelAr, doc.labelEn)}
                              {doc.required ? ' *' : ''}
                            </Text>
                            <Text style={styles.documentStatus}>
                              {uploaded ? uploaded.title : t('verification.notUploaded')}
                            </Text>
                          </View>
                          {uploaded ? (
                            <Button
                              compact
                              variant="ghost"
                              label={t('verification.remove')}
                              disabled={busy}
                              onPress={() =>
                                void runAction(async () => {
                                  await removeDocument.mutateAsync({
                                    path: `/api/verification/documents/${uploaded.id}`,
                                    method: 'DELETE',
                                  });
                                  await query.refetch();
                                })
                              }
                            />
                          ) : (
                            <Button
                              compact
                              variant={payload.storageConfigured ? 'secondary' : 'ghost'}
                              label={t('verification.upload')}
                              disabled={busy || !payload.storageConfigured}
                              onPress={() => void uploadDocument(doc.kind)}
                            />
                          )}
                        </View>
                      );
                    })}
                    {!payload.storageConfigured ? (
                      <Text style={styles.warningText}>{t('verification.storageUnavailable')}</Text>
                    ) : null}
                    <View style={styles.declarationRow}>
                      <Button
                        compact
                        variant={declaration ? 'primary' : 'secondary'}
                        label={declaration ? '✓' : ''}
                        onPress={() => setDeclaration((current) => !current)}
                      />
                      <Text style={styles.declarationText}>{t('verification.declaration')}</Text>
                    </View>
                  </>
                )}
              {localError ? <Text accessibilityRole="alert" style={styles.errorText}>{localError}</Text> : null}
            </Card>

            <View style={styles.actions}>
              {step > 0 ? (
                <Button label={t('verification.back')} variant="ghost" onPress={() => setStep((s) => s - 1)} disabled={busy} />
              ) : <View />}
              <View style={styles.actionGroup}>
                {editable && verification?.status !== 'UNVERIFIED' ? (
                  <Button
                    label={t('verification.saveDraft')}
                    variant="secondary"
                    disabled={busy}
                    onPress={() => void runAction(async () => { await saveDraftNow(); })}
                  />
                ) : null}
                <Button
                  label={step < docStep ? t('verification.next') : t('verification.submit')}
                  onPress={handleNext}
                  disabled={busy}
                  loading={busy}
                />
              </View>
            </View>
          </>
        ) : (
          <Card style={styles.formCard}>
            <Text style={styles.sectionTitle}>{t('verification.summary')}</Text>
            {schema.fields
              .filter((field) => form[field.key] !== undefined && form[field.key] !== '')
              .slice(0, 24)
              .map((field) => (
                <View key={field.key} style={styles.summaryRow}>
                  <Text style={styles.summaryLabel}>{label(field.labelAr, field.labelEn)}</Text>
                  <Text style={styles.summaryValue}>{toDisplayValue(form[field.key])}</Text>
                </View>
              ))}
            <Text style={styles.sectionTitle}>{t('verification.documentsTitle')}</Text>
            {documents.length === 0 ? (
              <Text style={styles.bodyText}>{t('verification.notUploaded')}</Text>
            ) : documents.map((doc) => (
              <View key={doc.id} style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>
                  {label(
                    schema.documents.find((item) => item.kind === doc.kind)?.labelAr ?? doc.kind,
                    schema.documents.find((item) => item.kind === doc.kind)?.labelEn ?? doc.kind,
                  )}
                </Text>
                <Text style={styles.summaryValue}>{doc.title} · {doc.status}</Text>
              </View>
            ))}
          </Card>
        )}
      </View>
    </SafeAreaView>
  );
}

function VerificationFieldControl({
  field,
  value,
  onChange,
  label,
  t,
}: {
  field: VerificationField;
  value: VerificationValue | undefined;
  onChange: (value: VerificationValue | undefined) => void;
  label: (ar: string, en: string) => string;
  t: (key: string, fallback?: string) => string;
}) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const title = label(field.labelAr, field.labelEn);
  const placeholder = field.placeholderAr ? label(field.placeholderAr, field.placeholderEn ?? '') : undefined;

  if (field.type === 'boolean') {
    const checked = value === true;
    return (
      <View style={styles.booleanRow}>
        <Text style={styles.fieldLabel}>{title}</Text>
        <Button
          compact
          variant={checked ? 'primary' : 'secondary'}
          label={checked ? t('verification.yes') : t('verification.no')}
          onPress={() => onChange(!checked)}
        />
      </View>
    );
  }

  if (field.type === 'select' || field.type === 'multiselect') {
    const options = field.options ?? [];
    const selected = Array.isArray(value) ? value : value ? [String(value)] : [];
    return (
      <View style={styles.choiceField}>
        <Text style={styles.fieldLabel}>{title}{field.required ? ' *' : ''}</Text>
        <View style={styles.choiceWrap}>
          {options.map((option) => {
            const active = selected.includes(option.value);
            return (
              <Button
                key={option.value}
                compact
                variant={active ? 'primary' : 'secondary'}
                label={label(option.labelAr, option.labelEn)}
                onPress={() => {
                  if (field.type === 'select') {
                    onChange(option.value);
                  } else {
                    onChange(active ? selected.filter((item) => item !== option.value) : [...selected, option.value]);
                  }
                }}
              />
            );
          })}
        </View>
      </View>
    );
  }

  return (
    <Input
      label={title}
      required={field.required}
      placeholder={placeholder}
      value={typeof value === 'string' || typeof value === 'number' ? String(value) : ''}
      onChangeText={(text) =>
        onChange(field.type === 'number' ? (text.trim() ? Number(text) : undefined) : text)
      }
      keyboardType={field.type === 'number' ? 'numeric' : 'default'}
      multiline={field.type === 'textarea'}
      numberOfLines={field.type === 'textarea' ? 3 : 1}
      maxLength={field.maxLength}
      textAlign="right"
    />
  );
}

function makeStyles(colors: ThemeColors) {
  return StyleSheet.create({
    safe: { flex: 1, backgroundColor: colors.pageBg },
    container: { flex: 1, padding: spacing.lg, gap: spacing.md, maxWidth: 860, width: '100%', alignSelf: 'center' },
    centered: { flex: 1, alignItems: 'center', justifyContent: 'center' },
    headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
    headerText: { flex: 1, gap: 4 },
    title: { fontFamily: fonts.bold, fontSize: 20, color: colors.textHeading, writingDirection: 'rtl' },
    subtitle: { fontFamily: fonts.regular, fontSize: 12, color: colors.textSecondary, writingDirection: 'rtl' },
    progressCard: { gap: spacing.sm },
    progressRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    metricLabel: { fontFamily: fonts.semiBold, fontSize: 13, color: colors.textHeading, writingDirection: 'rtl' },
    metricValue: { fontFamily: fonts.bold, fontSize: 15, color: colors.accent },
    progressTrack: { height: 6, borderRadius: radii.pill, backgroundColor: colors.border, overflow: 'hidden' },
    progressFill: { height: '100%', backgroundColor: colors.accent, borderRadius: radii.pill },
    notesBox: { padding: spacing.sm, borderRadius: radii.md, backgroundColor: colors.dangerBg, gap: 4 },
    notesTitle: { fontFamily: fonts.semiBold, fontSize: 12, color: colors.danger ?? colors.text, writingDirection: 'rtl' },
    notesText: { fontFamily: fonts.regular, fontSize: 12, color: colors.textSecondary, writingDirection: 'rtl' },
    infoText: { fontFamily: fonts.regular, fontSize: 12, color: colors.textSecondary, writingDirection: 'rtl' },
    warningText: { fontFamily: fonts.regular, fontSize: 12, color: colors.danger ?? colors.textMuted, writingDirection: 'rtl' },
    stepTabs: { flexDirection: 'row-reverse', gap: spacing.xs },
    stepSegment: { flex: 1, height: 4, borderRadius: radii.pill, backgroundColor: colors.border },
    stepSegmentActive: { backgroundColor: colors.accent },
    stepLabel: { fontFamily: fonts.semiBold, fontSize: 12, color: colors.textSecondary, writingDirection: 'rtl' },
    formCard: { gap: spacing.md },
    fieldLabel: { fontFamily: fonts.semiBold, fontSize: 13, color: colors.textHeading, writingDirection: 'rtl' },
    booleanRow: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
    choiceField: { gap: spacing.xs },
    choiceWrap: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: spacing.xs },
    sectionTitle: { fontFamily: fonts.bold, fontSize: 15, color: colors.textHeading, writingDirection: 'rtl' },
    bodyText: { fontFamily: fonts.regular, fontSize: 12, lineHeight: 20, color: colors.textSecondary, writingDirection: 'rtl' },
    documentRow: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm, paddingVertical: spacing.xs, borderBottomWidth: 1, borderBottomColor: colors.border },
    documentInfo: { flex: 1, gap: 2 },
    documentName: { fontFamily: fonts.semiBold, fontSize: 13, color: colors.textHeading, writingDirection: 'rtl' },
    documentStatus: { fontFamily: fonts.regular, fontSize: 11, color: colors.textMuted, writingDirection: 'rtl' },
    declarationRow: { flexDirection: 'row-reverse', alignItems: 'center', gap: spacing.sm, marginTop: spacing.sm },
    declarationText: { flex: 1, fontFamily: fonts.regular, fontSize: 12, color: colors.textSecondary, writingDirection: 'rtl' },
    summaryRow: { flexDirection: 'row-reverse', alignItems: 'flex-start', justifyContent: 'space-between', gap: spacing.sm, paddingVertical: 4, borderBottomWidth: 1, borderBottomColor: colors.border },
    summaryLabel: { flex: 1, fontFamily: fonts.semiBold, fontSize: 12, color: colors.textSecondary, writingDirection: 'rtl' },
    summaryValue: { flex: 1, fontFamily: fonts.regular, fontSize: 12, color: colors.textHeading, writingDirection: 'rtl' },
    actions: { flexDirection: 'row-reverse', justifyContent: 'space-between', gap: spacing.sm },
    actionGroup: { flexDirection: 'row-reverse', gap: spacing.sm, flexGrow: 1, justifyContent: 'flex-end' },
    errorText: { fontFamily: fonts.regular, fontSize: 12, color: colors.danger, writingDirection: 'rtl' },
  });
}
