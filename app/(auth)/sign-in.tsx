import { useState } from 'react';
import { Text, TouchableOpacity } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import CodeStep from '../../components/auth/CodeStep';
import { AuthError, AuthField, AuthShell, TermsLinks } from '../../components/auth/AuthShell';
import Button from '../../components/ui/Button';
import { Fonts } from '../../constants/fonts';
import { useLanguage } from '../../contexts/LanguageContext';
import { useColors } from '../../contexts/ThemeContext';
import { isEmail, normalizeEmail, sendCode } from '../../lib/emailCode';
import { supabase } from '../../lib/supabase';

type Step = 'email' | 'code' | 'password';

export default function SignInScreen() {
  const router = useRouter();
  const colors = useColors();
  const { t } = useLanguage();
  const params = useLocalSearchParams<{ email?: string }>();

  const [step, setStep] = useState<Step>('email');
  const [email, setEmail] = useState(params.email ?? '');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [noAccount, setNoAccount] = useState(false);

  const goTo = (next: Step) => {
    setError('');
    setNoAccount(false);
    setPassword('');
    setStep(next);
  };

  const leave = () => (router.canGoBack() ? router.back() : router.replace('/(auth)/welcome'));
  const createAccount = () => router.replace({ pathname: '/(auth)/sign-up', params: { email: normalizeEmail(email) } });

  const requestCode = async () => {
    const address = normalizeEmail(email);
    setError('');
    setNoAccount(false);
    if (!isEmail(address)) {
      setError(t('auth.email_invalid'));
      return;
    }
    setBusy(true);
    const result = await sendCode(address);
    setBusy(false);
    setEmail(address);
    if (result === 'sent') goTo('code');
    else if (result === 'no_account') setNoAccount(true);
    else setError(t(result === 'too_soon' ? 'auth.code_too_soon' : 'auth.code_send_failed'));
  };

  const signInWithPassword = async () => {
    const address = normalizeEmail(email);
    setError('');
    if (!isEmail(address) || !password) {
      setError(t('auth.email_password_required'));
      return;
    }
    setBusy(true);
    try {
      const { error: signInError } = await supabase.auth.signInWithPassword({ email: address, password });
      if (!signInError) return; // the root layout opens the app
      const wrong = signInError.code === 'invalid_credentials';
      setError(t(wrong ? 'auth.password_wrong' : 'auth.connection_failed'));
    } catch {
      setError(t('auth.connection_failed'));
    }
    setBusy(false);
  };

  if (step === 'code') {
    return <CodeStep email={email} resend={() => sendCode(email)} onBack={() => goTo('email')} />;
  }

  const byPassword = step === 'password';
  const link = { fontFamily: Fonts.bodySemiBold, color: colors.gold };

  return (
    <AuthShell
      title={t('auth.welcome_back')}
      subtitle={t(byPassword ? 'auth.sign_in_subtitle' : 'auth.code_intro')}
      onBack={byPassword ? () => goTo('email') : leave}
    >
      <AuthField
        label={t('auth.email')}
        placeholder={t('auth.email_placeholder')}
        value={email}
        onChangeText={(value) => {
          setEmail(value);
          setNoAccount(false);
        }}
        keyboardType="email-address"
        textContentType="emailAddress"
        autoComplete="email"
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType={byPassword ? 'next' : 'send'}
        onSubmitEditing={byPassword ? undefined : requestCode}
      />
      {byPassword && (
        <AuthField
          label={t('auth.password')}
          placeholder={t('auth.password')}
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          textContentType="password"
          autoComplete="current-password"
          autoCapitalize="none"
          returnKeyType="done"
          onSubmitEditing={signInWithPassword}
        />
      )}

      {!!error && <AuthError>{error}</AuthError>}
      {noAccount && (
        <AuthError>
          {t('auth.no_account_found')}{' '}
          <Text accessibilityRole="link" style={link} onPress={createAccount}>{t('auth.create_one')}</Text>
        </AuthError>
      )}

      <Button
        label={t(byPassword ? 'auth.sign_in' : 'auth.send_code')}
        onPress={byPassword ? signInWithPassword : requestCode}
        busy={busy}
      />

      {/* Members accept the current terms each time they sign in. */}
      <Text style={{ fontFamily: Fonts.body, fontSize: 13, lineHeight: 20, color: colors.textMuted, textAlign: 'center', marginTop: 16 }}>
        <TermsLinks prefix={t('auth.sign_in_terms_prefix')} suffix={t('auth.sign_in_terms_suffix')} />
      </Text>

      <TouchableOpacity onPress={createAccount} accessibilityRole="button" style={{ minHeight: 44, justifyContent: 'center', alignItems: 'center', marginTop: 16 }}>
        <Text style={{ fontFamily: Fonts.body, fontSize: 15, color: colors.textMuted }}>
          {t('auth.no_account')} <Text style={link}>{t('auth.get_started')}</Text>
        </Text>
      </TouchableOpacity>
      <TouchableOpacity
        onPress={() => goTo(byPassword ? 'email' : 'password')}
        disabled={busy}
        accessibilityRole="button"
        style={{ minHeight: 44, justifyContent: 'center', alignItems: 'center' }}
      >
        <Text style={{ fontFamily: Fonts.bodySemiBold, fontSize: 14, color: colors.textSecondary }}>
          {t(byPassword ? 'auth.use_code' : 'auth.use_password')}
        </Text>
      </TouchableOpacity>
    </AuthShell>
  );
}
