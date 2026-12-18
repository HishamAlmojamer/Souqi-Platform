import { useMemo } from 'react';
import { Link } from 'expo-router';
import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, Text, View } from '@/components/b2b/rn';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppFooter } from './AppFooter';
import { BrandMark } from './BrandMark';
import { LanguageSwitch } from './LanguageSwitch';
import { ThemeSwitch } from './ThemeSwitch';
import { AmbientGlow, MotionPressable, ScreenEntrance } from './motion';
import { radii, shadows, spacing, withAlpha } from './palette';
import { containerStyle, useResponsive } from './responsive';
import { fonts, typeScale } from './typography';
import { useLanguage } from '@/state/LanguageContext';
import { useTheme } from '@/state/ThemeContext';

type AuthLayoutProps = {
  children: ReactNode;
  title: string;
  subtitle: string;
  asideTitle: string;
  asideText: string;
};

export function AuthLayout({ children, title, subtitle, asideTitle, asideText }: AuthLayoutProps) {
  const { isPhone, isCompact, gutter } = useResponsive();
  const wide = !isPhone;
  const { colors } = useTheme();
  const { isRTL } = useLanguage();
  const styles = makeStyles(colors, isRTL);

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <View
        style={[
          styles.header,
          {
            paddingHorizontal: gutter,
            flexDirection: isRTL ? 'row-reverse' : 'row',
            justifyContent: 'space-between',
            alignItems: 'center',
          },
        ]}
      >
        <Link href="/" asChild>
          <MotionPressable accessibilityRole="link" style={styles.brand} hoverStyle={styles.brandHover}>
            <BrandMark size={isCompact ? 34 : 40} />
            <View>
              <Text style={styles.brandName}>سوقي</Text>
              <Text style={styles.brandMeta}>الوصول إلى منصة التصنيع</Text>
            </View>
          </MotionPressable>
        </Link>
        <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center', gap: 8 }}>
          <ThemeSwitch compact={isPhone} />
          <LanguageSwitch compact={isPhone} />
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <View style={[styles.page, { paddingHorizontal: gutter, paddingTop: isPhone ? 24 : 40 }]}>
          <AmbientGlow color={withAlpha(colors.accent, 0.18)} size={240} style={{ top: -20, left: -30 }} />
          <AmbientGlow color={withAlpha(colors.accent, 0.08)} size={190} style={{ bottom: 40, right: -10 }} duration={6200} />
          <ScreenEntrance style={[styles.layout, wide ? styles.layoutWide : styles.layoutStack]}>
            <View style={[styles.panel, styles.formPanel, wide ? styles.formPanelWide : undefined]}>
              <View style={styles.kickerBadge}>
                <Text style={styles.kicker}>مساحة آمنة لأعمالك</Text>
              </View>
              <Text style={[styles.title, isCompact && styles.titleCompact]}>{title}</Text>
              <Text style={styles.subtitle}>{subtitle}</Text>
              <View style={styles.formBody}>{children}</View>
            </View>
            <View style={[styles.panel, styles.asidePanel, wide ? styles.asidePanelWide : undefined]}>
              <Text style={styles.asideKicker}>سوقي · للتوريد بين الشركات</Text>
              <Text style={styles.asideTitle}>{asideTitle}</Text>
              <Text style={styles.asideText}>{asideText}</Text>
              <View style={styles.benefits}>
                <Benefit styles={styles} text="طلب عرض سعر واحد يصل إلى موردين مناسبين." />
                <Benefit styles={styles} text="عروض قابلة للمقارنة مع توضيح السعر والمهلة." />
                <Benefit styles={styles} text="متابعة الطلب حتى الاستلام من مكان واحد." />
              </View>
              <View style={styles.noteCard}>
                <Text style={styles.noteTitle}>دعم بالعربية</Text>
                <Text style={styles.noteText}>
                  الواجهة مصممة لتكون واضحة على الجوال أولاً، مع خطوات قصيرة ومباشرة.
                </Text>
              </View>
            </View>
          </ScreenEntrance>
          <AppFooter />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function Benefit({ text, styles }: { text: string; styles: ReturnType<typeof makeStyles> }) {
  return (
    <View style={styles.benefitRow}>
      <View style={styles.benefitDot} />
      <Text style={styles.benefitText}>{text}</Text>
    </View>
  );
}

function makeStyles(colors: any, isRTL: boolean) {
  const align = isRTL ? 'right' : 'left';
  const direction = isRTL ? 'rtl' : 'ltr';
  const rowDir = isRTL ? 'row-reverse' : 'row';
  return StyleSheet.create({
    safeArea: { flex: 1, backgroundColor: colors.pageBg },
    header: {
      // Keep the header (and its dropdown menus) above screen content on web and native.
      position: 'relative',
      zIndex: 50,
      minHeight: 72,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
      justifyContent: 'center',
      backgroundColor: withAlpha(colors.surface, 0.96),
    },
    brand: { alignSelf: isRTL ? 'flex-end' : 'flex-start', flexDirection: rowDir, alignItems: 'center', gap: 12 },
    brandHover: { opacity: 0.92 },
    brandName: { color: colors.text, fontSize: 18, fontFamily: fonts.bold, textAlign: align, writingDirection: direction },
    brandMeta: { color: colors.textMuted, fontSize: 10, fontFamily: fonts.medium, marginTop: 2, textAlign: align, writingDirection: direction },
    scrollContent: { flexGrow: 1 },
    page: { ...containerStyle, paddingBottom: 40 },
    layout: { gap: spacing.xl },
    layoutWide: { flexDirection: rowDir, alignItems: 'stretch' },
    layoutStack: { flexDirection: 'column' },
    panel: {
      backgroundColor: colors.cardBg,
      borderWidth: 1,
      borderColor: colors.cardBorder,
      borderRadius: radii.lg + 2,
      padding: 24,
      ...shadows.soft,
    },
    formPanel: {
      backgroundColor: colors.surface,
      borderColor: withAlpha(colors.accent, 0.18),
    },
    formPanelWide: { flex: 1.05, minWidth: 320 },
    formBody: { marginTop: spacing.xl },
    kickerBadge: {
      alignSelf: isRTL ? 'flex-end' : 'flex-start',
      backgroundColor: colors.accentSoft,
      borderWidth: 1,
      borderColor: withAlpha(colors.accent, 0.16),
      paddingHorizontal: 12,
      paddingVertical: 7,
      borderRadius: radii.pill,
    },
    kicker: { color: colors.accentDark, fontSize: 11, fontFamily: fonts.semiBold, textAlign: align, writingDirection: direction },
    title: { ...typeScale.heading, color: colors.text, marginTop: 16, textAlign: align },
    titleCompact: { fontSize: 26, lineHeight: 36 },
    subtitle: { ...typeScale.bodySmall, color: colors.textSoft, marginTop: 10, textAlign: align, maxWidth: 560 },
    asidePanel: {
      backgroundColor: colors.surfaceAlt,
      borderColor: withAlpha(colors.accent, 0.12),
      justifyContent: 'flex-start',
    },
    asidePanelWide: { flex: 0.95, minWidth: 280 },
    asideKicker: { color: colors.textMuted, fontSize: 10, fontFamily: fonts.semiBold, textAlign: align, writingDirection: direction },
    asideTitle: { color: colors.text, fontSize: 30, lineHeight: 40, fontFamily: fonts.bold, marginTop: 12, textAlign: align, writingDirection: direction },
    asideText: { color: colors.textSoft, fontSize: 12, fontFamily: fonts.medium, lineHeight: 23, marginTop: 10, textAlign: align, writingDirection: direction },
    benefits: { marginTop: spacing.xl, gap: 14 },
    benefitRow: { flexDirection: rowDir, alignItems: 'flex-start', gap: 10 },
    benefitDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.accent, marginTop: 7 },
    benefitText: { flex: 1, color: colors.textSoft, fontSize: 11, fontFamily: fonts.medium, lineHeight: 21, textAlign: align, writingDirection: direction },
    noteCard: {
      marginTop: spacing.xl,
      backgroundColor: withAlpha(colors.surface, 0.9),
      borderWidth: 1,
      borderColor: colors.cardBorder,
      borderRadius: radii.md,
      padding: 18,
    },
    noteTitle: { color: colors.text, fontSize: 13, fontFamily: fonts.bold, textAlign: align, writingDirection: direction },
    noteText: { color: colors.textSoft, fontSize: 11, fontFamily: fonts.medium, lineHeight: 21, marginTop: 8, textAlign: align, writingDirection: direction },
  });
}

// Keep static export for compatibility; screens should prefer useThemedAuthStyles().
export const authStyles = StyleSheet.create({
  card: {},
  cardCompact: {},
  field: { marginBottom: spacing.lg },
  label: { color: '#4B5563', fontSize: 11, fontFamily: fonts.semiBold, marginBottom: 8, textAlign: 'right', writingDirection: 'rtl' },
  input: { minHeight: 52, borderWidth: 1, borderColor: '#D1D5DB', borderRadius: radii.md, paddingHorizontal: 16, backgroundColor: '#FCFCFD', color: '#1F2933', fontFamily: fonts.medium, fontSize: 13, textAlign: 'right', writingDirection: 'rtl' },
  inputRow: { position: 'relative', justifyContent: 'center' },
  inputWithAction: { minHeight: 52, borderWidth: 1, borderColor: '#D1D5DB', borderRadius: radii.md, paddingHorizontal: 16, paddingLeft: 74, backgroundColor: '#FCFCFD', color: '#1F2933', fontFamily: fonts.medium, fontSize: 13, textAlign: 'right', writingDirection: 'rtl' },
  passwordWrap: { position: 'relative', justifyContent: 'center' },
  passwordWrapCompact: {},
  passwordInput: { minHeight: 52, borderWidth: 1, borderColor: '#D1D5DB', borderRadius: radii.md, paddingHorizontal: 16, paddingLeft: 74, backgroundColor: '#FCFCFD', color: '#1F2933', fontFamily: fonts.medium, fontSize: 13, textAlign: 'right', writingDirection: 'rtl' },
  visibilityButton: { position: 'absolute', left: 10, minHeight: 34, paddingHorizontal: 10, justifyContent: 'center', borderRadius: radii.sm, backgroundColor: '#F3F4F6' },
  toggleBtn: { position: 'absolute', left: 10, minHeight: 34, paddingHorizontal: 10, justifyContent: 'center', borderRadius: radii.sm, backgroundColor: '#F3F4F6' },
  toggleBtnCompact: { minHeight: 30, paddingHorizontal: 8 },
  visibilityText: { color: '#4B5563', fontSize: 10, fontFamily: fonts.semiBold, writingDirection: 'rtl' },
  toggleText: { color: '#4B5563', fontSize: 10, fontFamily: fonts.semiBold, writingDirection: 'rtl' },
  helperText: { color: '#6B7280', fontSize: 10, fontFamily: fonts.medium, marginTop: 8, textAlign: 'right', writingDirection: 'rtl' },
  primaryButton: { minHeight: 52, backgroundColor: '#374151', borderRadius: radii.md, alignItems: 'center', justifyContent: 'center', marginTop: spacing.sm },
  primaryButtonPressed: { opacity: 0.9 },
  primaryButtonHover: { opacity: 0.95 },
  primaryButtonDisabled: { opacity: 0.65 },
  primaryButtonText: { color: '#FFFFFF', fontSize: 14, fontFamily: fonts.semiBold, writingDirection: 'rtl' },
  primaryBtn: { minHeight: 52, backgroundColor: '#374151', borderRadius: radii.md, alignItems: 'center', justifyContent: 'center', marginTop: spacing.sm },
  primaryBtnDisabled: { opacity: 0.65 },
  primaryBtnText: { color: '#FFFFFF', fontSize: 14, fontFamily: fonts.semiBold, writingDirection: 'rtl' },
  roleLabel: { color: '#4B5563', fontSize: 11, fontFamily: fonts.semiBold, marginBottom: 8, textAlign: 'right', writingDirection: 'rtl' },
  roleRow: { flexDirection: 'row-reverse', gap: 8, marginBottom: spacing.lg },
  roleRowCompact: { flexDirection: 'column' },
  roleButton: { flex: 1, minHeight: 44, borderWidth: 1, borderColor: '#D1D5DB', borderRadius: radii.md, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 10 },
  roleButtonActive: { borderColor: '#6B7280', backgroundColor: '#F3F4F6' },
  roleButtonHover: { backgroundColor: '#F9FAFB' },
  roleButtonText: { color: '#4B5563', fontSize: 11, fontFamily: fonts.medium, writingDirection: 'rtl', textAlign: 'center' },
  roleButtonTextActive: { color: '#1F2933', fontFamily: fonts.semiBold },
  roleHint: { color: '#6B7280', fontSize: 10, fontFamily: fonts.medium, marginTop: 8, textAlign: 'right', writingDirection: 'rtl' },
  termsRow: { flexDirection: 'row-reverse', alignItems: 'center', gap: 10, marginBottom: spacing.md },
  checkbox: { width: 20, height: 20, borderRadius: 6, borderWidth: 1, borderColor: '#D1D5DB', alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF' },
  checkboxActive: { backgroundColor: '#374151', borderColor: '#374151' },
  checkboxChecked: { backgroundColor: '#374151', borderColor: '#374151' },
  checkboxText: { color: '#FFFFFF', fontSize: 11, fontFamily: fonts.bold },
  checkboxTick: { color: '#FFFFFF', fontSize: 11, fontFamily: fonts.bold },
  termsText: { flex: 1, color: '#4B5563', fontSize: 10, fontFamily: fonts.medium, lineHeight: 18, textAlign: 'right', writingDirection: 'rtl' },
  inlineRow: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 6, marginTop: spacing.lg, alignItems: 'center' },
  footerRow: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 6, marginTop: spacing.lg, alignItems: 'center' },
  inlineText: { color: '#4B5563', fontSize: 11, fontFamily: fonts.medium, textAlign: 'right', writingDirection: 'rtl' },
  footerText: { color: '#4B5563', fontSize: 11, fontFamily: fonts.medium, textAlign: 'right', writingDirection: 'rtl' },
  inlineLink: { color: '#374151', fontSize: 11, fontFamily: fonts.bold, textAlign: 'right', writingDirection: 'rtl' },
  footerLink: { color: '#374151', fontSize: 11, fontFamily: fonts.bold, textAlign: 'right', writingDirection: 'rtl' },
  feedback: { color: '#B24E43', fontSize: 11, fontFamily: fonts.medium, textAlign: 'right', marginTop: spacing.md, writingDirection: 'rtl' },
  message: { paddingHorizontal: 14, paddingVertical: 12, borderRadius: radii.md, marginBottom: spacing.md, borderWidth: 1 },
  error: { backgroundColor: '#FEF2F2', borderColor: '#FECACA' },
  successBox: { backgroundColor: '#ECFDF5', borderColor: '#A7F3D0' },
  errorText: { color: '#B24E43', fontSize: 11, fontFamily: fonts.medium, textAlign: 'right', marginBottom: spacing.md, writingDirection: 'rtl' },
  success: { color: '#1E7A5C', fontSize: 11, fontFamily: fonts.medium, textAlign: 'right', marginTop: spacing.md, writingDirection: 'rtl' },
  successText: { color: '#1E7A5C', fontSize: 11, fontFamily: fonts.medium, textAlign: 'right', marginBottom: spacing.md, writingDirection: 'rtl' },
  note: { color: '#6B7280', fontSize: 10, fontFamily: fonts.medium, lineHeight: 20, marginTop: spacing.lg, textAlign: 'right', writingDirection: 'rtl' },
  divider: { height: 1, backgroundColor: '#D1D5DB', marginVertical: spacing.lg },
  separator: { flexDirection: 'row-reverse', alignItems: 'center', gap: 10, marginTop: spacing.lg },
  separatorLine: { flex: 1, height: 1, backgroundColor: '#D1D5DB' },
  separatorText: { color: '#6B7280', fontSize: 10, fontFamily: fonts.medium, writingDirection: 'rtl' },
  switchText: { color: '#4B5563', fontSize: 11, fontFamily: fonts.medium, marginTop: spacing.lg, textAlign: 'right', writingDirection: 'rtl' },
  switchLink: { color: '#374151', fontSize: 11, fontFamily: fonts.bold, writingDirection: 'rtl' },
  secondaryAction: { alignSelf: 'flex-start', marginTop: spacing.sm },
  secondaryActionText: { color: '#374151', fontSize: 11, fontFamily: fonts.semiBold, writingDirection: 'rtl' },
});

export function useThemedAuthStyles() {
  const { colors } = useTheme();
  return useMemo(() => StyleSheet.create({
    card: {},
    cardCompact: {},
    field: { marginBottom: spacing.lg },
    label: { color: colors.textSoft, fontSize: 12, fontFamily: fonts.semiBold, marginBottom: 8, textAlign: 'right', writingDirection: 'rtl' },
    input: { minHeight: 52, borderWidth: 1, borderColor: colors.inputBorder, borderRadius: radii.md, paddingHorizontal: 16, backgroundColor: colors.inputBg, color: colors.text, fontFamily: fonts.medium, fontSize: 14, textAlign: 'right', writingDirection: 'rtl' },
    inputRow: { position: 'relative', justifyContent: 'center' },
    inputWithAction: { minHeight: 52, borderWidth: 1, borderColor: colors.inputBorder, borderRadius: radii.md, paddingHorizontal: 16, paddingLeft: 78, backgroundColor: colors.inputBg, color: colors.text, fontFamily: fonts.medium, fontSize: 14, textAlign: 'right', writingDirection: 'rtl' },
    passwordWrap: { position: 'relative', justifyContent: 'center' },
    passwordWrapCompact: {},
    passwordInput: { minHeight: 52, borderWidth: 1, borderColor: colors.inputBorder, borderRadius: radii.md, paddingHorizontal: 16, paddingLeft: 78, backgroundColor: colors.inputBg, color: colors.text, fontFamily: fonts.medium, fontSize: 14, textAlign: 'right', writingDirection: 'rtl' },
    visibilityButton: { position: 'absolute', left: 8, minHeight: 36, paddingHorizontal: 12, justifyContent: 'center', borderRadius: radii.sm, backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border },
    toggleBtn: { position: 'absolute', left: 8, minHeight: 36, paddingHorizontal: 12, justifyContent: 'center', borderRadius: radii.sm, backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border },
    toggleBtnCompact: { minHeight: 32, paddingHorizontal: 10 },
    visibilityText: { color: colors.textSoft, fontSize: 10, fontFamily: fonts.semiBold, writingDirection: 'rtl' },
    toggleText: { color: colors.textSoft, fontSize: 10, fontFamily: fonts.semiBold, writingDirection: 'rtl' },
    helperText: { color: colors.textMuted, fontSize: 10, fontFamily: fonts.medium, marginTop: 8, textAlign: 'right', writingDirection: 'rtl' },
    primaryButton: { minHeight: 52, backgroundColor: colors.buttonPrimaryBg, borderRadius: radii.md, alignItems: 'center', justifyContent: 'center', marginTop: spacing.sm, borderWidth: 1, borderColor: withAlpha(colors.accent, 0.2), ...shadows.soft },
    primaryButtonPressed: { opacity: 0.9, transform: [{ scale: 0.995 }] },
    primaryButtonHover: { opacity: 0.96 },
    primaryButtonDisabled: { opacity: 0.6 },
    primaryButtonText: { color: colors.buttonPrimaryText, fontSize: 14, fontFamily: fonts.semiBold, writingDirection: 'rtl' },
    primaryBtn: { minHeight: 52, backgroundColor: colors.buttonPrimaryBg, borderRadius: radii.md, alignItems: 'center', justifyContent: 'center', marginTop: spacing.sm, borderWidth: 1, borderColor: withAlpha(colors.accent, 0.2), ...shadows.soft },
    primaryBtnDisabled: { opacity: 0.6 },
    primaryBtnText: { color: colors.buttonPrimaryText, fontSize: 14, fontFamily: fonts.semiBold, writingDirection: 'rtl' },
    roleLabel: { color: colors.textSoft, fontSize: 12, fontFamily: fonts.semiBold, marginBottom: 8, textAlign: 'right', writingDirection: 'rtl' },
    roleRow: { flexDirection: 'row-reverse', gap: 10, marginBottom: spacing.lg },
    roleRowCompact: { flexDirection: 'column' },
    roleButton: { flex: 1, minHeight: 48, borderWidth: 1, borderColor: colors.border, borderRadius: radii.md, backgroundColor: colors.surfaceAlt, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 10 },
    roleButtonActive: { borderColor: colors.accent, backgroundColor: colors.accentSoft },
    roleButtonHover: { backgroundColor: colors.surface, borderColor: withAlpha(colors.accent, 0.35) },
    roleButtonText: { color: colors.textSoft, fontSize: 12, fontFamily: fonts.medium, writingDirection: 'rtl', textAlign: 'center' },
    roleButtonTextActive: { color: colors.text, fontFamily: fonts.semiBold },
    roleHint: { color: colors.textMuted, fontSize: 10, fontFamily: fonts.medium, marginTop: 8, textAlign: 'right', writingDirection: 'rtl' },
    termsRow: { flexDirection: 'row-reverse', alignItems: 'center', gap: 10, marginBottom: spacing.md, paddingVertical: 4 },
    checkbox: { width: 22, height: 22, borderRadius: 7, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.cardBg },
    checkboxActive: { backgroundColor: colors.buttonPrimaryBg, borderColor: colors.buttonPrimaryBg },
    checkboxChecked: { backgroundColor: colors.buttonPrimaryBg, borderColor: colors.buttonPrimaryBg },
    checkboxText: { color: colors.buttonPrimaryText, fontSize: 12, fontFamily: fonts.bold },
    checkboxTick: { color: colors.buttonPrimaryText, fontSize: 12, fontFamily: fonts.bold },
    termsText: { flex: 1, color: colors.textSoft, fontSize: 11, fontFamily: fonts.medium, lineHeight: 20, textAlign: 'right', writingDirection: 'rtl' },
    inlineRow: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 6, marginTop: spacing.lg, alignItems: 'center' },
    footerRow: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 6, marginTop: spacing.lg, alignItems: 'center' },
    inlineText: { color: colors.textSoft, fontSize: 11, fontFamily: fonts.medium, textAlign: 'right', writingDirection: 'rtl' },
    footerText: { color: colors.textSoft, fontSize: 11, fontFamily: fonts.medium, textAlign: 'right', writingDirection: 'rtl' },
    inlineLink: { color: colors.accentDark, fontSize: 11, fontFamily: fonts.bold, textAlign: 'right', writingDirection: 'rtl' },
    footerLink: { color: colors.accentDark, fontSize: 11, fontFamily: fonts.bold, textAlign: 'right', writingDirection: 'rtl' },
    feedback: { color: colors.danger, fontSize: 11, fontFamily: fonts.medium, textAlign: 'right', marginTop: spacing.md, writingDirection: 'rtl' },
    message: { paddingHorizontal: 14, paddingVertical: 12, borderRadius: radii.md, marginBottom: spacing.md, borderWidth: 1 },
    error: { backgroundColor: withAlpha(colors.danger, 0.08), borderColor: withAlpha(colors.danger, 0.24) },
    successBox: { backgroundColor: withAlpha(colors.success, 0.08), borderColor: withAlpha(colors.success, 0.24) },
    errorText: { color: colors.danger, fontSize: 11, fontFamily: fonts.medium, textAlign: 'right', writingDirection: 'rtl', lineHeight: 19 },
    success: { color: colors.success, fontSize: 11, fontFamily: fonts.medium, textAlign: 'right', marginTop: spacing.md, writingDirection: 'rtl' },
    successText: { color: colors.success, fontSize: 11, fontFamily: fonts.medium, textAlign: 'right', writingDirection: 'rtl', lineHeight: 19 },
    note: { color: colors.textMuted, fontSize: 10, fontFamily: fonts.medium, lineHeight: 20, marginTop: spacing.lg, textAlign: 'right', writingDirection: 'rtl' },
    divider: { height: 1, backgroundColor: colors.border, marginVertical: spacing.lg },
    separator: { flexDirection: 'row-reverse', alignItems: 'center', gap: 10, marginTop: spacing.lg },
    separatorLine: { flex: 1, height: 1, backgroundColor: colors.border },
    separatorText: { color: colors.textMuted, fontSize: 10, fontFamily: fonts.medium, writingDirection: 'rtl' },
    switchText: { color: colors.textSoft, fontSize: 11, fontFamily: fonts.medium, marginTop: spacing.lg, textAlign: 'right', writingDirection: 'rtl' },
    switchLink: { color: colors.accentDark, fontSize: 11, fontFamily: fonts.bold, writingDirection: 'rtl' },
    secondaryAction: { alignSelf: 'flex-start', marginTop: spacing.sm },
    secondaryActionText: { color: colors.accentDark, fontSize: 11, fontFamily: fonts.semiBold, writingDirection: 'rtl' },
  }), [colors]);
}
