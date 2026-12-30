import { useState } from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import CodeStep from '../../components/auth/CodeStep';
import { AuthError, AuthField, AuthShell, TermsLinks } from '../../components/auth/AuthShell';
import Button from '../../components/ui/Button';
import { Fonts } from '../../constants/fonts';
import { useLanguage } from '../../contexts/LanguageContext';
import { useColors } from '../../contexts/ThemeContext';
import { isEmail, normalizeEmail, sendCode } from '../../lib/emailCode';

export default function SignUpScreen() {
  const router = useRouter();
  const colors = useColors();
  const { t, locale } = useLanguage();
  const params = useLocalSearchParams<{ email?: string }>();

  const [step, setStep] = useState<'form' | 'code'>('form');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState(params.email ?? '');
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const leave = () => (router.canGoBack() ? router.back() : router.replace('/(auth)/welcome'));

  // `locale` also picks the language of the code email.
  const send = (address: string) =>
    sendCode(address, { full_name: fullName.trim(), locale, terms_accepted_at: new Date().toISOString() });

  const submit = async () => {
    const address = normalizeEmail(email);
    setError('');
    if (!fullName.trim() || !address) {
      setError(t('auth.all_required'));
      return;
    }
    if (!isEmail(address)) {
      setError(t('auth.email_invalid'));
      return;
    }
    if (!acceptedTerms) {
      setError(t('auth.terms_required'));
      return;
    }
    setBusy(true);
    const result = await send(address);
    setBusy(false);
    setEmail(address);
    if (result === 'sent') setStep('code');
    else setError(t(result === 'too_soon' ? 'auth.code_too_soon' : 'auth.code_send_failed'));
  };

  if (step === 'code') {
    return <CodeStep email={email} resend={() => send(email)} onBack={() => setStep('form')} />;
  }

  return (
    <AuthShell title={t('auth.create_account')} subtitle={t('auth.sign_up_intro')} onBack={leave}>
      <AuthField
        label={t('auth.full_name')}
        placeholder={t('auth.full_name')}
        value={fullName}
        onChangeText={setFullName}
        maxLength={80}
        textContentType="name"
        autoComplete="name"
        autoCapitalize="words"
        returnKeyType="next"
      />
      <AuthField
        label={t('auth.email')}
        placeholder={t('auth.email_placeholder')}
        value={email}
        onChangeText={setEmail}
        keyboardType="email-address"
        textContentType="emailAddress"
        autoComplete="email"
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="done"
      />

      {/* Required before the account can be created. */}
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', marginBottom: 18 }}>
        <TouchableOpacity
          onPress={() => setAcceptedTerms((v) => !v)}
          activeOpacity={0.7}
          hitSlop={{ top: 11, bottom: 11, left: 11, right: 11 }}
          accessibilityRole="checkbox"
          accessibilityLabel={`${t('auth.terms_prefix')}${t('auth.terms_link')}${t('auth.terms_and')}${t('auth.privacy_link')}`}
          accessibilityState={{ checked: acceptedTerms }}
          style={{
            width: 22,
            height: 22,
            borderWidth: 1.5,
            borderRadius: 6,
            alignItems: 'center',
            justifyContent: 'center',
            marginRight: 12,
            marginTop: 1,
            borderColor: acceptedTerms ? colors.gold : colors.textMuted,
            backgroundColor: acceptedTerms ? colors.gold : 'transparent',
          }}
        >
          {acceptedTerms ? <Ionicons name="checkmark" size={16} color={colors.background} /> : null}
        </TouchableOpacity>
        <Text style={{ flex: 1, fontFamily: Fonts.body, fontSize: 14, lineHeight: 22, color: colors.textMuted }}>
          <TermsLinks prefix={t('auth.terms_prefix')} />
        </Text>
      </View>

      {!!error && <AuthError>{error}</AuthError>}
      <Button label={t('auth.create_and_send_code')} onPress={submit} busy={busy} disabled={!acceptedTerms} />

      <TouchableOpacity
        onPress={() => router.replace({ pathname: '/(auth)/sign-in', params: { email: normalizeEmail(email) } })}
        accessibilityRole="button"
        style={{ minHeight: 44, justifyContent: 'center', alignItems: 'center', marginTop: 16 }}
      >
        <Text style={{ fontFamily: Fonts.body, fontSize: 15, color: colors.textMuted }}>
          {t('auth.have_account')} <Text style={{ fontFamily: Fonts.bodySemiBold, color: colors.gold }}>{t('auth.sign_in')}</Text>
        </Text>
      </TouchableOpacity>
    </AuthShell>
  );
}
