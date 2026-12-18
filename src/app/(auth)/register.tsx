import { Link, useLocalSearchParams, useRouter } from 'expo-router';
import { useState, useMemo } from 'react';
import { StyleSheet, Text, TextInput, View } from '@/components/b2b/rn';

import { AuthLayout, useThemedAuthStyles } from '@/components/b2b/AuthLayout';
import { MotionPressable } from '@/components/b2b/motion';
import { useResponsive } from '@/components/b2b/responsive';
import { homeDestination, safeDestination, withNext } from '@/data/navigation';
import { isEmailAlreadyExistsError, useAuth } from '@/state/AuthContext';
import { useLanguage } from '@/state/LanguageContext';

import { useTheme } from '@/state/ThemeContext';

type AccountRole = 'buyer' | 'supplier';

export default function RegisterScreen() {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const authStyles = useThemedAuthStyles();
  const [fullName, setFullName] = useState('');
  const [company, setCompany] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<AccountRole>('buyer');
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [passwordVisible, setPasswordVisible] = useState(false);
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

  async function handleSubmit() {
    setMessage('');
    setDuplicateEmail(false);
    if (!fullName.trim() || !company.trim()) {
      setError(t('auth.nameAndCompanyRequired'));
      return;
    }
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
      setError(t('auth.emailInvalid'));
      return;
    }
    if (password.length < 12) {
      setError(t('auth.passwordShort'));
      return;
    }
    if (!acceptedTerms) {
      setError(t('auth.termsRequired'));
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      const session = await register({ fullName: fullName.trim(), companyName: company.trim(), email: email.trim().toLowerCase(), password, accountType: role });
      setMessage(t('auth.registerSuccess'));
      router.replace(safeDestination(next, homeDestination(session)) as any);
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
        <View style={styles.twoFields}>
          <View style={[authStyles.field, styles.halfField]}>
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
          <View style={[authStyles.field, styles.halfField]}>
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

        <Text style={authStyles.roleLabel}>{t('auth.accountType')}</Text>
        <View style={authStyles.roleRow}>
          <MotionPressable accessibilityRole="radio" accessibilityState={{ selected: role === 'buyer' }} onPress={() => setRole('buyer')} style={[authStyles.roleButton, role === 'buyer' && authStyles.roleButtonActive]} pressedStyle={authStyles.roleButtonActive} hoverStyle={authStyles.roleButtonHover}>
            <Text style={[authStyles.roleButtonText, role === 'buyer' && authStyles.roleButtonTextActive]}>{t('auth.roleBuyer')}</Text>
          </MotionPressable>
          <MotionPressable accessibilityRole="radio" accessibilityState={{ selected: role === 'supplier' }} onPress={() => setRole('supplier')} style={[authStyles.roleButton, role === 'supplier' && authStyles.roleButtonActive]} pressedStyle={authStyles.roleButtonActive} hoverStyle={authStyles.roleButtonHover}>
            <Text style={[authStyles.roleButtonText, role === 'supplier' && authStyles.roleButtonTextActive]}>{t('auth.roleSupplier')}</Text>
          </MotionPressable>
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
  twoFields: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 9 },
  halfField: { flex: 1, minWidth: 150 },
  feedbackBox: { marginTop: 10, gap: 4 },
  feedbackLink: { fontSize: 9, textAlign: 'right', writingDirection: 'rtl' },
});
}