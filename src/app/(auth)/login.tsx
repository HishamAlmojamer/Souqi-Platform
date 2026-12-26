import { Link, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Text, TextInput, View } from '@/components/b2b/rn';

import { AuthLayout, useThemedAuthStyles } from '@/components/b2b/AuthLayout';
import { MotionPressable } from '@/components/b2b/motion';
import { colors } from '@/components/b2b/palette';
import { useResponsive } from '@/components/b2b/responsive';
import { homeDestination, safeDestination, withNext } from '@/data/navigation';
import { TwoFactorRequiredError, useAuth } from '@/state/AuthContext';
import { useLanguage } from '@/state/LanguageContext';

type TwoFactorStep = { challenge: string; enrollment: boolean; secret?: string };

export default function LoginScreen() {
  const authStyles = useThemedAuthStyles();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [twoFactor, setTwoFactor] = useState<TwoFactorStep | null>(null);
  const [code, setCode] = useState('');
  const [finalDestination, setFinalDestination] = useState('');
  const { login, completeTwoFactor, startTwoFactorEnrollment } = useAuth();
  const router = useRouter();
  const params = useLocalSearchParams<{ next?: string | string[] }>();
  const next = Array.isArray(params.next) ? params.next[0] : params.next;
  const { isCompact } = useResponsive();
  const { t } = useLanguage();

  async function handleSubmit() {
    setError('');
    setMessage('');
    const normalizedEmail = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      setError(t('auth.emailInvalid'));
      return;
    }
    if (!password) {
      setError(t('auth.passwordRequired'));
      return;
    }
    setSubmitting(true);
    try {
      const session = await login(normalizedEmail, password);
      setMessage(t('auth.loginSuccess'));
      const dest = safeDestination(next, homeDestination(session));
      router.replace(dest as any);
    } catch (requestError) {
      if (requestError instanceof TwoFactorRequiredError) {
        setTwoFactor({
          challenge: requestError.challenge,
          enrollment: requestError.enrollmentRequired,
        });
        setCode('');
        if (requestError.enrollmentRequired) {
          try {
            const enrollment = await startTwoFactorEnrollment(requestError.challenge);
            setTwoFactor({
              challenge: requestError.challenge,
              enrollment: true,
              secret: enrollment.secret,
            });
          } catch (enrollmentError) {
            setError(enrollmentError instanceof Error ? enrollmentError.message : t('auth.loginFailed'));
          }
        }
        return;
      }
      setError(requestError instanceof Error ? requestError.message : t('auth.loginFailed'));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleTwoFactorSubmit() {
    if (!twoFactor) return;
    setError('');
    if (!/^\d{6}$/.test(code.trim())) {
      setError(t('auth.invalidCode'));
      return;
    }
    setSubmitting(true);
    try {
      const result = await completeTwoFactor(twoFactor.challenge, code.trim(), twoFactor.enrollment);
      const destination = safeDestination(next, homeDestination(result));
      if (result.recoveryCodes?.length) {
        setFinalDestination(destination);
        setMessage(`${t('auth.backupCodes')}\n${result.recoveryCodes.join('  ·  ')}`);
        setTwoFactor(null);
        setCode('');
      } else {
        router.replace(destination as any);
      }
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : t('auth.loginFailed'));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout
      title={twoFactor ? t('auth.twoFactorTitle') : t('auth.loginTitle')}
      subtitle={twoFactor ? '' : t('auth.loginSubtitle')}
      asideTitle={t('auth.loginAsideTitle')}
      asideText={t('auth.loginAsideText')}
    >
      <View style={[authStyles.card, isCompact && authStyles.cardCompact]}>
        {error ? <View style={[authStyles.message, authStyles.error]}><Text style={authStyles.errorText}>{error}</Text></View> : null}
        {message ? <View style={[authStyles.message, authStyles.success]}><Text style={authStyles.successText}>{message}</Text></View> : null}

        {twoFactor ? (
          <>
            <Text style={authStyles.label}>
              {twoFactor.enrollment ? t('auth.twoFactorEnrollHint') : t('auth.twoFactorHint')}
            </Text>
            {twoFactor.secret ? (
              <View style={[authStyles.message, authStyles.success]}>
                <Text style={authStyles.successText}>{twoFactor.secret}</Text>
              </View>
            ) : null}
            <View style={authStyles.field}>
              <Text style={authStyles.label}>{t('auth.twoFactorCode')}</Text>
              <TextInput
                style={authStyles.input}
                value={code}
                onChangeText={setCode}
                keyboardType="number-pad"
                maxLength={6}
                placeholder="000000"
                placeholderTextColor={colors.textMuted}
                textAlign="right"
                editable={!submitting}
                onSubmitEditing={() => void handleTwoFactorSubmit()}
                accessibilityLabel={t('auth.twoFactorCode')}
              />
            </View>
            <MotionPressable
              onPress={() => void handleTwoFactorSubmit()}
              disabled={submitting}
              style={[authStyles.primaryBtn, submitting && authStyles.primaryBtnDisabled]}
            >
              <Text style={authStyles.primaryBtnText}>{submitting ? t('auth.loggingIn') : t('auth.verifyCode')}</Text>
            </MotionPressable>
          </>
        ) : finalDestination ? (
          <MotionPressable
            onPress={() => router.replace(finalDestination as any)}
            style={authStyles.primaryBtn}
          >
            <Text style={authStyles.primaryBtnText}>{t('auth.continue')}</Text>
          </MotionPressable>
        ) : (
          <>
            <View style={authStyles.field}>
              <Text style={authStyles.label}>{t('auth.email')}</Text>
              <TextInput
                style={authStyles.input}
                value={email}
                onChangeText={setEmail}
                autoCapitalize="none"
                keyboardType="email-address"
                placeholder="name@company.com"
                placeholderTextColor={colors.textMuted}
                textAlign="right"
                autoCorrect={false}
                editable={!submitting}
                returnKeyType="next"
                autoComplete="email"
                textContentType="emailAddress"
                accessibilityLabel={t('auth.email')}
              />
            </View>

            <View style={authStyles.field}>
              <Text style={authStyles.label}>{t('auth.password')}</Text>
              <View style={[authStyles.passwordWrap, isCompact && authStyles.passwordWrapCompact]}>
                <TextInput
                  style={[authStyles.input, authStyles.passwordInput]}
                  value={password}
                  onChangeText={setPassword}
                  secureTextEntry={!passwordVisible}
                  placeholder={t('auth.passwordPlaceholder')}
                  placeholderTextColor={colors.textMuted}
                  textAlign="right"
                  editable={!submitting}
                  returnKeyType="done"
                  onSubmitEditing={() => void handleSubmit()}
                  autoComplete="password"
                  textContentType="password"
                  accessibilityLabel={t('auth.password')}
                />
                <MotionPressable
                  onPress={() => setPasswordVisible((v) => !v)}
                  style={[authStyles.toggleBtn, isCompact && authStyles.toggleBtnCompact]}
                  hitSlop={8}
                  disabled={submitting}
                  accessibilityRole="button"
                  accessibilityLabel={passwordVisible ? t('auth.hidePassword') : t('auth.showPassword')}
                >
                  <Text style={authStyles.toggleText}>{passwordVisible ? t('auth.hide') : t('auth.show')}</Text>
                </MotionPressable>
              </View>
            </View>

            <MotionPressable onPress={() => void handleSubmit()} disabled={submitting} style={[authStyles.primaryBtn, submitting && authStyles.primaryBtnDisabled]}>
              <Text style={authStyles.primaryBtnText}>{submitting ? t('auth.loggingIn') : t('nav.login')}</Text>
            </MotionPressable>

            <View style={authStyles.footerRow}>
              <Text style={authStyles.footerText}>{t('auth.noAccount')}</Text>
              <Link href={withNext('/register', next) as any} style={authStyles.footerLink}>{t('auth.createAccount')}</Link>
            </View>
          </>
        )}
      </View>
    </AuthLayout>
  );
}
