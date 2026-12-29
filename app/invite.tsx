import { Share, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useColors } from '../contexts/ThemeContext';
import { useLanguage } from '../contexts/LanguageContext';
import ScreenHeader from '../components/ui/ScreenHeader';
import Button from '../components/ui/Button';
import { Fonts } from '../constants/fonts';

export default function InviteScreen() {
  const router = useRouter();
  const colors = useColors();
  const { t } = useLanguage();

  const handleShare = async () => {
    try {
      await Share.share({ message: t('invite.message') });
    } catch {
      // user dismissed
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScreenHeader title={t('invite.title')} />

      {/* ── Body ─────────────────────────────────────────────────── */}
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24, width: '100%', maxWidth: 480, alignSelf: 'center' }}>
        <View
          style={{
            width: 80,
            height: 80,
            borderRadius: 40,
            backgroundColor: colors.surface,
            borderWidth: 1,
            borderColor: colors.border,
            alignItems: 'center',
            justifyContent: 'center',
            marginBottom: 24,
          }}
        >
          <Ionicons name="people-outline" size={40} color={colors.gold} />
        </View>

        <Text
          style={{
            fontFamily: Fonts.heading,
            fontSize: 26,
            color: colors.textPrimary,
            textAlign: 'center',
            marginBottom: 12,
          }}
        >
          {t('invite.heading')}
        </Text>
        <Text
          style={{
            fontFamily: Fonts.body,
            fontSize: 16,
            color: colors.textMuted,
            textAlign: 'center',
            lineHeight: 26,
            marginBottom: 36,
          }}
        >
          {t('invite.body')}
        </Text>

        <Button label={t('invite.share_button')} icon="share-outline" onPress={handleShare} style={{ alignSelf: 'stretch' }} />
      </View>
    </View>
  );
}
