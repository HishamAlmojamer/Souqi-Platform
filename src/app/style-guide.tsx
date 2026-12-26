import { useMemo, useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, Text, View } from '@/components/b2b/rn';

import { LanguageSwitch } from '@/components/b2b/LanguageSwitch';
import { ScreenEntrance, Stagger, useReducedMotion } from '@/components/b2b/motion';
import { radii, shadows, spacing, type ThemeColors } from '@/components/b2b/palette';
import { ThemeSwitch } from '@/components/b2b/ThemeSwitch';
import { fontFamilies, fonts, typeScale } from '@/components/b2b/typography';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  Modal,
  Skeleton,
  Stepper,
  SuccessState,
  Table,
  useToast,
} from '@/components/b2b/ui';
import { useLanguage } from '@/state/LanguageContext';
import { useTheme } from '@/state/ThemeContext';
import { contrastReport } from '@/theme/contrast';
import { durations, easing, fontSizes, lineHeights, minTouchTarget, staggerStep } from '@/theme/design';

type Row = { id: string; name: string; status: string; amount: string };

const rows: Row[] = [
  { id: 'PO-1042', name: 'طلب مكونات تغليف', status: 'مكتمل', amount: '١٢٬٤٠٠ ر.س' },
  { id: 'PO-1043', name: 'عينة إنتاج أولية', status: 'قيد التنفيذ', amount: '٨٬٢٠٠ ر.س' },
  { id: 'PO-1044', name: 'فحص ما قبل الشحن', status: 'قيد المراجعة', amount: '٣٬٥٠٠ ر.س' },
];

export default function StyleGuideScreen() {
  const { colors, mode } = useTheme();
  const { isRTL } = useLanguage();
  const reducedMotion = useReducedMotion();
  const { show } = useToast();
  const [modalVisible, setModalVisible] = useState(false);
  const [value, setValue] = useState('');
  const styles = useMemo(() => makeStyles(colors), [colors]);

  const swatches: [string, string][] = [
    ['الخلفية', colors.pageBg],
    ['قسم', colors.section],
    ['بطاقة', colors.cardBg],
    ['حدود', colors.border],
    ['نص', colors.text],
    ['عنوان', colors.textHeading],
    ['مميز', colors.accent],
    ['نجاح', colors.success],
    ['تحذير', colors.warning],
    ['خطأ', colors.danger],
  ];

  const contrast = useMemo(() => contrastReport([
    { label: 'نص على الخلفية', foreground: colors.text, background: colors.pageBg },
    { label: 'عنوان على البطاقة', foreground: colors.textHeading, background: colors.cardBg },
    { label: 'مميز على الأبيض', foreground: colors.accent, background: colors.cardBg, largeText: true },
    { label: 'نجاح', foreground: colors.successText, background: colors.successBg },
    { label: 'تحذير', foreground: colors.warningText, background: colors.warningBg },
    { label: 'خطأ', foreground: colors.dangerText, background: colors.dangerBg },
    { label: 'نص الشريط الجانبي', foreground: colors.sidebarText, background: colors.sidebarBg },
  ]), [colors]);

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <ScreenEntrance>
        <Text style={styles.h1}>دليل التصميم الموحد</Text>
        <Text style={styles.lead}>
          مرجع بصري داخلي للألوان والخطوط والمسافات والحالات. جميع المكونات أدناه تدعم RTL والثيم الفاتح والداكن.
        </Text>
      </ScreenEntrance>

      <View style={styles.switches}>
        <ThemeSwitch compact />
        <LanguageSwitch compact />
      </View>

      <Section title="الهوية البصرية" styles={styles}>
        <View style={styles.brandRow}>
          <View style={styles.brandMark}><Text style={styles.brandGlyph}>س</Text></View>
          <View style={styles.brandCopy}>
            <Text style={styles.brandTitle}>سفير</Text>
            <Text style={styles.brandSubtitle}>منصة التصنيع والتوريد B2B</Text>
          </View>
          <Badge label={mode === 'dark' ? 'داكن' : 'فاتح'} tone="accent" small />
        </View>
        <Text style={styles.caption}>اللون المميز الرسمي: #2F5D8A — يستخدم مرة واحدة للإبراز والتفاعل.</Text>
      </Section>

      <Section title="اللوحة والثيم" styles={styles}>
        <View style={styles.swatches}>
          {swatches.map(([label, color]) => (
            <View key={label} style={styles.swatch}>
              <View style={[styles.swatchBox, { backgroundColor: color }]} />
              <Text style={styles.swatchLabel}>{label}</Text>
              <Text style={styles.swatchValue}>{color.toUpperCase()}</Text>
            </View>
          ))}
        </View>
        <Text style={styles.caption}>الوضع الحالي: {mode === 'dark' ? 'داكن' : 'فاتح'} · اتجاه الواجهة: {isRTL ? 'RTL' : 'LTR'}</Text>
      </Section>

      <Section title="الخطوط والمسافات والزوايا" styles={styles}>
        <View style={styles.tokenRow}>
          <View style={styles.tokenCard}>
            <Text style={styles.tokenTitle}>الخطوط</Text>
            <Text style={styles.tokenSample}>عنوان واضح — Cairo / Inter</Text>
            <Text style={[styles.tokenSample, { fontSize: fontSizes.bodySmall, lineHeight: lineHeights.bodySmall }]}>نص الجسم مع ارتفاع سطر مريح للقراءة.</Text>
            <Text style={styles.caption}>{Object.values(fontFamilies.ar).join(' · ')}</Text>
          </View>
          <View style={styles.tokenCard}>
            <Text style={styles.tokenTitle}>المسافات (4px grid)</Text>
            <View style={styles.spaceRow}>
              {[spacing.xs, spacing.sm, spacing.md, spacing.lg, spacing.xl].map((size) => (
                <View key={size} style={styles.spaceItem}>
                  <View style={{ width: size, height: size, backgroundColor: colors.accent, borderRadius: 2 }} />
                  <Text style={styles.swatchValue}>{size}</Text>
                </View>
              ))}
            </View>
          </View>
          <View style={styles.tokenCard}>
            <Text style={styles.tokenTitle}>الزوايا والظلال</Text>
            <View style={styles.rowWrap}>
              {[radii.sm, radii.md, radii.lg, radii.pill].map((radius) => (
                <View key={radius} style={[styles.radiusSample, { borderRadius: radius, ...shadows.soft }]} />
              ))}
            </View>
            <Text style={styles.caption}>أدنى هدف لمس: {minTouchTarget}px</Text>
          </View>
        </View>
      </Section>

      <Section title="الحركة والتفاعل" styles={styles}>
        <Text style={styles.body}>
          انتقال الشاشة {durations.normal}ms · ظهور العناصر {durations.fast}–{durations.slow}ms · تتابع القوائم {staggerStep}ms.
        </Text>
        <Text style={styles.caption}>
          منحنى الحركة: [{easing.standard.join(', ')}] · تقليل الحركة: {reducedMotion ? 'مفعّل' : 'غير مفعّل'}
        </Text>
        <View style={styles.rowWrap}>
          <Button label="ضغطة بإيحاء حسي" onPress={() => show('تم تسجيل الضغطة', 'info')} />
          <Button label="إشعار نجاح" onPress={() => show('تم حفظ التغييرات', 'success')} />
        </View>
      </Section>

      <Section title="تباين WCAG AA" styles={styles}>
        <View style={styles.contrastList}>
          {contrast.map((item) => (
            <View key={item.label} style={styles.contrastRow}>
              <Text style={styles.contrastLabel}>{item.label}</Text>
              <Text style={[styles.contrastValue, { color: item.passAA ? colors.successText : colors.dangerText }]}>
                {item.ratio.toFixed(2)}:1 · {item.passAA ? 'يُجتاز AA' : 'أقل من AA'}
              </Text>
            </View>
          ))}
        </View>
        <Text style={styles.caption}>يُقاس التباين ديناميكياً على الثيمين الفاتح والداكن.</Text>
      </Section>

      <Section title="الأزرار" styles={styles}>
        <View style={styles.rowWrap}>
          <Button label="أساسي" onPress={() => show('تم تنفيذ الإجراء بنجاح', 'success')} />
          <Button label="ثانوي" variant="secondary" onPress={() => show('تم حفظ الإعدادات', 'info')} />
          <Button label="خفيف" variant="ghost" onPress={() => show('تم فتح التفاصيل', 'info')} />
          <Button label="خطر" variant="danger" onPress={() => show('تم حذف العنصر', 'danger')} />
          <Button label="جار التحميل" loading onPress={() => {}} />
          <Button label="معطل" disabled onPress={() => {}} />
        </View>
      </Section>

      <Section title="الحقول" styles={styles}>
        <Input label="البريد المهني" placeholder="name@example.com" hint="سنستخدمه لإرسال رمز التحقق." />
        <Input label="كلمة المرور" placeholder="••••••••••••" error="يجب ألا تقل كلمة المرور عن 12 حرفاً." secureTextEntry />
        <Input label="حقل للقراءة فقط" placeholder="بيانات المؤسسة" editable={false} />
      </Section>

      <Section title="البطاقات والشارات" styles={styles}>
        <Stagger index={0}>
          <Card title="طلب تصنيع جديد" subtitle="تفاصيل مختصرة عن الطلب" onPress={() => show('تم فتح الطلب', 'info')}>
            <Text style={styles.body}>بطاقة تفاعلية تمتلك منطقة لمس لا تقل عن 44px وتستجيب بضغطة خفيفة.</Text>
          </Card>
        </Stagger>
        <Stagger index={1}>
          <Card title="حالة المورد" footer={<Badge label="موثّق" tone="accent" small />}>
            <Text style={styles.body}>شارات الحالة تستخدم ألواناً دلالية مع تباين مقروء.</Text>
          </Card>
        </Stagger>
        <View style={styles.rowWrap}>
          <Badge label="محايد" />
          <Badge label="مميز" tone="accent" />
          <Badge label="نجاح" tone="success" />
          <Badge label="تحذير" tone="warning" />
          <Badge label="خطأ" tone="danger" />
          <Badge label="معلومة" tone="info" />
        </View>
      </Section>

      <Section title="التقدم والجداول" styles={styles}>
        <Stepper current={1} steps={[{ label: 'البيانات' }, { label: 'التحقق' }, { label: 'المراجعة' }]} />
        <Stepper
          orientation="vertical"
          current={2}
          steps={[
            { label: 'تم إنشاء الطلب', description: 'اليوم، 09:24' },
            { label: 'بدأ الإنتاج', description: 'اليوم، 11:10' },
            { label: 'فحص الجودة', description: 'قيد التنفيذ' },
          ]}
        />
        <Table
          columns={[
            { key: 'id', header: 'الرقم', width: 90, render: (row) => <Text style={styles.cellText}>{row.id}</Text> },
            { key: 'name', header: 'الطلب', render: (row) => <Text style={styles.cellText}>{row.name}</Text> },
            { key: 'status', header: 'الحالة', render: (row) => <Badge label={row.status} tone={row.status === 'مكتمل' ? 'success' : row.status === 'قيد التنفيذ' ? 'info' : 'warning'} small /> },
            { key: 'amount', header: 'المبلغ', align: 'end', render: (row) => <Text style={[styles.cellText, styles.numeric]}>{row.amount}</Text> },
          ]}
          data={rows}
          rowKey={(row) => row.id}
          emptyMessage="لا توجد طلبات لعرضها."
        />
      </Section>

      <Section title="التحميل والحالات الفارغة" styles={styles}>
        <View style={styles.rowWrap}>
          <Skeleton width={110} height={42} />
          <Skeleton width={60} height={42} />
          <Skeleton width={160} height={12} />
        </View>
        <EmptyState
          title="لا توجد عروض بعد"
          body="سيظهر هنا عرض المصانع بعد نشر طلب التسعير."
          actionLabel="إنشاء طلب تسعير"
          onAction={() => show('تم فتح نموذج الطلب', 'info')}
        />
        <SuccessState
          title="تم إنشاء الطلب"
          body="يمكنك متابعة العروض والمراحل من لوحة التحكم."
          actionLabel="الذهاب للوحة التحكم"
          onAction={() => show('تم الانتقال إلى لوحة التحكم', 'success')}
        />
        <View style={styles.rowWrap}>
          <Button label="فتح نافذة" variant="secondary" onPress={() => setModalVisible(true)} />
          <Button label="إشعار نجاح" onPress={() => show('تم حفظ التغييرات', 'success')} />
          <Button label="إشعار تحذير" variant="secondary" onPress={() => show('يرجى مراجعة البيانات', 'warning')} />
        </View>
      </Section>

      <Modal visible={modalVisible} onClose={() => setModalVisible(false)} title="تأكيد الحفظ" actions={<Button label="حفظ" onPress={() => { setModalVisible(false); show('تم حفظ التغييرات', 'success'); }} />}>
        <Input label="ملاحظة" placeholder="اكتب ملاحظة اختيارية" value={value} onChangeText={setValue} />
        <Text style={styles.body}>النافذة قابلة للإغلاق بالخلفية أو زر الإغلاق، وتحافظ على تركيز الوصول.</Text>
      </Modal>
    </ScrollView>
  );
}

function Section({ title, children, styles }: { title: string; children: ReactNode; styles: ReturnType<typeof makeStyles> }) {
  return (
    <ScreenEntrance delay={60}>
      <View style={styles.section}>
        <Text style={styles.h2}>{title}</Text>
        {children}
      </View>
    </ScreenEntrance>
  );
}

function makeStyles(colors: ThemeColors) {
  return StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.pageBg },
    content: { padding: spacing.lg, gap: spacing.lg, paddingBottom: spacing.xxl },
    h1: { fontFamily: fonts.bold, fontSize: typeScale.heading.fontSize, lineHeight: typeScale.heading.lineHeight, color: colors.textHeading, writingDirection: 'rtl' },
    h2: { fontFamily: fonts.semiBold, fontSize: 16, color: colors.textHeading, writingDirection: 'rtl', marginBottom: spacing.md },
    lead: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 21, color: colors.textSecondary, writingDirection: 'rtl' },
    caption: { fontFamily: fonts.regular, fontSize: 11, color: colors.textSecondary, writingDirection: 'rtl' },
    switches: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
    section: { backgroundColor: colors.cardBg, borderWidth: 1, borderColor: colors.cardBorder, borderRadius: radii.lg, padding: spacing.lg, gap: spacing.md, ...shadows.soft },
    brandRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, writingDirection: 'rtl' },
    brandMark: { width: 48, height: 48, borderRadius: radii.md, backgroundColor: colors.sidebarBg, alignItems: 'center', justifyContent: 'center' },
    brandGlyph: { fontFamily: fonts.bold, fontSize: 22, color: colors.accent },
    brandCopy: { flex: 1, gap: 2 },
    brandTitle: { fontFamily: fonts.bold, fontSize: 18, color: colors.textHeading, writingDirection: 'rtl' },
    brandSubtitle: { fontFamily: fonts.regular, fontSize: 11, color: colors.textSecondary, writingDirection: 'rtl' },
    swatches: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
    swatch: { width: 108, alignItems: 'center', gap: spacing.xs },
    swatchBox: { width: 100, height: 44, borderRadius: radii.sm, borderWidth: 1, borderColor: colors.border },
    swatchLabel: { fontFamily: fonts.medium, fontSize: 10, color: colors.textSecondary, textAlign: 'center' },
    swatchValue: { fontFamily: fonts.regular, fontSize: 9, color: colors.textMuted, textAlign: 'center' },
    tokenRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
    tokenCard: { flex: 1, minWidth: 220, gap: spacing.sm, padding: spacing.md, borderRadius: radii.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.section },
    tokenTitle: { fontFamily: fonts.semiBold, fontSize: 12, color: colors.textHeading, writingDirection: 'rtl' },
    tokenSample: { fontFamily: fonts.regular, fontSize: fontSizes.subtitle, lineHeight: lineHeights.subtitle, color: colors.text, writingDirection: 'rtl' },
    spaceRow: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.md, minHeight: 32 },
    spaceItem: { alignItems: 'center', gap: spacing.xs },
    radiusSample: { width: 42, height: 42, backgroundColor: colors.cardBg, borderWidth: 1, borderColor: colors.border },
    contrastList: { gap: spacing.xs },
    contrastRow: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.sm, paddingVertical: spacing.xs, borderBottomWidth: 1, borderBottomColor: colors.border },
    contrastLabel: { fontFamily: fonts.medium, fontSize: 11, color: colors.text, writingDirection: 'rtl' },
    contrastValue: { fontFamily: fonts.semiBold, fontSize: 11, writingDirection: 'rtl' },
    rowWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, alignItems: 'center' },
    body: { fontFamily: fonts.regular, fontSize: 12, lineHeight: 19, color: colors.textSecondary, writingDirection: 'rtl' },
    cellText: { fontFamily: fonts.medium, fontSize: 12, color: colors.text, writingDirection: 'rtl' },
    numeric: { fontVariant: ['tabular-nums'] },
  });
}
