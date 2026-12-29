import { useEffect } from 'react';
import { BackHandler, ScrollView, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useLanguage } from '../../../../contexts/LanguageContext';
import BottomBar from '../../../../components/ui/BottomBar';
import Button from '../../../../components/ui/Button';
import ScreenHeader from '../../../../components/ui/ScreenHeader';
import { Fonts } from '../../../../constants/fonts';
import { pageWidth } from '../../../../constants/layout';
import { useColors } from '../../../../contexts/ThemeContext';
import { QUIZ_PASS_THRESHOLD } from '../../../../lib/education';

const XP_AWARD = 25;

export default function QuizResultScreen() {
  const {
    moduleId,
    score,
    total,
    passed,
    nextModuleId,
    courseId,
    moduleTitle,
    attemptNumber,
  } = useLocalSearchParams<{
    moduleId: string;
    score: string;
    total: string;
    passed: string;
    nextModuleId: string;
    courseId: string;
    moduleTitle: string;
    attemptNumber: string;
  }>();
  const { t } = useLanguage();
  const router = useRouter();
  const colors = useColors();

  const scoreNum = parseInt(score ?? '0', 10);
  const totalNum = parseInt(total ?? '1', 10);
  const attemptNum = parseInt(attemptNumber ?? '1', 10);
  const didPass = passed === 'true';
  const hasNext = !!nextModuleId && nextModuleId.length > 0;
  const pct = totalNum > 0 ? Math.round((scoreNum / totalNum) * 100) : 0;
  const barFill = Math.min(Math.max(pct, 0), 100);

  // Always go to course on hardware/gesture back
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      goToCourse();
      return true;
    });
    return () => sub.remove();
  }, [courseId]);

  function goToCourse() {
    if (courseId) {
      router.replace(`/education/course/${courseId}` as any);
    } else {
      router.dismissTo('/education' as any);
    }
  }

  function goToEducation() {
    router.dismissTo('/education' as any);
  }

  function handleRetry() {
    router.replace(`/education/module/${moduleId}/quiz` as any);
  }

  function handleRewatchVideo() {
    router.replace(`/education/module/${moduleId}` as any);
  }

  function handleNextModule() {
    router.replace(`/education/module/${nextModuleId}` as any);
  }

  const thresholdPct = Math.round(QUIZ_PASS_THRESHOLD * 100);

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScreenHeader onBack={goToCourse} />
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ ...pageWidth, paddingHorizontal: 24, paddingBottom: 24, alignItems: 'center' }}
      >
        {/* Icon */}
        <View
          style={{
            width: 80,
            height: 80,
            borderRadius: 40,
            backgroundColor: didPass ? colors.surfaceAlt : colors.surface,
            borderWidth: 1.5,
            borderColor: didPass ? colors.gold : colors.border,
            alignItems: 'center',
            justifyContent: 'center',
            marginTop: 12,
            marginBottom: 18,
          }}
        >
          <Ionicons
            name={didPass ? 'trophy' : 'ribbon-outline'}
            size={36}
            color={didPass ? colors.gold : colors.textMuted}
          />
        </View>

        {/* Headline */}
        <Text
          style={{
            fontFamily: Fonts.heading,
            fontSize: 28,
            color: didPass ? colors.gold : colors.textPrimary,
            textAlign: 'center',
            marginBottom: 8,
          }}
        >
          {didPass
            ? (hasNext ? t('education.module_mastered') : t('education.course_complete_heading'))
            : t('education.almost_there')}
        </Text>

        {/* Module title */}
        {!!moduleTitle && (
          <Text
            style={{
              fontFamily: Fonts.body,
              fontSize: 15,
              color: colors.textMuted,
              textAlign: 'center',
              marginBottom: 20,
            }}
            numberOfLines={2}
          >
            {moduleTitle}
          </Text>
        )}

        {/* Big score % */}
        <Text
          style={{
            fontFamily: Fonts.bodyBold,
            fontSize: 56,
            lineHeight: 64,
            color: didPass ? colors.gold : colors.textPrimary,
            textAlign: 'center',
            marginBottom: 4,
          }}
        >
          {pct}%
        </Text>

        {/* X de Y correctas */}
        <Text
          style={{
            fontFamily: Fonts.bodySemiBold,
            fontSize: 16,
            color: colors.textSecondary,
            textAlign: 'center',
            marginBottom: 20,
          }}
        >
          {t('education.your_score', { score: scoreNum, total: totalNum })}
        </Text>

        {/* Progress bar */}
        <View
          style={{
            width: '100%',
            height: 6,
            borderRadius: 3,
            backgroundColor: colors.surface,
            marginBottom: 16,
            overflow: 'hidden',
          }}
        >
          <View
            style={{
              width: `${barFill}%`,
              height: '100%',
              borderRadius: 3,
              backgroundColor: didPass ? colors.gold : colors.textMuted,
            }}
          />
        </View>

        {/* Attempt label */}
        <Text
          style={{
            fontFamily: Fonts.body,
            fontSize: 13,
            color: colors.textFaint,
            textAlign: 'center',
            marginBottom: 20,
          }}
        >
          {t('education.attempt_label', { n: attemptNum })}
        </Text>

        {didPass ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.surfaceAlt, borderRadius: 99, paddingHorizontal: 16, paddingVertical: 8 }}>
            <Ionicons name="flash" size={16} color={colors.gold} />
            <Text style={{ fontFamily: Fonts.bodySemiBold, fontSize: 15, color: colors.gold }}>
              {t('education.xp_earned', { xp: XP_AWARD })}
            </Text>
          </View>
        ) : (
          <Text style={{ fontFamily: Fonts.body, fontSize: 15, lineHeight: 23, color: colors.textSecondary, textAlign: 'center' }}>
            {t('education.mastery_hint', { pct: thresholdPct })}
          </Text>
        )}
      </ScrollView>
      <BottomBar>
        {didPass ? (
          <Button
            label={hasNext ? t('education.next_module') : t('education.back_to_education')}
            onPress={hasNext ? handleNextModule : goToEducation}
          />
        ) : (
          <>
            <Button label={t('education.retry_quiz')} onPress={handleRetry} />
            <Button label={t('education.rewatch_video')} variant="secondary" onPress={handleRewatchVideo} />
          </>
        )}
        <Button label={t('education.back_to_course')} variant="secondary" onPress={goToCourse} />
      </BottomBar>
    </View>
  );
}
