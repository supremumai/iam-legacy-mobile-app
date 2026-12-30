import { useEffect, useRef, useState } from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { Fonts } from '../../constants/fonts';
import { useLanguage } from '../../contexts/LanguageContext';
import { useColors } from '../../contexts/ThemeContext';
import { CODE_LENGTH, RESEND_SECONDS, verifyCode, type SendCodeResult } from '../../lib/emailCode';
import Button from '../ui/Button';
import { AuthError, AuthField, AuthShell } from './AuthShell';

/** Second step of signing in and signing up: the code from the email. */
export default function CodeStep({ email, resend, onBack }: { email: string; resend: () => Promise<SendCodeResult>; onBack: () => void }) {
  const colors = useColors();
  const { t } = useLanguage();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [wait, setWait] = useState(RESEND_SECONDS);
  const verifying = useRef(false);

  useEffect(() => {
    if (wait <= 0) return;
    const timer = setTimeout(() => setWait((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  const verify = async (token: string) => {
    if (verifying.current) return;
    if (token.length !== CODE_LENGTH) {
      setError(t('auth.code_incomplete'));
      return;
    }
    verifying.current = true;
    setBusy(true);
    setError('');
    setInfo('');
    const result = await verifyCode(email, token);
    verifying.current = false;
    // Signed in: stay busy until the root layout replaces this screen.
    if (result === 'ok') return;
    setBusy(false);
    if (result === 'wrong') setCode('');
    setError(t(result === 'wrong' ? 'auth.code_wrong' : 'auth.connection_failed'));
  };

  const change = (value: string) => {
    const digits = value.replace(/\D/g, '').slice(0, CODE_LENGTH);
    setCode(digits);
    if (error) setError('');
    if (digits.length === CODE_LENGTH && digits !== code) verify(digits);
  };

  const sendAgain = async () => {
    setResending(true);
    setError('');
    setInfo('');
    const result = await resend();
    setResending(false);
    if (result === 'sent') {
      setCode('');
      setWait(RESEND_SECONDS);
      setInfo(t('auth.code_resent'));
    } else {
      setError(t(result === 'too_soon' ? 'auth.code_too_soon' : 'auth.code_send_failed'));
    }
  };

  const canResend = wait <= 0 && !resending && !busy;
  const link = { fontFamily: Fonts.bodySemiBold, fontSize: 15 };

  return (
    <AuthShell title={t('auth.code_title')} subtitle={t('auth.code_sent_to', { email })} onBack={onBack}>
      <AuthField
        label={t('auth.code_label')}
        value={code}
        onChangeText={change}
        editable={!busy}
        autoFocus
        keyboardType="number-pad"
        textContentType="oneTimeCode"
        autoComplete="one-time-code"
        style={{ fontFamily: Fonts.bodySemiBold, fontSize: 28, letterSpacing: 10, textAlign: 'center' }}
      />
      {!!error && <AuthError>{error}</AuthError>}
      {!!info && (
        <Text accessibilityLiveRegion="polite" style={{ fontFamily: Fonts.body, fontSize: 15, color: colors.gold, marginBottom: 14 }}>{info}</Text>
      )}
      <Button label={t('auth.sign_in')} onPress={() => verify(code)} busy={busy} disabled={code.length !== CODE_LENGTH} />
      <Text style={{ fontFamily: Fonts.body, fontSize: 14, lineHeight: 20, color: colors.textMuted, textAlign: 'center', marginTop: 20 }}>
        {t('auth.code_spam_hint')}
      </Text>
      <View style={{ alignItems: 'center', marginTop: 8 }}>
        <TouchableOpacity onPress={sendAgain} disabled={!canResend} accessibilityRole="button" style={{ minHeight: 44, justifyContent: 'center' }}>
          <Text style={[link, { color: canResend ? colors.gold : colors.textMuted }]}>
            {wait > 0 ? t('auth.code_resend_wait', { seconds: wait }) : t('auth.code_resend')}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={onBack} disabled={busy} accessibilityRole="button" style={{ minHeight: 44, justifyContent: 'center' }}>
          <Text style={[link, { color: colors.textSecondary }]}>{t('auth.use_other_email')}</Text>
        </TouchableOpacity>
      </View>
    </AuthShell>
  );
}
