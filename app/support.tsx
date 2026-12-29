import { useState } from 'react';
import { Linking, ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useColors } from '../contexts/ThemeContext';
import { useLanguage } from '../contexts/LanguageContext';
import ScreenHeader from '../components/ui/ScreenHeader';
import { Fonts } from '../constants/fonts';
import { pageWidth } from '../constants/layout';

function FaqItem({ q, a, colors }: { q: string; a: string; colors: any }) {
  const [open, setOpen] = useState(false);
  return (
    <TouchableOpacity
      onPress={() => setOpen((v) => !v)}
      activeOpacity={0.75}
      style={{
        borderBottomWidth: 1,
        borderBottomColor: colors.borderSubtle,
        paddingVertical: 16,
        paddingHorizontal: 16,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Text
          style={{
            fontFamily: Fonts.bodySemiBold,
            fontSize: 16,
            color: colors.textPrimary,
            flex: 1,
          }}
        >
          {q}
        </Text>
        <Ionicons
          name={open ? 'chevron-up' : 'chevron-down'}
          size={18}
          color={colors.textMuted}
        />
      </View>
      {open && (
        <Text
          style={{
            fontFamily: Fonts.body,
            fontSize: 15,
            color: colors.textMuted,
            lineHeight: 24,
            marginTop: 10,
          }}
        >
          {a}
        </Text>
      )}
    </TouchableOpacity>
  );
}

export default function SupportScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const colors = useColors();
  const { t } = useLanguage();

  const FAQ = [
    { q: t('support.faq_edit_profile_q'), a: t('support.faq_edit_profile_a') },
    { q: t('support.faq_post_q'), a: t('support.faq_post_a') },
    { q: t('support.faq_points_q'), a: t('support.faq_points_a') },
    { q: t('support.faq_language_q'), a: t('support.faq_language_a') },
  ];

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScreenHeader title={t('support.title')} />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ ...pageWidth, paddingBottom: insets.bottom + 40 }}
      >
        {/* ── FAQ section ──────────────────────────────────────── */}
        <Text
          style={{
            fontFamily: Fonts.bodySemiBold, fontSize: 18, color: colors.textPrimary,
            paddingHorizontal: 16,
            marginTop: 8,
            marginBottom: 10,
          }}
        >
          {t('support.section_faq')}
        </Text>

        <View
          style={{
            marginHorizontal: 16,
            backgroundColor: colors.surface,
            borderRadius: 14,
            overflow: 'hidden',
          }}
        >
          {FAQ.map((item, i) => (
            <FaqItem key={i} q={item.q} a={item.a} colors={colors} />
          ))}
        </View>

        {/* ── Contact section ──────────────────────────────────── */}
        <Text
          style={{
            fontFamily: Fonts.bodySemiBold, fontSize: 18, color: colors.textPrimary,
            paddingHorizontal: 16,
            marginTop: 28,
            marginBottom: 10,
          }}
        >
          {t('support.section_contact')}
        </Text>

        <View
          style={{
            marginHorizontal: 16,
            backgroundColor: colors.surface,
            borderRadius: 14,
            overflow: 'hidden',
          }}
        >
          <TouchableOpacity
            onPress={() => Linking.openURL(`mailto:${t('support.contact_email')}`)}
            activeOpacity={0.7}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              paddingVertical: 16,
              paddingHorizontal: 16,
              gap: 14,
            }}
          >
            <Ionicons name="mail-outline" size={20} color={colors.textSecondary} />
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: Fonts.bodySemiBold, fontSize: 16, color: colors.textPrimary }}>
                {t('support.contact_name')}
              </Text>
              <Text style={{ fontFamily: Fonts.body, fontSize: 14, color: colors.textMuted, marginTop: 2 }}>
                {t('support.contact_email')}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
          </TouchableOpacity>
        </View>
      </ScrollView>
    </View>
  );
}
