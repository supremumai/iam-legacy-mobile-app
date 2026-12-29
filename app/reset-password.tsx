import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import * as Linking from 'expo-linking';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { useColors } from '../contexts/ThemeContext';
import { Fonts } from '../constants/fonts';
import { parseRecoveryLink } from '../lib/recoveryLink';
import { supabase } from '../lib/supabase';

// useURL keeps returning the launch URL, so remember links already used: opening
// this screen again from Settings must not replay an old recovery token.
const handledLinks = new Set<string>();

/**
 * Sets a new password. Reached from the reset email (the link carries a recovery
 * session) or from Settings (the member is already signed in).
 */
export default function ResetPasswordScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const colors = useColors();
  const { t } = useLanguage();
  const { session } = useAuth();
  const url = Linking.useURL();

  const [verifying, setVerifying] = useState(false);
  const [linkFailed, setLinkFailed] = useState(false);
  const [waitedForLink, setWaitedForLink] = useState(false);
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (!url || handledLinks.has(url)) return;
    const link = parseRecoveryLink(url);
    if (!link) return;
    handledLinks.add(url);
    if ('error' in link) {
      setLinkFailed(true);
      return;
    }
    setLinkFailed(false);
    setVerifying(true);
    supabase.auth
      .setSession(link)
      .then(({ error: sessionError }) => setLinkFailed(!!sessionError))
      .catch(() => setLinkFailed(true))
      .finally(() => setVerifying(false));
  }, [url]);

  useEffect(() => {
    const timer = setTimeout(() => setWaitedForLink(true), 3000);
    return () => clearTimeout(timer);
  }, []);

  const leave = () => router.replace((session ? '/(drawer)/(tabs)/' : '/(auth)/sign-in') as any);

  const save = async () => {
    setError('');
    if (password.length < 6) {
      setError(t('auth.password_short'));
      return;
    }
    if (password !== confirm) {
      setError(t('auth.passwords_mismatch'));
      return;
    }
    setSaving(true);
    try {
      const { error: updateError } = await supabase.auth.updateUser({ password });
      if (updateError) setError(updateError.message);
      else setDone(true);
    } catch {
      setError(t('common.unknown_error'));
    } finally {
      setSaving(false);
    }
  };

  const inputStyle = {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 16,
    color: colors.textPrimary,
    fontFamily: Fonts.body,
    fontSize: 15,
    marginBottom: 20,
  };

  const button = (label: string, onPress: () => void, busy = false) => (
    <TouchableOpacity
      onPress={onPress}
      disabled={busy}
      activeOpacity={0.85}
      style={{ backgroundColor: colors.gold, borderRadius: 8, paddingVertical: 16, alignItems: 'center', opacity: busy ? 0.6 : 1 }}
    >
      {busy ? (
        <ActivityIndicator color={colors.background} />
      ) : (
        <Text style={{ fontFamily: Fonts.bodyBold, fontSize: 16, color: colors.background }}>{label}</Text>
      )}
    </TouchableOpacity>
  );

  const message = (text: string) => (
    <Text style={{ fontFamily: Fonts.body, fontSize: 15, color: colors.textSecondary, lineHeight: 23, marginBottom: 24 }}>{text}</Text>
  );

  let body: React.ReactNode;
  if (done) {
    body = (
      <>
        {message(t('auth.reset_done'))}
        {button(t('auth.reset_continue'), leave)}
      </>
    );
  } else if (linkFailed || (!session && !verifying && waitedForLink)) {
    body = (
      <>
        {message(t('auth.reset_link_invalid'))}
        {button(t('auth.reset_back'), leave)}
      </>
    );
  } else if (verifying || !session) {
    body = <ActivityIndicator color={colors.gold} size="large" style={{ marginTop: 40 }} />;
  } else {
    body = (
      <>
        <TextInput
          style={inputStyle}
          placeholder={t('auth.reset_new_password')}
          placeholderTextColor={colors.textFaint}
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          autoCapitalize="none"
          textContentType="newPassword"
        />
        <TextInput
          style={inputStyle}
          placeholder={t('auth.confirm_password')}
          placeholderTextColor={colors.textFaint}
          value={confirm}
          onChangeText={setConfirm}
          secureTextEntry
          autoCapitalize="none"
          textContentType="newPassword"
          onSubmitEditing={save}
        />
        {!!error && (
          <Text style={{ fontFamily: Fonts.body, fontSize: 14, color: colors.error, marginBottom: 12 }}>{error}</Text>
        )}
        {button(t('auth.reset_save'), save, saving)}
      </>
    );
  }

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.background }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingTop: insets.top + 12, paddingHorizontal: 24, paddingBottom: insets.bottom + 40 }}
      >
        <TouchableOpacity
          onPress={() => (router.canGoBack() ? router.back() : leave())}
          activeOpacity={0.7}
          hitSlop={10}
          style={{ alignSelf: 'flex-start' }}
        >
          <Ionicons name="chevron-back" size={26} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={{ fontFamily: Fonts.heading, fontSize: 28, color: colors.gold, marginTop: 16, marginBottom: 24 }}>
          {t('auth.reset_title')}
        </Text>
        {body}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
