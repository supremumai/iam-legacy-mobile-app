import { KeyboardAvoidingView, Platform, ScrollView, Text, TextInput, View, type TextInputProps } from 'react-native';
import { useState, type ReactNode, type Ref } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Fonts } from '../../constants/fonts';
import { useLanguage } from '../../contexts/LanguageContext';
import { useColors } from '../../contexts/ThemeContext';
import ScreenHeader from '../ui/ScreenHeader';

/** Page frame shared by the sign-in and sign-up steps. */
export function AuthShell({ title, subtitle, onBack, children }: { title: string; subtitle: string; onBack: () => void; children: ReactNode }) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.background }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScreenHeader onBack={onBack} />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          width: '100%',
          maxWidth: 480,
          alignSelf: 'center',
          paddingHorizontal: 24,
          paddingBottom: insets.bottom + 40,
        }}
      >
        <Text accessibilityRole="header" style={{ fontFamily: Fonts.heading, fontSize: 28, color: colors.gold, marginTop: 8 }}>{title}</Text>
        <Text style={{ fontFamily: Fonts.body, fontSize: 15, lineHeight: 22, color: colors.textSecondary, marginTop: 6, marginBottom: 28 }}>
          {subtitle}
        </Text>
        {children}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

export function AuthField({ label, style, inputRef, ...input }: TextInputProps & { label: string; inputRef?: Ref<TextInput> }) {
  const colors = useColors();
  const [focused, setFocused] = useState(false);
  return (
    <View style={{ marginBottom: 20 }}>
      <Text style={{ fontFamily: Fonts.bodySemiBold, fontSize: 14, color: colors.textMuted, marginBottom: 6 }}>{label}</Text>
      <TextInput
        ref={inputRef}
        accessibilityLabel={label}
        placeholderTextColor={colors.textFaint}
        {...input}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        style={[
          {
            backgroundColor: colors.surface,
            borderWidth: 1,
            borderColor: focused ? colors.gold : colors.border,
            borderRadius: 14,
            paddingHorizontal: 16,
            paddingVertical: 16,
            color: colors.textPrimary,
            fontFamily: Fonts.body,
            fontSize: 16,
          },
          style,
        ]}
      />
    </View>
  );
}

export function AuthError({ children }: { children: ReactNode }) {
  const colors = useColors();
  return (
    <Text accessibilityRole="alert" style={{ fontFamily: Fonts.body, fontSize: 15, lineHeight: 22, color: colors.error, marginBottom: 14 }}>
      {children}
    </Text>
  );
}

/** Terms and privacy links, shared by both forms so the wording can't drift apart. */
export function TermsLinks({ prefix, suffix = '' }: { prefix: string; suffix?: string }) {
  const colors = useColors();
  const router = useRouter();
  const { t } = useLanguage();
  const link = { fontFamily: Fonts.bodySemiBold, color: colors.gold, textDecorationLine: 'underline' as const };
  return (
    <>
      {prefix}
      <Text accessibilityRole="link" style={link} onPress={() => router.push('/terms' as any)}>{t('auth.terms_link')}</Text>
      {t('auth.terms_and')}
      <Text accessibilityRole="link" style={link} onPress={() => router.push('/privacy' as any)}>{t('auth.privacy_link')}</Text>
      {suffix}
    </>
  );
}
