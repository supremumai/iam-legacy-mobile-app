import { Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Fonts } from '../../constants/fonts';
import { GUTTER } from '../../constants/layout';
import { useColors } from '../../contexts/ThemeContext';
import { useLanguage } from '../../contexts/LanguageContext';
import type { ContinueLearningResult } from '../../lib/education';

interface Props {
  item: ContinueLearningResult;
}

export default function ContinueLearningCard({ item }: Props) {
  const router = useRouter();
  const { t } = useLanguage();
  const colors = useColors();
  const isQuiz = item.videoWatched;
  const iconName: React.ComponentProps<typeof Ionicons>['name'] = isQuiz
    ? 'ribbon-outline'
    : 'play-circle-outline';
  const iconColor = isQuiz ? colors.success : colors.gold;
  const iconBg = isQuiz ? colors.successBg : colors.surfaceAlt;
  const subtitle = t('education.continue_subtitle', {
    course: item.courseTitle,
    n: item.moduleOrderIndex + 1,
  });

  // A watched video leaves the quiz as the next step.
  const target = `/education/module/${item.moduleId}${isQuiz ? '/quiz' : ''}`;

  return (
    <TouchableOpacity
      onPress={() => router.push(target as any)}
      activeOpacity={0.75}
      accessibilityRole="button"
      style={{
        marginHorizontal: GUTTER,
        borderRadius: 16,
        backgroundColor: colors.surface,
        flexDirection: 'row',
        alignItems: 'center',
        padding: 14,
        gap: 14,
      }}
    >
      <View
        style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: iconBg, alignItems: 'center', justifyContent: 'center' }}
      >
        <Ionicons name={iconName} size={24} color={iconColor} />
      </View>
      <View style={{ flex: 1 }}>
        <Text numberOfLines={1} style={{ fontFamily: Fonts.bodySemiBold, fontSize: 16, color: colors.textPrimary }}>
          {item.moduleTitle}
        </Text>
        <Text numberOfLines={1} style={{ fontFamily: Fonts.body, fontSize: 14, lineHeight: 20, color: colors.textMuted }}>
          {subtitle}
        </Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color={colors.textFaint} />
    </TouchableOpacity>
  );
}
