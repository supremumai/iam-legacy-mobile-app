import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../../../contexts/AuthContext';
import { useLanguage } from '../../../../contexts/LanguageContext';
import {
  fetchQuizQuestions,
  fetchModuleDetail,
  submitQuizAttempt,
  QUIZ_PASS_THRESHOLD,
  EduQuizQuestion,
} from '../../../../lib/education';
import BottomBar from '../../../../components/ui/BottomBar';
import Button from '../../../../components/ui/Button';
import { EmptyState } from '../../../../components/ui/List';
import ScreenHeader from '../../../../components/ui/ScreenHeader';
import { GUTTER, pageWidth } from '../../../../constants/layout';
import { Fonts } from '../../../../constants/fonts';
import { useColors } from '../../../../contexts/ThemeContext';

type Option = 'a' | 'b' | 'c' | 'd';
const OPTIONS: Option[] = ['a', 'b', 'c', 'd'];
const OPTION_LABELS: Record<Option, string> = { a: 'A', b: 'B', c: 'C', d: 'D' };

function getOptionText(q: EduQuizQuestion, opt: Option): string {
  return q[`option_${opt}` as keyof EduQuizQuestion] as string;
}

function SegmentBar({ total, answered }: { total: number; answered: number }) {
  const colors = useColors();
  return (
    <View style={{ flexDirection: 'row', gap: 4, marginBottom: 20 }}>
      {Array.from({ length: total }).map((_, i) => (
        <View
          key={i}
          style={{
            flex: 1,
            height: 4,
            borderRadius: 2,
            backgroundColor: i < answered ? colors.gold : colors.textFaint,
          }}
        />
      ))}
    </View>
  );
}

export default function QuizScreen() {
  const { moduleId } = useLocalSearchParams<{ moduleId: string }>();
  const { user } = useAuth();
  const { t } = useLanguage();
  const router = useRouter();
  const colors = useColors();
  const GOLD = colors.gold;
  const BG = colors.background;
  const GREEN = colors.success;
  const RED = colors.error;

  const [loading, setLoading] = useState(true);
  const [questions, setQuestions] = useState<EduQuizQuestion[]>([]);
  const [courseId, setCourseId] = useState<string>('');
  const [moduleTitle, setModuleTitle] = useState<string>('');
  const [nextModuleId, setNextModuleId] = useState<string | null>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selected, setSelected] = useState<Option | null>(null);
  const [correctCount, setCorrectCount] = useState(0);
  const submitting = useRef(false);

  const load = useCallback(async () => {
    if (!moduleId) return;
    try {
      const [qs, detail] = await Promise.all([
        fetchQuizQuestions(moduleId),
        fetchModuleDetail(moduleId, user?.id ?? null),
      ]);
      setQuestions(qs);
      setCourseId(detail.module?.course_id ?? '');
      setModuleTitle(detail.module?.title ?? '');
      setNextModuleId(detail.nextModuleId);
    } finally {
      setLoading(false);
    }
  }, [moduleId, user?.id]);

  useEffect(() => {
    load();
  }, [load]);

  const currentQuestion = questions[currentIndex] ?? null;
  const isLast = currentIndex === questions.length - 1;
  const answered = selected !== null;
  const isCorrect = answered && selected === currentQuestion?.correct_option;

  function handleSelect(opt: Option) {
    if (answered) return;
    setSelected(opt);
    if (opt === currentQuestion?.correct_option) {
      setCorrectCount((c) => c + 1);
    }
  }

  async function handleNext() {
    if (!answered || submitting.current) return;

    if (!isLast) {
      setCurrentIndex((i) => i + 1);
      setSelected(null);
      return;
    }

    // Last question — submit and navigate to result
    submitting.current = true;
    const finalScore = correctCount; // already incremented on select
    let attemptNumber = 1;
    try {
      if (user?.id) {
        const res = await submitQuizAttempt(user.id, moduleId!, finalScore, questions.length);
        attemptNumber = res.newAttempts;
      }
    } finally {
      router.replace({
        pathname: `/education/module/${moduleId}/result` as any,
        params: {
          score: String(finalScore),
          total: String(questions.length),
          passed: String(finalScore / questions.length >= QUIZ_PASS_THRESHOLD),
          nextModuleId: nextModuleId ?? '',
          courseId,
          moduleTitle,
          attemptNumber: String(attemptNumber),
        },
      });
    }
  }

  if (loading || questions.length === 0) {
    return (
      <View style={{ flex: 1, backgroundColor: BG }}>
        <ScreenHeader title={t('education.take_quiz')} />
        {loading ? (
          <ActivityIndicator color={GOLD} size="large" style={{ marginTop: 64 }} />
        ) : (
          <EmptyState
            icon="hourglass-outline"
            title={t('education.quiz_coming_soon')}
            body={t('education.no_questions_yet')}
            action={t('education.back_to_module')}
            onAction={() => router.back()}
          />
        )}
      </View>
    );
  }

  // ── Active quiz ────────────────────────────────────────────────────────────
  return (
    <View style={{ flex: 1, backgroundColor: BG }}>
      <ScreenHeader
        title={t('education.question_progress', { current: currentIndex + 1, total: questions.length })}
      />
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ ...pageWidth, paddingHorizontal: GUTTER, paddingTop: 4, paddingBottom: 24 }}
      >
        {/* Segment bar */}
        <SegmentBar total={questions.length} answered={currentIndex} />

        {/* Question */}
        <Text
          style={{
            fontFamily: Fonts.heading,
            fontSize: 20,
            color: colors.textPrimary,
            lineHeight: 30,
            marginBottom: 20,
          }}
        >
          {currentQuestion!.question}
        </Text>

        {/* Options */}
        {OPTIONS.map((opt) => {
          const isSelected = selected === opt;
          const correctOpt = currentQuestion!.correct_option;
          let bg: string = colors.surfacePanel;
          let borderColor: string = colors.border;
          let textColor: string = colors.textPrimary;

          if (answered) {
            if (opt === correctOpt) {
              bg = colors.successBg;
              borderColor = GREEN;
              textColor = colors.textPrimary;
            } else if (isSelected) {
              bg = colors.errorBg;
              borderColor = RED;
              textColor = colors.textPrimary;
            }
          } else if (isSelected) {
            bg = colors.border;
            borderColor = GOLD;
            textColor = colors.textPrimary;
          }

          return (
            <TouchableOpacity
              key={opt}
              onPress={() => handleSelect(opt)}
              activeOpacity={answered ? 1 : 0.75}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                backgroundColor: bg,
                borderWidth: 1.5,
                borderColor,
                borderRadius: 12,
                padding: 14,
                marginBottom: 10,
                gap: 12,
              }}
            >
              <View
                style={{
                  width: 28,
                  height: 28,
                  borderRadius: 14,
                  borderWidth: 1.5,
                  borderColor,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Text style={{ fontFamily: Fonts.bodyBold, fontSize: 14, color: borderColor === colors.border ? colors.textMuted : borderColor }}>
                  {OPTION_LABELS[opt]}
                </Text>
              </View>
              <Text style={{ fontFamily: Fonts.body, fontSize: 16, color: textColor, flex: 1, lineHeight: 23 }}>
                {getOptionText(currentQuestion!, opt)}
              </Text>
              {answered && opt === correctOpt && (
                <Ionicons name="checkmark-circle" size={20} color={GREEN} />
              )}
              {answered && isSelected && opt !== correctOpt && (
                <Ionicons name="close-circle" size={20} color={RED} />
              )}
            </TouchableOpacity>
          );
        })}

        {/* Explanation */}
        {answered && !!currentQuestion!.explanation && (
          <View
            style={{
              backgroundColor: colors.surfaceDeep,
              borderWidth: 1,
              borderColor: colors.border,
              borderRadius: 12,
              padding: 14,
              marginTop: 4,
              marginBottom: 20,
            }}
          >
            <Text style={{ fontFamily: Fonts.bodySemiBold, fontSize: 13, color: GOLD, marginBottom: 4 }}>
              {isCorrect ? t('education.correct') : t('education.incorrect')}
            </Text>
            <Text style={{ fontFamily: Fonts.body, fontSize: 15, color: colors.textSecondary, lineHeight: 22 }}>
              {currentQuestion!.explanation}
            </Text>
          </View>
        )}
      </ScrollView>
      <BottomBar>
        <Button
          label={isLast ? t('education.see_results') : t('education.next_question')}
          onPress={handleNext}
          disabled={!answered}
        />
      </BottomBar>
    </View>
  );
}
