import { ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useColors } from '../contexts/ThemeContext';
import { useLanguage } from '../contexts/LanguageContext';
import ScreenHeader from '../components/ui/ScreenHeader';
import { Fonts } from '../constants/fonts';
import { pageWidth } from '../constants/layout';

type IoniconName = React.ComponentProps<typeof Ionicons>['name'];

export default function AboutScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const colors = useColors();
  const { t } = useLanguage();

  const PILLARS: { icon: IoniconName; titleKey: string; descKey: string }[] = [
    { icon: 'flame-outline', titleKey: 'about.pillar_purpose_title', descKey: 'about.pillar_purpose_desc' },
    { icon: 'people-outline', titleKey: 'about.pillar_community_title', descKey: 'about.pillar_community_desc' },
    { icon: 'trending-up-outline', titleKey: 'about.pillar_growth_title', descKey: 'about.pillar_growth_desc' },
  ];

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScreenHeader title={t('about.title')} />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ ...pageWidth, paddingBottom: insets.bottom + 48 }}
      >
        {/* ── Hero ─────────────────────────────────────────────── */}
        <View
          style={{
            alignItems: 'center',
            paddingTop: 12,
            paddingBottom: 28,
            paddingHorizontal: 24,
            borderBottomWidth: 1,
            borderBottomColor: colors.borderSubtle,
          }}
        >
          <Text
            style={{
              fontFamily: Fonts.heading,
              fontSize: 34,
              color: colors.gold,
              textAlign: 'center',
                marginBottom: 16,
            }}
          >
            {t('about.hero_title')}
          </Text>
          <Text
            style={{
              fontFamily: Fonts.body,
              fontSize: 16,
              color: colors.textMuted,
              textAlign: 'center',
              lineHeight: 26,
            }}
          >
            {t('about.hero_subtitle')}
          </Text>
        </View>

        {/* ── Mission & Vision ─────────────────────────────────── */}
        <View style={{ paddingHorizontal: 16, marginTop: 24 }}>
          <Text
            style={{
              fontFamily: Fonts.bodySemiBold, fontSize: 18, color: colors.textPrimary,
              marginBottom: 12,
            }}
          >
            {t('about.section_mission')}
          </Text>
          <Text
            style={{
              fontFamily: Fonts.body,
              fontSize: 16,
              color: colors.textSecondary,
              lineHeight: 26,
              marginBottom: 28,
            }}
          >
            {t('about.mission_text')}
          </Text>

          <Text
            style={{
              fontFamily: Fonts.bodySemiBold, fontSize: 18, color: colors.textPrimary,
              marginBottom: 12,
            }}
          >
            {t('about.section_vision')}
          </Text>
          <Text
            style={{
              fontFamily: Fonts.body,
              fontSize: 16,
              color: colors.textSecondary,
              lineHeight: 26,
            }}
          >
            {t('about.vision_text')}
          </Text>
        </View>

        {/* ── The 3 Pillars ────────────────────────────────────── */}
        <Text
          style={{
            fontFamily: Fonts.bodySemiBold, fontSize: 18, color: colors.textPrimary,
            paddingHorizontal: 16,
            marginTop: 28,
            marginBottom: 12,
          }}
        >
          {t('about.section_pillars')}
        </Text>

        <View style={{ paddingHorizontal: 16, gap: 12 }}>
          {PILLARS.map((p) => (
            <View
              key={p.titleKey}
              style={{
                backgroundColor: colors.surface,
                borderRadius: 14,
                padding: 16,
                flexDirection: 'row',
                gap: 16,
              }}
            >
              <View
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: 22,
                  backgroundColor: colors.surfaceAlt,
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                <Ionicons name={p.icon} size={22} color={colors.gold} />
              </View>
              <View style={{ flex: 1 }}>
                <Text
                  style={{
                    fontFamily: Fonts.bodySemiBold,
                    fontSize: 16,
                    color: colors.textPrimary,
                    marginBottom: 6,
                  }}
                >
                  {t(p.titleKey)}
                </Text>
                <Text
                  style={{
                    fontFamily: Fonts.body,
                    fontSize: 15,
                    color: colors.textMuted,
                    lineHeight: 24,
                  }}
                >
                  {t(p.descKey)}
                </Text>
              </View>
            </View>
          ))}
        </View>

        {/* ── Founder ──────────────────────────────────────────── */}
        <Text
          style={{
            fontFamily: Fonts.bodySemiBold, fontSize: 18, color: colors.textPrimary,
            paddingHorizontal: 16,
            marginTop: 28,
            marginBottom: 12,
          }}
        >
          {t('about.section_founder')}
        </Text>

        <View
          style={{
            marginHorizontal: 16,
            backgroundColor: colors.surface,
            borderRadius: 14,
            padding: 16,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 16,
          }}
        >
          <View
            style={{
              width: 56,
              height: 56,
              borderRadius: 28,
              backgroundColor: colors.surfaceAlt,
              alignItems: 'center',
              justifyContent: 'center',
              borderWidth: 1,
              borderColor: colors.gold,
            }}
          >
            <Text style={{ fontFamily: Fonts.heading, fontSize: 22, color: colors.gold }}>J</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text
              style={{ fontFamily: Fonts.bodySemiBold, fontSize: 16, color: colors.textPrimary }}
            >
              {t('about.founder_name')}
            </Text>
            <Text
              style={{
                fontFamily: Fonts.body,
                fontSize: 14,
                color: colors.textMuted,
                marginTop: 2,
                lineHeight: 22,
              }}
            >
              {t('about.founder_bio')}
            </Text>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}
