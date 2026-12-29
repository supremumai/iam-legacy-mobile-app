import type { ReactNode } from 'react';
import { Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Fonts } from '../../constants/fonts';
import { HEADER_HEIGHT } from '../../constants/layout';
import { useColors } from '../../contexts/ThemeContext';
import { useLanguage } from '../../contexts/LanguageContext';
import IconButton from './IconButton';

/** Top bar of every screen opened on top of the main sections: back, title, actions. */
export default function ScreenHeader({
  title,
  subtitle,
  right,
  onBack,
}: {
  title?: string;
  subtitle?: string;
  right?: ReactNode;
  onBack?: () => void;
}) {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const colors = useColors();
  const { t } = useLanguage();

  const goBack = () => {
    if (onBack) onBack();
    else if (router.canGoBack()) router.back();
    // Opened directly from a link: there is nothing to go back to.
    else router.replace('/' as any);
  };

  return (
    <View style={{ paddingTop: insets.top, backgroundColor: colors.background }}>
      <View
        style={{
          height: HEADER_HEIGHT,
          flexDirection: 'row',
          alignItems: 'center',
          paddingHorizontal: 10,
          gap: 8,
        }}
      >
        <IconButton icon="chevron-back" label={t('common.back')} onPress={goBack} filled />
        <View style={{ flex: 1 }}>
          {title ? (
            <Text
              numberOfLines={1}
              accessibilityRole="header"
              style={{ fontFamily: Fonts.bodySemiBold, fontSize: 18, color: colors.textPrimary }}
            >
              {title}
            </Text>
          ) : null}
          {subtitle ? (
            <Text numberOfLines={1} style={{ fontFamily: Fonts.body, fontSize: 13, color: colors.textMuted }}>
              {subtitle}
            </Text>
          ) : null}
        </View>
        {right}
      </View>
    </View>
  );
}
