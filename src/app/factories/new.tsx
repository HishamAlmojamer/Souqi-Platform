import { useRouter } from 'expo-router';
import { useState, useMemo } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from '@/components/b2b/rn';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppHeader } from '@/components/b2b/AppHeader';
import { MotionPressable, ScreenEntrance } from '@/components/b2b/motion';
import { containerStyle, useResponsive } from '@/components/b2b/responsive';
import { errorMessage, useApiMutation } from '@/data/api';
import { FACTORY_COUNTRIES, type ApiFactory } from '@/data/factories';
import { useAuth } from '@/state/AuthContext';

import { useTheme } from '@/state/ThemeContext';

type CreateFactoryResult = { factory: ApiFactory };

export default function NewFactoryScreen() {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const router = useRouter();
  const { gutter } = useResponsive();
  const { activeOrganization, hasPermission } = useAuth();
  const canManage = hasPermission('factory.manage') && activeOrganization?.type === 'SUPPLIER';
  const createFactory = useApiMutation<CreateFactoryResult>();

  const [name, setName] = useState('');
  const [nameEn, setNameEn] = useState('');
  const [countryCode, setCountryCode] = useState('SA');
  const [city, setCity] = useState('');
  const [address, setAddress] = useState('');
  const [description, setDescription] = useState('');
  const [industries, setIndustries] = useState('');
  const [licenseNumber, setLicenseNumber] = useState('');
  const [annualCapacity, setAnnualCapacity] = useState('');
  const [minOrderQuantity, setMinOrderQuantity] = useState('');
  const [leadTimeDays, setLeadTimeDays] = useState('');
  const [workerCount, setWorkerCount] = useState('');
  const [productionLines, setProductionLines] = useState('');
  const [oemAvailable, setOemAvailable] = useState(true);
  const [odmAvailable, setOdmAvailable] = useState(false);
  const [privateLabelSupported, setPrivateLabelSupported] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const toNumber = (value: string) => {
    const numeric = Number(value.replace(/[^0-9]/g, ''));
    return Number.isFinite(numeric) && numeric > 0 ? numeric : undefined;
  };

  const submit = async () => {
    setFormError(null);
    if (!activeOrganization) {
      setFormError('لا توجد مؤسسة نشطة مرتبطة بحسابك.');
      return;
    }
    if (name.trim().length < 2) {
      setFormError('أدخل اسم المصنع.');
      return;
    }
    try {
      const result = await createFactory.mutateAsync({
        path: '/api/factories',
        method: 'POST',
        body: {
          organizationId: activeOrganization.id,
          name: name.trim(),
          ...(nameEn.trim() ? { nameEn: nameEn.trim() } : {}),
          countryCode: countryCode.trim().toUpperCase(),
          ...(city.trim() ? { city: city.trim() } : {}),
          ...(address.trim() ? { address: address.trim() } : {}),
          ...(description.trim() ? { description: description.trim() } : {}),
          ...(licenseNumber.trim() ? { licenseNumber: licenseNumber.trim() } : {}),
          ...(annualCapacity.trim() ? { annualCapacity: annualCapacity.trim() } : {}),
          ...(toNumber(minOrderQuantity) ? { minOrderQuantity: toNumber(minOrderQuantity) } : {}),
          ...(toNumber(leadTimeDays) ? { leadTimeDays: toNumber(leadTimeDays) } : {}),
          ...(toNumber(workerCount) ? { workerCount: toNumber(workerCount) } : {}),
          ...(toNumber(productionLines) ? { productionLines: toNumber(productionLines) } : {}),
          oemAvailable,
          odmAvailable,
          privateLabelSupported,
          industries: industries
            .split(/[,،]/)
            .map((item) => item.trim())
            .filter(Boolean),
        },
      });
      router.replace(`/factories/${result.factory.id}` as any);
    } catch (error) {
      setFormError(errorMessage(error));
    }
  };

  if (!canManage) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <AppHeader active="factories" />
        <View style={[styles.page, { paddingHorizontal: gutter }]}>
          <View style={styles.notice}>
            <Text style={styles.noticeTitle}>إضافة المصانع متاحة لحسابات الموردين</Text>
            <Text style={styles.noticeBody}>سجّل الدخول بمؤسسة مورد تملك صلاحية إدارة المصنع لإضافة ملف مصنع.</Text>
            <MotionPressable accessibilityRole="button" onPress={() => router.navigate('/factories' as any)} style={styles.secondaryButton}>
              <Text style={styles.secondaryButtonText}>العودة للدليل</Text>
            </MotionPressable>
          </View>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <AppHeader active="factories" />
      <ScrollView contentContainerStyle={[styles.page, { paddingHorizontal: gutter }]} showsVerticalScrollIndicator={false}>
        <ScreenEntrance style={styles.content}>
          <Text style={styles.kicker}>ملف مصنع جديد</Text>
          <Text style={styles.pageTitle}>أضف قدراتك الإنتاجية</Text>
          <Text style={styles.pageSubtitle}>البيانات الأساسية تظهر للمشترين، ويمكنك رفع الوثائق وطلب التوثيق بعد الحفظ.</Text>

          <View style={styles.formCard}>
            <Field label="اسم المصنع" value={name} onChangeText={setName} placeholder="مصنع النخبة للبلاستيك" />
            <Field label="الاسم بالإنجليزية (اختياري)" value={nameEn} onChangeText={setNameEn} placeholder="Elite Plastics Factory" />
            <View style={styles.row}>
              <View style={styles.rowItem}>
                <Field label="الدولة (رمز من حرفين)" value={countryCode} onChangeText={setCountryCode} placeholder="SA" maxLength={2} />
                <Text style={styles.hint}>{FACTORY_COUNTRIES[countryCode.toUpperCase()] ?? 'رمز غير معروف'}</Text>
              </View>
              <View style={styles.rowItem}>
                <Field label="المدينة" value={city} onChangeText={setCity} placeholder="الرياض" />
              </View>
            </View>
            <Field label="العنوان" value={address} onChangeText={setAddress} placeholder="المنطقة الصناعية الثانية" />
            <Field label="وصف المصنع" value={description} onChangeText={setDescription} placeholder="خطوط إنتاج، مواد، خبرة..." multiline />
            <Field label="الأنشطة (مفصولة بفاصلة)" value={industries} onChangeText={setIndustries} placeholder="بلاستيك، تغليف" />
            <View style={styles.row}>
              <View style={styles.rowItem}>
                <Field label="رقم الرخصة" value={licenseNumber} onChangeText={setLicenseNumber} placeholder="1010..." />
              </View>
              <View style={styles.rowItem}>
                <Field label="الطاقة السنوية" value={annualCapacity} onChangeText={setAnnualCapacity} placeholder="1.2M وحدة" />
              </View>
            </View>
            <View style={styles.row}>
              <View style={styles.rowItem}>
                <Field label="الحد الأدنى للطلب" value={minOrderQuantity} onChangeText={setMinOrderQuantity} placeholder="500" keyboardType="number-pad" />
              </View>
              <View style={styles.rowItem}>
                <Field label="مهلة التسليم (أيام)" value={leadTimeDays} onChangeText={setLeadTimeDays} placeholder="14" keyboardType="number-pad" />
              </View>
            </View>
            <View style={styles.row}>
              <View style={styles.rowItem}>
                <Field label="عدد العمال" value={workerCount} onChangeText={setWorkerCount} placeholder="120" keyboardType="number-pad" />
              </View>
              <View style={styles.rowItem}>
                <Field label="خطوط الإنتاج" value={productionLines} onChangeText={setProductionLines} placeholder="4" keyboardType="number-pad" />
              </View>
            </View>

            <View style={styles.toggleRow}>
              <Toggle active={oemAvailable} onPress={() => setOemAvailable((value) => !value)} label="OEM" />
              <Toggle active={odmAvailable} onPress={() => setOdmAvailable((value) => !value)} label="ODM" />
              <Toggle active={privateLabelSupported} onPress={() => setPrivateLabelSupported((value) => !value)} label="علامة خاصة" />
            </View>

            {formError ? <Text style={styles.error}>{formError}</Text> : null}

            <View style={styles.actions}>
              <MotionPressable
                accessibilityRole="button"
                onPress={() => void submit()}
                disabled={createFactory.isPending}
                style={[styles.primaryButton, createFactory.isPending && styles.buttonDisabled]}
              >
                <Text style={styles.primaryButtonText}>{createFactory.isPending ? 'جارٍ الحفظ...' : 'حفظ المصنع'}</Text>
              </MotionPressable>
              <MotionPressable accessibilityRole="button" onPress={() => router.back()} style={styles.secondaryButton}>
                <Text style={styles.secondaryButtonText}>إلغاء</Text>
              </MotionPressable>
            </View>
          </View>
        </ScreenEntrance>
      </ScrollView>
    </SafeAreaView>
  );
}

function Field({
  label,
  value,
  onChangeText,
  placeholder,
  multiline,
  keyboardType,
  maxLength,
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder?: string;
  multiline?: boolean;
  keyboardType?: 'default' | 'number-pad';
  maxLength?: number;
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
        maxLength={maxLength}
      />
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

function makeStyles(colors: any) {
  return StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.cream },
  page: { paddingBottom: 30 },
  content: { ...containerStyle, paddingTop: 28, maxWidth: 760 },
  kicker: { color: colors.goldDeep, fontSize: 11, fontWeight: '800', writingDirection: 'rtl', textAlign: 'right' },
  pageTitle: { color: colors.ink, fontSize: 26, fontWeight: '900', marginTop: 8, textAlign: 'right', writingDirection: 'rtl' },
  pageSubtitle: { color: colors.muted, fontSize: 10, marginTop: 6, textAlign: 'right', writingDirection: 'rtl' },
  formCard: { marginTop: 18, backgroundColor: colors.paper, borderWidth: 1, borderColor: colors.line, borderRadius: 12, padding: 16, gap: 12 },
  field: { gap: 6, flex: 1 },
  fieldLabel: { color: colors.inkSoft, fontSize: 10, fontWeight: '800', textAlign: 'right', writingDirection: 'rtl' },
  input: { minHeight: 42, borderWidth: 1, borderColor: colors.line, borderRadius: 8, backgroundColor: colors.surfaceAlt, paddingHorizontal: 12, paddingVertical: 8, color: colors.ink, fontSize: 12, writingDirection: 'rtl' },
  inputMultiline: { minHeight: 88, textAlignVertical: 'top' },
  row: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 10 },
  rowItem: { flex: 1, minWidth: 180 },
  hint: { color: colors.muted, fontSize: 8, textAlign: 'right', writingDirection: 'rtl', marginTop: 4 },
  toggleRow: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  toggle: { minHeight: 36, paddingHorizontal: 14, borderRadius: 8, borderWidth: 1, borderColor: colors.line, justifyContent: 'center' },
  toggleActive: { backgroundColor: colors.greenLight, borderColor: colors.green },
  toggleText: { color: colors.inkSoft, fontSize: 10, fontWeight: '800', writingDirection: 'rtl' },
  toggleTextActive: { color: colors.greenDark },
  error: { color: colors.danger, fontSize: 10, textAlign: 'right', writingDirection: 'rtl' },
  actions: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 10, marginTop: 6 },
  primaryButton: { minHeight: 44, paddingHorizontal: 20, borderRadius: 9, backgroundColor: colors.gold, justifyContent: 'center' },
  primaryButtonText: { color: colors.obsidian, fontSize: 12, fontWeight: '900', writingDirection: 'rtl' },
  secondaryButton: { minHeight: 44, paddingHorizontal: 18, borderRadius: 9, borderWidth: 1, borderColor: colors.line, justifyContent: 'center', backgroundColor: colors.paper },
  secondaryButtonText: { color: colors.inkSoft, fontSize: 11, fontWeight: '800', writingDirection: 'rtl' },
  buttonDisabled: { opacity: 0.6 },
  notice: { marginTop: 40, backgroundColor: colors.paper, borderWidth: 1, borderColor: colors.line, borderRadius: 12, padding: 20, alignItems: 'flex-end', gap: 8 },
  noticeTitle: { color: colors.ink, fontSize: 16, fontWeight: '900', textAlign: 'right', writingDirection: 'rtl' },
  noticeBody: { color: colors.muted, fontSize: 11, textAlign: 'right', writingDirection: 'rtl' },
});
}
