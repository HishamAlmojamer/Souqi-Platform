import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from '@/components/b2b/rn';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';

import { ScreenEntrance, Stagger } from '@/components/b2b/motion';
import { radii, spacing, withAlpha, type ThemeColors } from '@/components/b2b/palette';
import { fonts } from '@/components/b2b/typography';
import { Button, Card } from '@/components/b2b/ui';
import { useLanguage } from '@/state/LanguageContext';
import { useTheme } from '@/state/ThemeContext';

type RoleKey = 'buyer' | 'supplier' | 'factory';

const SLIDES: Record<RoleKey, { title: string; body: string; points: string[] }> = {
  buyer: {
    title: 'للمشتري والتاجر',
    body: 'اطلب عروض أسعار، قارن الموردين، وتابع الطلب حتى التسليم.',
    points: ['إنشاء RFQ بخطوات واضحة', 'مقارنة عروض موثقة', 'متابعة الطلب والدفع بأمان'],
  },
  supplier: {
    title: 'للمورّد والمصنع',
    body: 'استقبل الطلبات المناسبة وقدّم عروضك بسرعة واحترافية.',
    points: ['طلبات مطابقة لنشاطك', 'إرسال عرض بسعر ومدة واضحة', 'بناء سمعة عبر التقييمات'],
  },
  factory: {
    title: 'للخدمات المالية واللوجستية',
    body: 'تكامل الشحن والتمويل ضمن نفس رحلة الطلب.',
    points: ['تتبع الشحنة مرحلة بمرحلة', 'خيارات دفع وتمويل مرنة', 'سجل واضح للعمليات'],
  },
};

export default function OnboardingScreen() {
  const { colors } = useTheme();
  const { isRTL } = useLanguage();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const [step, setStep] = useState(0);
  const keys: RoleKey[] = ['buyer', 'supplier', 'factory'];
  const key = keys[step];
  const slide = SLIDES[key];

  const next = () => {
    if (step < keys.length - 1) setStep((s) => s + 1);
    else router.replace('/register');
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <ScrollView contentContainerStyle={styles.content}>
        <ScreenEntrance>
          <Text style={styles.kicker}>مرحبًا بك في سفير</Text>
          <Text style={styles.title}>منصة B2B تربط المصانع بالتجار</Text>
          <Text style={styles.subtitle}>اختر مسارك وشاهد كيف يساعدك سفير — يمكنك البدء خلال دقائق.</Text>
        </ScreenEntrance>

        <View style={styles.dots} accessibilityRole="progressbar" accessibilityValue={{ now: step + 1, min: 1, max: keys.length }}>
          {keys.map((k, i) => (
            <View key={k} style={[styles.dot, i === step && styles.dotActive, i < step && styles.dotDone]} />
          ))}
        </View>

        <Stagger index={step} key={key}>
          <Card title={slide.title} subtitle={slide.body} style={styles.card}>
            <View style={styles.points}>
              {slide.points.map((point) => (
                <View key={point} style={[styles.pointRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                  <View style={styles.bullet}><Text style={styles.bulletText}>✓</Text></View>
                  <Text style={styles.pointText}>{point}</Text>
                </View>
              ))}
            </View>
          </Card>
        </Stagger>

        <View style={styles.actions}>
          <Button label={step < keys.length - 1 ? 'التالي' : 'إنشاء حساب'} onPress={next} />
          <Button label="لدي حساب بالفعل" variant="ghost" onPress={() => router.replace('/login')} />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function makeStyles(colors: ThemeColors) {
  return StyleSheet.create({
    safe: { flex: 1, backgroundColor: colors.pageBg },
    content: { padding: spacing.xl, gap: spacing.lg, flexGrow: 1, justifyContent: 'center' },
    kicker: { fontFamily: fonts.semiBold, fontSize: 12, color: colors.accentDark, textAlign: 'center', writingDirection: 'rtl' },
    title: { fontFamily: fonts.bold, fontSize: 28, lineHeight: 38, color: colors.textHeading, textAlign: 'center', writingDirection: 'rtl' },
    subtitle: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 22, color: colors.textSecondary, textAlign: 'center', writingDirection: 'rtl' },
    dots: { flexDirection: 'row', justifyContent: 'center', gap: spacing.sm },
    dot: { width: 8, height: 8, borderRadius: radii.pill, backgroundColor: colors.border },
    dotActive: { width: 24, backgroundColor: colors.accent },
    dotDone: { backgroundColor: withAlpha(colors.accent, 0.4) },
    card: { marginTop: spacing.sm },
    points: { gap: spacing.md, marginTop: spacing.sm },
    pointRow: { alignItems: 'center', gap: spacing.md },
    bullet: { width: 28, height: 28, borderRadius: radii.pill, backgroundColor: colors.successBg, alignItems: 'center', justifyContent: 'center' },
    bulletText: { color: colors.successText, fontFamily: fonts.bold, fontSize: 13 },
    pointText: { flex: 1, fontFamily: fonts.medium, fontSize: 13, lineHeight: 20, color: colors.text, writingDirection: 'rtl', textAlign: 'right' },
    actions: { gap: spacing.sm, marginTop: spacing.md },
  });
}
