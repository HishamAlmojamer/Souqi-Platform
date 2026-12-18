import { Link } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from '@/components/b2b/rn';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppHeader } from '@/components/b2b/AppHeader';
import { FeedbackBanner, MotionPressable, ScreenEntrance } from '@/components/b2b/motion';
import { containerStyle, useResponsive } from '@/components/b2b/responsive';
import { formatDate, formatMoney, formatNumber, useApiMutation, useApiQuery } from '@/data/api';
import {
  MANUFACTURING_PROJECT_TYPES,
  projectStatusLabels,
  projectTypeLabels,
  type ApiFactoryOption,
  type ApiManufacturingProject,
  type FactoryOptionList,
  type ManufacturingProjectType,
} from '@/data/manufacturing';
import { useAuth } from '@/state/AuthContext';

import { useTheme } from '@/state/ThemeContext';

type ProjectsPayload = { projects: ApiManufacturingProject[] };
type ProjectPayload = { project: ApiManufacturingProject };

export default function PrivateLabelScreen() {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const { activeOrganization, hasPermission } = useAuth();
  const { gutter } = useResponsive();
  const organizationId = activeOrganization?.id;
  const canManage = Boolean(organizationId) && activeOrganization?.type === 'BUYER' && hasPermission('manufacturing.manage');
  const projectsQuery = useApiQuery<ProjectsPayload>(organizationId ? '/api/manufacturing/projects?scope=buyer' : null);
  const factoriesQuery = useApiQuery<FactoryOptionList>(canManage ? '/api/factories?verifiedOnly=true' : null);
  const createProject = useApiMutation<ProjectPayload>();
  const [showForm, setShowForm] = useState(false);
  const [projectType, setProjectType] = useState<ManufacturingProjectType>('PRIVATE_LABEL');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('');
  const [quantity, setQuantity] = useState('');
  const [unit, setUnit] = useState('قطعة');
  const [budget, setBudget] = useState('');
  const [factoryId, setFactoryId] = useState<string | null>(null);
  const [branding, setBranding] = useState('');
  const [packaging, setPackaging] = useState('');
  const [formError, setFormError] = useState('');
  const [notice, setNotice] = useState('');

  const projects = projectsQuery.data?.projects ?? [];
  const factories = useMemo(() => factoriesQuery.data?.factories ?? [], [factoriesQuery.data?.factories]);

  const submit = async () => {
    setFormError('');
    setNotice('');
    if (!organizationId) {
      setFormError('اختر المؤسسة المشترية أولاً.');
      return;
    }
    const parsedQuantity = Number(quantity);
    if (!title.trim() || title.trim().length < 3) {
      setFormError('أدخل عنواناً واضحاً للمشروع (٣ أحرف على الأقل).');
      return;
    }
    if (!Number.isFinite(parsedQuantity) || parsedQuantity <= 0) {
      setFormError('أدخل كمية مستهدفة صحيحة.');
      return;
    }
    const parsedBudget = budget.trim() ? Number(budget) : null;
    if (parsedBudget !== null && (!Number.isFinite(parsedBudget) || parsedBudget < 0)) {
      setFormError('أدخل ميزانية صحيحة.');
      return;
    }
    try {
      const result = await createProject.mutateAsync({
        path: '/api/manufacturing/projects',
        body: {
          buyerOrgId: organizationId,
          projectType,
          title: title.trim(),
          description: description.trim() || null,
          productCategory: category.trim() || null,
          targetQuantity: Math.round(parsedQuantity),
          unit: unit.trim() || 'قطعة',
          currency: 'SAR',
          targetBudgetCents: parsedBudget === null ? null : Math.round(parsedBudget * 100),
          factoryId,
          brandingSpecs: branding.trim() ? { notes: branding.trim() } : null,
          packagingSpecs: packaging.trim() ? { notes: packaging.trim() } : null,
        },
      });
      setNotice(`تم إنشاء مشروع ${result.project.title}.`);
      setTitle('');
      setDescription('');
      setCategory('');
      setQuantity('');
      setBudget('');
      setBranding('');
      setPackaging('');
      setFactoryId(null);
      setShowForm(false);
    } catch (cause) {
      setFormError(cause instanceof Error ? cause.message : 'تعذر إنشاء المشروع.');
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <AppHeader active="privateLabel" />
      <ScrollView contentContainerStyle={[styles.page, { paddingHorizontal: gutter }]} showsVerticalScrollIndicator={false}>
        <ScreenEntrance style={styles.content}>
          <View style={styles.headingRow}>
            <View style={styles.headingCopy}>
              <Text style={styles.kicker}>Private Label & Manufacturing</Text>
              <Text style={styles.pageTitle}>استوديو العلامة الخاصة</Text>
              <Text style={styles.pageSubtitle}>
                أدر مشاريع التصنيع من تحديد النطاق إلى العينات والإنتاج وفحص الجودة مع المصانع الموثقة.
              </Text>
            </View>
            {canManage ? (
              <MotionPressable
                accessibilityRole="button"
                onPress={() => setShowForm((open) => !open)}
                style={styles.primaryButton}
              >
                <Text style={styles.primaryButtonText}>{showForm ? 'إغلاق النموذج' : 'مشروع تصنيع جديد'}</Text>
              </MotionPressable>
            ) : null}
          </View>

          {notice ? <FeedbackBanner text={notice} tone="success" /> : null}

          {showForm && canManage ? (
            <View style={styles.panel}>
              <Text style={styles.panelTitle}>تفاصيل المشروع</Text>
              <View style={styles.chipRow}>
                {MANUFACTURING_PROJECT_TYPES.map((type) => (
                  <MotionPressable
                    key={type}
                    accessibilityRole="button"
                    accessibilityState={{ selected: projectType === type }}
                    onPress={() => setProjectType(type)}
                    style={[styles.chip, projectType === type && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, projectType === type && styles.chipTextActive]}>
                      {projectTypeLabels[type]}
                    </Text>
                  </MotionPressable>
                ))}
              </View>
              <Field label="عنوان المشروع" value={title} onChangeText={setTitle} placeholder="خط إنتاج العلامة الخاصة" />
              <Field label="الوصف" value={description} onChangeText={setDescription} placeholder="نطاق العمل والمواصفات العامة" multiline />
              <Field label="فئة المنتج" value={category} onChangeText={setCategory} placeholder="العناية بالبشرة" />
              <View style={styles.inlineFields}>
                <View style={styles.inlineField}>
                  <Field label="الكمية المستهدفة" value={quantity} onChangeText={setQuantity} placeholder="5000" keyboardType="numeric" />
                </View>
                <View style={styles.inlineField}>
                  <Field label="الوحدة" value={unit} onChangeText={setUnit} placeholder="قطعة" />
                </View>
                <View style={styles.inlineField}>
                  <Field label="الميزانية (ريال)" value={budget} onChangeText={setBudget} placeholder="75000" keyboardType="numeric" />
                </View>
              </View>
              <Text style={styles.fieldLabel}>المصنع (اختياري)</Text>
              <View style={styles.chipRow}>
                {factories.map((factory: ApiFactoryOption) => (
                  <MotionPressable
                    key={factory.id}
                    accessibilityRole="button"
                    accessibilityState={{ selected: factoryId === factory.id }}
                    onPress={() => setFactoryId(factoryId === factory.id ? null : factory.id)}
                    style={[styles.chip, factoryId === factory.id && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, factoryId === factory.id && styles.chipTextActive]}>{factory.name}</Text>
                  </MotionPressable>
                ))}
                {factories.length === 0 ? <Text style={styles.muted}>لا توجد مصانع موثقة حالياً.</Text> : null}
              </View>
              <Field label="متطلبات العلامة التجارية" value={branding} onChangeText={setBranding} placeholder="الشعار والألوان" />
              <Field label="متطلبات التغليف" value={packaging} onChangeText={setPackaging} placeholder="نوع العبوة والملصقات" />
              {formError ? <FeedbackBanner text={formError} tone="error" /> : null}
              <MotionPressable
                accessibilityRole="button"
                disabled={createProject.isPending}
                onPress={() => { void submit(); }}
                style={[styles.primaryButton, styles.submitButton]}
              >
                <Text style={styles.primaryButtonText}>{createProject.isPending ? 'جارٍ الإنشاء...' : 'إنشاء المشروع'}</Text>
              </MotionPressable>
            </View>
          ) : null}

          <View style={styles.panel}>
            <View style={styles.listHeader}>
              <Text style={styles.panelTitle}>مشاريعي</Text>
              <Text style={styles.muted}>{formatNumber(projects.length)} مشروع</Text>
            </View>
            {projectsQuery.isLoading ? <Text style={styles.muted}>جارٍ تحميل المشاريع...</Text> : null}
            {projectsQuery.error ? <FeedbackBanner text="تعذر تحميل المشاريع." tone="error" /> : null}
            {!projectsQuery.isLoading && projects.length === 0 ? (
              <Text style={styles.muted}>لا توجد مشاريع تصنيع بعد. ابدأ بمشروع علامة خاصة جديد.</Text>
            ) : null}
            <View style={styles.projectGrid}>
              {projects.map((project) => (
                <View key={project.id} style={styles.projectCard}>
                  <View style={styles.projectHeader}>
                    <Text style={styles.projectTitle}>{project.title}</Text>
                    <View style={styles.badge}><Text style={styles.badgeText}>{projectStatusLabels[project.status]}</Text></View>
                  </View>
                  <Text style={styles.projectMeta}>
                    {projectTypeLabels[project.projectType]}
                    {project.projectType === 'PRIVATE_LABEL' ? ' · ' : ' — '}
                    {formatNumber(project.targetQuantity)} {project.unit}
                  </Text>
                  <Text style={styles.projectMeta}>
                    الميزانية: {project.targetBudgetCents ? formatMoney(project.targetBudgetCents, project.currency) : 'غير محددة'}
                  </Text>
                  <Text style={styles.projectMeta}>
                    المصنع: {project.factory?.name ?? 'غير معيّن'} · آخر تحديث {formatDate(project.updatedAt)}
                  </Text>
                  <Link href={{ pathname: '/private-label/[id]' as any, params: { id: project.id } } as any} asChild>
                    <MotionPressable accessibilityRole="link" style={styles.secondaryButton}>
                      <Text style={styles.secondaryButtonText}>فتح لوحة المشروع</Text>
                    </MotionPressable>
                  </Link>
                </View>
              ))}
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
  keyboardType,
  multiline,
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder?: string;
  keyboardType?: 'default' | 'numeric';
  multiline?: boolean;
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
        placeholderTextColor={colors.muted}
        keyboardType={keyboardType ?? 'default'}
        multiline={multiline}
        style={[styles.input, multiline && styles.inputMultiline]}
      />
    </View>
  );
}

function makeStyles(colors: any) {
  return StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.cream },
  page: { paddingBottom: 40 },
  content: { ...containerStyle, paddingTop: 28, gap: 18 },
  headingRow: { flexDirection: 'row-reverse', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12 },
  headingCopy: { flex: 1, minWidth: 220, alignItems: 'flex-end' },
  kicker: { fontSize: 11, color: colors.green, fontWeight: '800', writingDirection: 'rtl' },
  pageTitle: { fontSize: 28, fontWeight: '900', color: colors.ink, marginTop: 6, textAlign: 'right', writingDirection: 'rtl' },
  pageSubtitle: { fontSize: 12, color: colors.muted, marginTop: 8, textAlign: 'right', writingDirection: 'rtl', lineHeight: 20 },
  primaryButton: { minHeight: 42, paddingHorizontal: 16, borderRadius: 8, backgroundColor: colors.greenDark, alignItems: 'center', justifyContent: 'center' },
  primaryButtonText: { color: colors.onDark, fontSize: 11, fontWeight: '800', writingDirection: 'rtl' },
  secondaryButton: { marginTop: 12, minHeight: 36, borderRadius: 7, borderWidth: 1, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' },
  secondaryButtonText: { color: colors.inkSoft, fontSize: 10, fontWeight: '800', writingDirection: 'rtl' },
  submitButton: { marginTop: 14 },
  panel: { backgroundColor: colors.paper, borderWidth: 1, borderColor: colors.line, borderRadius: 12, padding: 18, gap: 10 },
  panelTitle: { color: colors.ink, fontSize: 16, fontWeight: '900', textAlign: 'right', writingDirection: 'rtl' },
  muted: { color: colors.muted, fontSize: 11, textAlign: 'right', writingDirection: 'rtl', lineHeight: 20 },
  chipRow: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 8, marginTop: 6 },
  chip: { borderWidth: 1, borderColor: colors.line, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8 },
  chipActive: { backgroundColor: colors.greenDark, borderColor: colors.greenDark },
  chipText: { color: colors.inkSoft, fontSize: 10, fontWeight: '800', writingDirection: 'rtl' },
  chipTextActive: { color: colors.onDark },
  field: { gap: 6, marginTop: 6, flexGrow: 1 },
  fieldLabel: { color: colors.muted, fontSize: 10, fontWeight: '700', textAlign: 'right', writingDirection: 'rtl', marginTop: 8 },
  input: { minHeight: 42, borderWidth: 1, borderColor: colors.line, borderRadius: 8, paddingHorizontal: 12, color: colors.ink, textAlign: 'right', writingDirection: 'rtl', backgroundColor: colors.surfaceAlt },
  inputMultiline: { minHeight: 80, paddingTop: 10, textAlignVertical: 'top' },
  inlineFields: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 10 },
  inlineField: { minWidth: 130, flexGrow: 1 },
  listHeader: { flexDirection: 'row-reverse', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  projectGrid: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 12, marginTop: 12 },
  projectCard: { minWidth: 250, flexGrow: 1, flexBasis: 280, borderWidth: 1, borderColor: colors.line, borderRadius: 10, padding: 14, backgroundColor: colors.surfaceAlt },
  projectHeader: { flexDirection: 'row-reverse', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  projectTitle: { flexShrink: 1, color: colors.ink, fontSize: 14, fontWeight: '900', textAlign: 'right', writingDirection: 'rtl' },
  projectMeta: { color: colors.muted, fontSize: 10, marginTop: 6, textAlign: 'right', writingDirection: 'rtl' },
  badge: { backgroundColor: colors.greenLight, borderRadius: 7, paddingHorizontal: 10, paddingVertical: 5 },
  badgeText: { color: colors.greenDark, fontSize: 9, fontWeight: '800', writingDirection: 'rtl' },
});
}
