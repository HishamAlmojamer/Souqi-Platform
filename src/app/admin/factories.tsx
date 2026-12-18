import { ScrollView, Text, View } from '@/components/b2b/rn';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ApiFeedback } from '@/components/b2b/ApiFeedback';
import { AppHeader } from '@/components/b2b/AppHeader';
import { StatusPill } from '@/components/b2b/StatusPill';
import { lifecycleStyles as s } from '@/components/b2b/lifecycleStyles';
import { MotionPressable, ScreenEntrance } from '@/components/b2b/motion';
import { formatDate, statusInfo, useApiMutation, useApiQuery, VERIFICATION_STATUS } from '@/data/api';
import { CERTIFICATE_STATUS, factoryCountryLabel, type ApiCertificate, type ApiFactoryVerification } from '@/data/factories';

type VerificationPayload = {
  verifications: (ApiFactoryVerification & {
    factory: {
      id: string;
      name: string;
      nameEn: string | null;
      slug: string;
      verificationStatus: string;
      organizationId: string;
      organization: { id: string; displayName: string; legalName: string; countryCode: string };
    };
  })[];
};

type CertificatesPayload = { certificates: ApiCertificate[] };

export default function AdminFactoriesScreen() {
  const verificationsQuery = useApiQuery<VerificationPayload>('/api/admin/factories/verifications', 10_000, 10_000);
  const certificatesQuery = useApiQuery<CertificatesPayload>('/api/certificates?status=PENDING&pageSize=100', 10_000, 10_000);
  const decideVerification = useApiMutation();
  const decideCertificate = useApiMutation();
  const verifications = verificationsQuery.data?.verifications ?? [];
  const certificates = certificatesQuery.data?.certificates ?? [];

  const updateVerification = async (verificationId: string, status: 'IN_REVIEW' | 'APPROVED' | 'REJECTED') => {
    try {
      await decideVerification.mutateAsync({
        path: `/api/admin/factories/verifications/${verificationId}`,
        method: 'PATCH',
        body: { status, decisionNotes: status === 'REJECTED' ? 'مرفوض بعد مراجعة الوثائق.' : 'تمت المراجعة من إدارة المنصة.' },
      });
    } catch {
      // handled by mutation error rendering
    }
  };

  const updateCertificate = async (certificateId: string, status: 'VERIFIED' | 'REJECTED') => {
    try {
      await decideCertificate.mutateAsync({
        path: `/api/admin/certificates/${certificateId}`,
        method: 'PATCH',
        body: { status, notes: status === 'VERIFIED' ? 'شهادة موثقة.' : 'شهادة مرفوضة.' },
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
              <Text style={s.kicker}>Factory verification queue</Text>
              <Text style={s.pageTitle}>توثيق المصانع والشهادات</Text>
              <Text style={s.pageSubtitle}>راجع ملفات المصانع المقدمة واعتمد الشهادات قبل ظهورها للمشترين.</Text>
            </View>
          </View>

          <Text style={s.panelTitle}>طلبات توثيق المصانع</Text>
          <ApiFeedback
            loading={verificationsQuery.isLoading}
            error={verificationsQuery.error ?? decideVerification.error}
            empty={!verificationsQuery.isLoading && verifications.length === 0}
            emptyTitle="لا توجد طلبات توثيق بانتظار المراجعة"
            emptyBody="ستظهر طلبات المصانع هنا بعد إرسالها من بوابة المورد."
            onRetry={() => { void verificationsQuery.refetch(); }}
          />

          <View style={s.list}>
            {verifications.map((verification) => {
              const info = statusInfo(VERIFICATION_STATUS, verification.status);
              return (
                <View key={verification.id} style={s.card}>
                  <View style={s.cardHeader}>
                    <View style={{ flex: 1, alignItems: 'flex-end' }}>
                      <Text style={s.cardTitle}>{verification.factory.name}</Text>
                      <Text style={s.meta}>
                        {verification.factory.organization.displayName} · {factoryCountryLabel(verification.factory.organization.countryCode)}
                      </Text>
                    </View>
                    <StatusPill label={info.label} tone={info.tone} small />
                  </View>
                  <View style={s.detailRow}><Text style={s.detailLabel}>تاريخ التقديم</Text><Text style={s.detailValue}>{formatDate(verification.submittedAt)}</Text></View>
                  <View style={s.detailRow}><Text style={s.detailLabel}>حالة المصنع</Text><Text style={s.detailValue}>{statusInfo(VERIFICATION_STATUS, verification.factory.verificationStatus).label}</Text></View>
                  <View style={s.detailRow}><Text style={s.detailLabel}>النتيجة</Text><Text style={s.detailValue}>{verification.score === null ? '—' : `${verification.score}/100`}</Text></View>
                  <Text style={s.body}>{verification.decisionNotes ?? 'لم تُسجل ملاحظات بعد.'}</Text>
                  <View style={s.buttonRow}>
                    <MotionPressable accessibilityRole="button" style={s.button} onPress={() => { void updateVerification(verification.id, 'APPROVED'); }}>
                      <Text style={s.buttonText}>اعتماد</Text>
                    </MotionPressable>
                    <MotionPressable accessibilityRole="button" style={[s.button, { backgroundColor: '#E9F0FB' }]} onPress={() => { void updateVerification(verification.id, 'IN_REVIEW'); }}>
                      <Text style={[s.buttonText, { color: '#1E4E8C' }]}>قيد المراجعة</Text>
                    </MotionPressable>
                    <MotionPressable accessibilityRole="button" style={[s.button, { backgroundColor: '#FBECE2' }]} onPress={() => { void updateVerification(verification.id, 'REJECTED'); }}>
                      <Text style={[s.buttonText, { color: '#8A4A29' }]}>رفض</Text>
                    </MotionPressable>
                  </View>
                </View>
              );
            })}
          </View>

          <Text style={[s.panelTitle, { marginTop: 24 }]}>شهادات بانتظار التوثيق</Text>
          <ApiFeedback
            loading={certificatesQuery.isLoading}
            error={certificatesQuery.error ?? decideCertificate.error}
            empty={!certificatesQuery.isLoading && certificates.length === 0}
            emptyTitle="لا توجد شهادات معلقة"
            emptyBody="ستظهر الشهادات المضافة من الموردين هنا لاعتمادها."
            onRetry={() => { void certificatesQuery.refetch(); }}
          />

          <View style={s.list}>
            {certificates.map((certificate) => {
              const info = statusInfo(CERTIFICATE_STATUS, certificate.status);
              return (
                <View key={certificate.id} style={s.card}>
                  <View style={s.cardHeader}>
                    <View style={{ flex: 1, alignItems: 'flex-end' }}>
                      <Text style={s.cardTitle}>{certificate.name}</Text>
                      <Text style={s.meta}>
                        {certificate.organization?.displayName ?? 'مؤسسة'} · {certificate.factory?.name ?? 'بدون مصنع'}
                      </Text>
                    </View>
                    <StatusPill label={info.label} tone={info.tone} small />
                  </View>
                  <View style={s.detailRow}><Text style={s.detailLabel}>الرمز</Text><Text style={s.detailValue}>{certificate.standardCode}</Text></View>
                  <View style={s.detailRow}><Text style={s.detailLabel}>الجهة المصدرة</Text><Text style={s.detailValue}>{certificate.issuer}</Text></View>
                  <View style={s.detailRow}><Text style={s.detailLabel}>تاريخ الإصدار</Text><Text style={s.detailValue}>{formatDate(certificate.issuedAt)}</Text></View>
                  <View style={s.buttonRow}>
                    <MotionPressable accessibilityRole="button" style={s.button} onPress={() => { void updateCertificate(certificate.id, 'VERIFIED'); }}>
                      <Text style={s.buttonText}>توثيق</Text>
                    </MotionPressable>
                    <MotionPressable accessibilityRole="button" style={[s.button, { backgroundColor: '#FBECE2' }]} onPress={() => { void updateCertificate(certificate.id, 'REJECTED'); }}>
                      <Text style={[s.buttonText, { color: '#8A4A29' }]}>رفض</Text>
                    </MotionPressable>
                  </View>
                </View>
              );
            })}
          </View>
        </ScreenEntrance>
      </ScrollView>
    </SafeAreaView>
  );
}
