import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  SafeAreaView,
  KeyboardAvoidingView,
  ScrollView,
  Platform,
  ActivityIndicator,
  StyleSheet,
} from 'react-native';
import { useState } from 'react';
import { useRouter } from 'expo-router';
import IconButton from '../../components/ui/IconButton';
import { HEADER_HEIGHT } from '../../constants/layout';
import { useColors } from '../../contexts/ThemeContext';
import { useLanguage } from '../../contexts/LanguageContext';
import { PASSWORD_RESET_URL } from '../../lib/recoveryLink';
import { supabase } from '../../lib/supabase';

type FocusedField = 'email' | 'password' | null;

export default function SignInScreen() {
  const router = useRouter();
  const { t } = useLanguage();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const [focused, setFocused] = useState<FocusedField>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [resetSent, setResetSent] = useState(false);
  const colors = useColors();
  const styles = createStyles(colors);

  const fieldBorder = (field: FocusedField) =>
    focused === field ? colors.gold : colors.border;

  async function handleSignIn() {
    setError('');

    if (!email.trim() || !password) {
      setError(t('auth.email_password_required'));
      return;
    }

    setLoading(true);
    const { error: signInError } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    setLoading(false);

    if (signInError) {
      setError(signInError.message);
    }
    // On success, onAuthStateChange in root layout handles redirect to /(tabs)/
  }

  async function handleForgotPassword() {
    if (!email.trim()) {
      setError(t('auth.enter_email_first'));
      return;
    }
    setLoading(true);
    const { error: resetError } = await supabase.auth.resetPasswordForEmail(
      email.trim(),
      { redirectTo: PASSWORD_RESET_URL }
    );
    setLoading(false);
    if (resetError) {
      setError(resetError.message);
    } else {
      setResetSent(true);
    }
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <View style={styles.header}>
          <IconButton icon="chevron-back" label={t('common.back')} onPress={() => router.back()} filled />
        </View>

        <ScrollView
          style={styles.flex}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Title */}
          <Text style={styles.title}>{t('auth.welcome_back')}</Text>
          <Text style={styles.subtitle}>{t('auth.sign_in_subtitle')}</Text>

          <View style={styles.form}>
            {/* Email */}
            <Text style={styles.label}>{t('auth.email')}</Text>
            <TextInput
              style={[styles.input, { borderColor: fieldBorder('email') }]}
              placeholder={t('auth.email_placeholder')}
              placeholderTextColor={colors.textFaint}
              value={email}
              onChangeText={setEmail}
              onFocus={() => setFocused('email')}
              onBlur={() => setFocused(null)}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="next"
            />

            {/* Password */}
            <Text style={styles.label}>{t('auth.password')}</Text>
            <TextInput
              style={[styles.input, { borderColor: fieldBorder('password') }]}
              placeholder={t('auth.password')}
              placeholderTextColor={colors.textFaint}
              value={password}
              onChangeText={setPassword}
              onFocus={() => setFocused('password')}
              onBlur={() => setFocused(null)}
              secureTextEntry
              returnKeyType="done"
              onSubmitEditing={handleSignIn}
            />

            {/* Forgot Password */}
            <TouchableOpacity
              onPress={handleForgotPassword}
              style={styles.forgotContainer}
            >
              <Text style={styles.forgotText}>{t('auth.forgot_password')}</Text>
            </TouchableOpacity>

            {/* Reset sent confirmation */}
            {resetSent && (
              <Text style={styles.successText}>
                {t('auth.reset_sent')}
              </Text>
            )}

            {/* Error */}
            {!!error && <Text style={styles.errorText}>{error}</Text>}

            {/* Submit */}
            <TouchableOpacity
              style={styles.submitButton}
              activeOpacity={0.85}
              onPress={handleSignIn}
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator color={colors.background} />
              ) : (
                <Text style={styles.submitButtonText}>{t('auth.sign_in')}</Text>
              )}
            </TouchableOpacity>

            {/* Terms notice — members accept the current terms each time they sign in */}
            <Text style={styles.termsText}>
              {t('auth.sign_in_terms_prefix')}
              <Text style={styles.termsLink} onPress={() => router.push('/terms' as any)}>
                {t('auth.terms_link')}
              </Text>
              {t('auth.terms_and')}
              <Text style={styles.termsLink} onPress={() => router.push('/privacy' as any)}>
                {t('auth.privacy_link')}
              </Text>
              {t('auth.sign_in_terms_suffix')}
            </Text>

            {/* Footer link */}
            <TouchableOpacity
              style={styles.footerLink}
              onPress={() => router.replace('/(auth)/sign-up')}
            >
              <Text style={styles.footerText}>
                {t('auth.no_account')}{' '}
                <Text style={styles.footerLinkText}>{t('auth.get_started')}</Text>
              </Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function createStyles(colors: ReturnType<typeof useColors>) {
  return StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  flex: {
    flex: 1,
  },
  header: {
    height: HEADER_HEIGHT,
    justifyContent: 'center',
    paddingHorizontal: 10,
  },
  scrollContent: {
    width: '100%',
    maxWidth: 480,
    alignSelf: 'center',
    paddingHorizontal: 24,
    paddingBottom: 48,
  },
  title: {
    fontFamily: 'PlayfairDisplay_700Bold',
    fontSize: 28,
    color: colors.gold,
    marginTop: 8,
  },
  subtitle: {
    fontFamily: 'Inter_400Regular',
    fontSize: 15,
    color: colors.textSecondary,
    marginTop: 4,
    marginBottom: 32,
  },
  form: {
    width: '100%',
  },
  label: {
    fontFamily: 'Inter_600SemiBold',
    fontSize: 14,
    color: colors.textMuted,
    marginBottom: 6,
  },
  input: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 16,
    color: colors.textPrimary,
    fontFamily: 'Inter_400Regular',
    fontSize: 16,
    marginBottom: 20,
  },
  forgotContainer: {
    alignSelf: 'flex-end',
    marginTop: -8,
    marginBottom: 20,
  },
  forgotText: {
    fontFamily: 'Inter_400Regular',
    fontSize: 14,
    color: colors.textMuted,
  },
  errorText: {
    fontFamily: 'Inter_400Regular',
    fontSize: 15,
    color: colors.error,
    marginBottom: 12,
  },
  successText: {
    fontFamily: 'Inter_400Regular',
    fontSize: 15,
    color: colors.gold,
    marginBottom: 12,
  },
  submitButton: {
    backgroundColor: colors.gold,
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: 'center',
    marginTop: 6,
    width: '100%',
  },
  submitButtonText: {
    fontFamily: 'Inter_700Bold',
    fontSize: 16,
    color: colors.background,
  },
  termsText: {
    fontFamily: 'Inter_400Regular',
    fontSize: 13,
    lineHeight: 20,
    color: colors.textMuted,
    textAlign: 'center',
    marginTop: 16,
  },
  termsLink: {
    color: colors.gold,
    textDecorationLine: 'underline',
  },
  footerLink: {
    marginTop: 24,
    alignItems: 'center',
  },
  footerText: {
    fontFamily: 'Inter_400Regular',
    fontSize: 15,
    color: colors.textMuted,
  },
  footerLinkText: {
    fontFamily: 'Inter_600SemiBold',
    color: colors.gold,
  },
  });
}
