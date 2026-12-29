import type { ReactNode } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { useRouter } from 'expo-router';
import { GUTTER, pageWidth } from '../constants/layout';
import { useColors } from '../contexts/ThemeContext';
import { useLanguage } from '../contexts/LanguageContext';
import { SimModal } from './SimModal';
import BottomBar from './ui/BottomBar';
import ScreenHeader from './ui/ScreenHeader';

const STEPS = 7;

/** Shell of every simulator step: title, progress, scrolling content, and the next action pinned below. */
export default function SimStage({
  step,
  title,
  onBack,
  footer,
  loading = false,
  error,
  onCloseError,
  children,
}: {
  step: number;
  title: string;
  onBack?: () => void;
  footer?: ReactNode;
  loading?: boolean;
  error?: string | null;
  onCloseError?: () => void;
  children?: ReactNode;
}) {
  const colors = useColors();
  const router = useRouter();
  const { t } = useLanguage();
  // A deal that failed to load leaves nothing to show, so closing the message goes back.
  const closeError = onCloseError ?? (() => router.back());

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.background }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <SimModal visible={!!error} message={error ?? ''} onClose={closeError} />
      <ScreenHeader title={title} subtitle={t('simulator.step_of', { step, total: STEPS })} onBack={onBack} />
      <View style={{ ...pageWidth, flexDirection: 'row', gap: 4, paddingHorizontal: GUTTER, paddingTop: 4, paddingBottom: 12 }}>
        {Array.from({ length: STEPS }, (_, i) => (
          <View
            key={i}
            style={{ flex: 1, height: 4, borderRadius: 2, backgroundColor: i < step ? colors.gold : colors.surfaceAlt }}
          />
        ))}
      </View>
      {loading ? (
        <ActivityIndicator color={colors.gold} size="large" style={{ marginTop: 64 }} />
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ ...pageWidth, paddingHorizontal: GUTTER, paddingTop: 4, paddingBottom: 24 }}
        >
          {children}
        </ScrollView>
      )}
      {footer && !loading ? <BottomBar>{footer}</BottomBar> : null}
    </KeyboardAvoidingView>
  );
}
