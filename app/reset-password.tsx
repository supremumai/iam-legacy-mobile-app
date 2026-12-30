import { useState } from 'react';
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
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLanguage } from '../contexts/LanguageContext';
import { useColors } from '../contexts/ThemeContext';
import ScreenHeader from '../components/ui/ScreenHeader';
import { Fonts } from '../constants/fonts';
import { pageWidth } from '../constants/layout';
import { supabase } from '../lib/supabase';

/** Sets or changes the optional password. Opened from Settings by a signed-in member. */
export default function ResetPasswordScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const colors = useColors();
  const { t } = useLanguage();

  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  const leave = () => (router.canGoBack() ? router.back() : router.replace('/(drawer)/(tabs)/'));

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
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 16,
    color: colors.textPrimary,
    fontFamily: Fonts.body,
    fontSize: 16,
    marginBottom: 20,
  };

  const button = (label: string, onPress: () => void, busy = false) => (
    <TouchableOpacity
      onPress={onPress}
      disabled={busy}
      activeOpacity={0.85}
      style={{ backgroundColor: colors.gold, borderRadius: 14, paddingVertical: 16, alignItems: 'center', opacity: busy ? 0.6 : 1 }}
    >
      {busy ? (
        <ActivityIndicator color={colors.background} />
      ) : (
        <Text style={{ fontFamily: Fonts.bodyBold, fontSize: 16, color: colors.background }}>{label}</Text>
      )}
    </TouchableOpacity>
  );

  const message = (text: string) => (
    <Text style={{ fontFamily: Fonts.body, fontSize: 16, color: colors.textSecondary, lineHeight: 25, marginBottom: 24 }}>{text}</Text>
  );

  let body: React.ReactNode;
  if (done) {
    body = (
      <>
        {message(t('auth.reset_done'))}
        {button(t('auth.reset_continue'), leave)}
      </>
    );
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
          <Text style={{ fontFamily: Fonts.body, fontSize: 15, color: colors.error, marginBottom: 12 }}>{error}</Text>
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
      <ScreenHeader onBack={leave} />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ ...pageWidth, maxWidth: 480, paddingHorizontal: 24, paddingBottom: insets.bottom + 40 }}
      >
        <Text style={{ fontFamily: Fonts.heading, fontSize: 28, color: colors.gold, marginTop: 4, marginBottom: 24 }}>
          {t('auth.reset_title')}
        </Text>
        {body}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
