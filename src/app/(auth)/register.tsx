import { Link, useLocalSearchParams, useRouter } from 'expo-router';
import { useState, useMemo } from 'react';
import { StyleSheet, Text, TextInput, View } from '@/components/b2b/rn';

import { AuthLayout, useThemedAuthStyles } from '@/components/b2b/AuthLayout';
import { MotionPressable } from '@/components/b2b/motion';
import { PasswordStrength, passwordRules } from '@/components/b2b/ui/PasswordStrength';
import { useResponsive } from '@/components/b2b/responsive';
import { safeDestination, withNext } from '@/data/navigation';
import { isEmailAlreadyExistsError, useAuth } from '@/state/AuthContext';
import { useLanguage } from '@/state/LanguageContext';
import { accountProfileFor, effectivePermissions, permissionLabel, type RegistrationKind } from '@/state/permissions';

import { useTheme } from '@/state/ThemeContext';

const ACCOUNT_KIND_OPTIONS: readonly { kind: RegistrationKind; labelKey: string }[] = [
  { kind: 'FACTORY', labelKey: 'auth.kindFactory' },
  { kind: 'TRADING_COMPANY', labelKey: 'auth.kindTradingCompany' },
  { kind: 'SUPPLY_CHAIN', labelKey: 'auth.kindSupplyChain' },
  { kind: 'LOGISTICS', labelKey: 'auth.kindLogistics' },
  { kind: 'CONSULTING_OFFICE', labelKey: 'auth.kindConsultingOffice' },
];

function isValidPhone(value: string) {
  return /^\+?[0-9\s\-()]{8,30}$/.test(value) && value.replace(/\D/g, '').length >= 8;
}

export default function RegisterScreen() {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const authStyles = useThemedAuthStyles();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [registrationKind, setRegistrationKind] = useState<RegistrationKind>('TRADING_COMPANY');
  const [company, setCompany] = useState('');
  const [city, setCity] = useState('');
  const [location, setLocation] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [confirmPasswordVisible, setConfirmPasswordVisible] = useState(false);
  const [error, setError] = useState('');
  const [duplicateEmail, setDuplicateEmail] = useState(false);
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const { register } = useAuth();
  const router = useRouter();
  const params = useLocalSearchParams<{ next?: string | string[] }>();
  const next = Array.isArray(params.next) ? params.next[0] : params.next;
  const { isCompact } = useResponsive();
  const { t } = useLanguage();
  const selectedProfile = accountProfileFor(registrationKind);
  const selectedPermissions = useMemo(
    () => effectivePermissions({ role: 'OWNER', registrationKind }),
    [registrationKind],
  );

  async function handleSubmit() {
    setMessage('');
    setDuplicateEmail(false);
    if (
      !fullName.trim() ||
      !email.trim() ||
      !phone.trim() ||
      !company.trim() ||
      !city.trim() ||
      !location.trim() ||
      !password ||
      !confirmPassword
    ) {
      setError(t('auth.requiredFields'));
      return;
    }
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
      setError(t('auth.emailInvalid'));
      return;
    }
    if (!isValidPhone(phone.trim())) {
      setError(t('auth.phoneInvalid'));
      return;
    }
    if (!Object.values(passwordRules(password)).every(Boolean)) {
      setError(t('auth.passwordWeak'));
      return;
    }
    if (password !== confirmPassword) {
      setError(t('auth.passwordMismatch'));
      return;
    }
    if (!acceptedTerms) {
      setError(t('auth.termsRequired'));
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      await register({
        fullName: fullName.trim(),
        email: email.trim().toLowerCase(),
        phone: phone.trim(),
        registrationKind,
        companyName: company.trim(),
        city: city.trim(),
        location: location.trim(),
        password,
        confirmPassword,
      });
      const destination = safeDestination(next, '/verification');
      router.replace({
        pathname: '/success',
        params: {
          title: t('auth.registerSuccess'),
          body: t('auth.verifyAfterRegister'),
          action: t('auth.verifyAction'),
          next: destination,
        },
      } as any);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : t('auth.registerFailed'));
      setDuplicateEmail(isEmailAlreadyExistsError(requestError));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout
      title={t('auth.registerTitle')}
      subtitle={t('auth.registerSubtitle')}
      asideTitle={t('auth.registerAsideTitle')}
      asideText={t('auth.registerAsideText')}
    >
      <View style={[authStyles.card, isCompact && authStyles.cardCompact]}>
        <View style={authStyles.field}>
          <Text style={authStyles.label}>{t('auth.fullName')}</Text>
          <TextInput
            accessibilityLabel={t('auth.fullName')}
            value={fullName}
            onChangeText={setFullName}
            placeholder={t('auth.fullNamePlaceholder')}
            placeholderTextColor={colors.textMuted}
            autoComplete="name"
            style={authStyles.input}
            textAlign="right"
          />
        </View>

        <View style={authStyles.field}>
          <Text style={authStyles.label}>{t('auth.workEmail')}</Text>
          <TextInput
            accessibilityLabel={t('auth.workEmail')}
            value={email}
            onChangeText={setEmail}
            placeholder="name@company.com"
            placeholderTextColor={colors.textMuted}
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            style={authStyles.input}
            textAlign="right"
          />
        </View>

        <View style={authStyles.field}>
          <Text style={authStyles.label}>{t('auth.phone')}</Text>
          <TextInput
            accessibilityLabel={t('auth.phone')}
            value={phone}
            onChangeText={setPhone}
            placeholder={t('auth.phonePlaceholder')}
            placeholderTextColor={colors.textMuted}
            keyboardType="phone-pad"
            autoComplete="tel"
            style={authStyles.input}
            textAlign="right"
          />
        </View>

        <Text style={authStyles.roleLabel}>{t('auth.establishmentType')}</Text>
        <View style={styles.kindGrid}>
          {ACCOUNT_KIND_OPTIONS.map((option) => {
            const selected = registrationKind === option.kind;
            return (
              <MotionPressable
                key={option.kind}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                onPress={() => setRegistrationKind(option.kind)}
                style={[styles.kindButton, selected && styles.kindButtonActive]}
                pressedStyle={styles.kindButtonActive}
                hoverStyle={styles.kindButtonHover}
              >
                <Text style={[styles.kindButtonText, selected && styles.kindButtonTextActive]}>{t(option.labelKey)}</Text>
              </MotionPressable>
            );
          })}
        </View>

        {selectedProfile ? (
          <View style={styles.kindPreview}>
            <View style={styles.kindPreviewHeader}>
              <Text style={styles.kindPreviewGlyph}>{selectedProfile.glyph}</Text>
              <Text style={styles.kindPreviewTitle}>{selectedProfile.titleAr}</Text>
              <Text style={styles.kindPreviewCount}>{selectedPermissions.length} صلاحية</Text>
            </View>
            <Text style={styles.kindPreviewSummary}>{selectedProfile.summaryAr}</Text>
            <View style={styles.kindPreviewChips}>
              {selectedProfile.highlights.map((permission) => (
                <View key={permission} style={styles.kindPreviewChip}>
                  <Text style={styles.kindPreviewChipText}>{permissionLabel(permission)}</Text>
                </View>
              ))}
            </View>
          </View>
        ) : null}

        <View style={authStyles.field}>
          <Text style={authStyles.label}>{t('auth.company')}</Text>
          <TextInput
            accessibilityLabel={t('auth.company')}
            value={company}
            onChangeText={setCompany}
            placeholder={t('auth.companyPlaceholder')}
            placeholderTextColor={colors.textMuted}
            autoComplete="organization"
            style={authStyles.input}
            textAlign="right"
          />
        </View>

        <View style={authStyles.field}>
          <Text style={authStyles.label}>{t('auth.city')}</Text>
          <TextInput
            accessibilityLabel={t('auth.city')}
            value={city}
            onChangeText={setCity}
            placeholder={t('auth.cityPlaceholder')}
            placeholderTextColor={colors.textMuted}
            style={authStyles.input}
            textAlign="right"
          />
        </View>

        <View style={authStyles.field}>
          <Text style={authStyles.label}>{t('auth.location')}</Text>
          <TextInput
            accessibilityLabel={t('auth.location')}
            value={location}
            onChangeText={setLocation}
            placeholder={t('auth.locationPlaceholder')}
            placeholderTextColor={colors.textMuted}
            autoComplete="street-address"
            style={authStyles.input}
            textAlign="right"
          />
        </View>

        <View style={authStyles.field}>
          <Text style={authStyles.label}>{t('auth.password')}</Text>
          <View style={authStyles.passwordWrap}>
            <TextInput
              accessibilityLabel={t('auth.password')}
              value={password}
              onChangeText={setPassword}
              placeholder={t('auth.passwordHint')}
              placeholderTextColor={colors.textMuted}
              secureTextEntry={!passwordVisible}
              autoComplete="new-password"
              style={authStyles.inputWithAction}
              textAlign="right"
            />
            <MotionPressable accessibilityRole="button" accessibilityLabel={passwordVisible ? t('auth.hidePassword') : t('auth.showPassword')} onPress={() => setPasswordVisible(!passwordVisible)} style={authStyles.visibilityButton}>
              <Text style={authStyles.visibilityText}>{passwordVisible ? t('auth.hide') : t('auth.show')}</Text>
            </MotionPressable>
          </View>
        </View>

        <PasswordStrength value={password} />

        <View style={authStyles.field}>
          <Text style={authStyles.label}>{t('auth.confirmPassword')}</Text>
          <View style={authStyles.passwordWrap}>
            <TextInput
              accessibilityLabel={t('auth.confirmPassword')}
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              placeholder={t('auth.confirmPasswordPlaceholder')}
              placeholderTextColor={colors.textMuted}
              secureTextEntry={!confirmPasswordVisible}
              autoComplete="new-password"
              style={authStyles.inputWithAction}
              textAlign="right"
            />
            <MotionPressable accessibilityRole="button" accessibilityLabel={confirmPasswordVisible ? t('auth.hidePassword') : t('auth.showPassword')} onPress={() => setConfirmPasswordVisible(!confirmPasswordVisible)} style={authStyles.visibilityButton}>
              <Text style={authStyles.visibilityText}>{confirmPasswordVisible ? t('auth.hide') : t('auth.show')}</Text>
            </MotionPressable>
          </View>
          {confirmPassword.length > 0 && password !== confirmPassword ? (
            <Text accessibilityRole="alert" style={styles.mismatchText}>{t('auth.passwordMismatch')}</Text>
          ) : null}
        </View>

        <MotionPressable accessibilityRole="checkbox" accessibilityState={{ checked: acceptedTerms }} onPress={() => setAcceptedTerms(!acceptedTerms)} style={authStyles.termsRow}>
          <View style={[authStyles.checkbox, acceptedTerms && authStyles.checkboxActive]}>
            <Text style={authStyles.checkboxText}>{acceptedTerms ? '✓' : ''}</Text>
          </View>
          <Text style={authStyles.termsText}>{t('auth.terms')}</Text>
        </MotionPressable>

        <MotionPressable accessibilityRole="button" accessibilityState={{ disabled: submitting }} disabled={submitting} onPress={handleSubmit} style={authStyles.primaryButton} pressedStyle={authStyles.primaryButtonPressed} hoverStyle={authStyles.primaryButtonHover}>
          <Text style={authStyles.primaryButtonText}>{submitting ? t('auth.registering') : t('auth.register')}</Text>
        </MotionPressable>
        {error ? (
          <View style={styles.feedbackBox}>
            <Text accessibilityRole="alert" style={authStyles.feedback}>{error}</Text>
            {duplicateEmail ? (
              <Link href={withNext('/login', next) as any} asChild><MotionPressable accessibilityRole="link" glow={false}><Text style={[authStyles.switchLink, styles.feedbackLink]}>{t('auth.emailExistsLink')}</Text></MotionPressable></Link>
            ) : null}
          </View>
        ) : null}
        {message ? <Text accessibilityLiveRegion="polite" style={authStyles.success}>{message}</Text> : null}

        <Text style={authStyles.switchText}>
          {t('auth.haveAccount')}{' '}
          <Link href={withNext('/login', next) as any} asChild><MotionPressable accessibilityRole="link" glow={false}><Text style={authStyles.switchLink}>{t('nav.login')}</Text></MotionPressable></Link>
        </Text>
      </View>
    </AuthLayout>
  );
}

function makeStyles(colors: any) {
  return StyleSheet.create({
  kindGrid: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 8, marginTop: 4, marginBottom: 12 },
  kindButton: {
    minWidth: 140,
    flexGrow: 1,
    flexBasis: '45%',
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceAlt ?? colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  kindButtonActive: { borderColor: colors.accent, backgroundColor: colors.accentSoft },
  kindButtonHover: { borderColor: colors.accent },
  kindButtonText: { color: colors.textSoft, fontSize: 12, fontWeight: '600', textAlign: 'center', writingDirection: 'rtl' },
  kindButtonTextActive: { color: colors.text },
  kindPreview: {
    marginBottom: 12,
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceAlt ?? colors.surface,
  },
  kindPreviewHeader: { flexDirection: 'row-reverse', alignItems: 'center', gap: 8, marginBottom: 6 },
  kindPreviewGlyph: { fontSize: 18, color: colors.accentDark, writingDirection: 'rtl' },
  kindPreviewTitle: { flex: 1, fontSize: 12.5, color: colors.text, fontWeight: '700', textAlign: 'right', writingDirection: 'rtl' },
  kindPreviewCount: { fontSize: 10.5, color: colors.accentDark, fontWeight: '600', writingDirection: 'rtl' },
  kindPreviewSummary: { fontSize: 11, color: colors.textSoft, lineHeight: 18, textAlign: 'right', writingDirection: 'rtl' },
  kindPreviewChips: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 6, marginTop: 9 },
  kindPreviewChip: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  kindPreviewChipText: { fontSize: 10, color: colors.textSoft, writingDirection: 'rtl' },
  mismatchText: { color: colors.danger, fontSize: 11, marginTop: 6, textAlign: 'right', writingDirection: 'rtl' },
  feedbackBox: { marginTop: 10, gap: 4 },
  feedbackLink: { fontSize: 9, textAlign: 'right', writingDirection: 'rtl' },
});
}
