import { useEffect, useState } from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useLanguage } from '../../../contexts/LanguageContext';
import { useColors } from '../../../contexts/ThemeContext';
import SimStage from '../../../components/SimStage';
import Button from '../../../components/ui/Button';
import { EmptyState } from '../../../components/ui/List';
import { Fonts } from '../../../constants/fonts';
import { fetchDealFull, updatePlay, SimZoningQuestion } from '../../../lib/simulator';

type OptionKey = 'a' | 'b' | 'c';

interface AnswerState {
  chosen: OptionKey | null;
  correct: boolean;
  revealed: boolean;
}

export default function ZoningScreen() {
  const { dealId, playId } = useLocalSearchParams<{ dealId: string; playId: string }>();
  const router = useRouter();
  const { t } = useLanguage();
  const colors = useColors();

  const [questions, setQuestions] = useState<SimZoningQuestion[]>([]);
  const [loading, setLoading] = useState(true);
  const [qIndex, setQIndex] = useState(0);
  const [answer, setAnswer] = useState<AnswerState>({ chosen: null, correct: false, revealed: false });
  const [correctCount, setCorrectCount] = useState(0);
  const [done, setDone] = useState(false);
  const [persisting, setPersisting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    fetchDealFull(dealId)
      .then((d) => setQuestions(d.zoning_questions))
      .catch(() => setErrorMsg(t('common.unknown_error')))
      .finally(() => setLoading(false));
  }, [dealId]);

  const current = questions[qIndex] ?? null;
  const total = questions.length;

  const handleOption = (opt: OptionKey) => {
    if (answer.revealed) return;
    const isCorrect = opt.toLowerCase() === (current?.correct_option ?? '').toLowerCase();
    const nextCorrect = isCorrect ? correctCount + 1 : correctCount;
    setAnswer({ chosen: opt, correct: isCorrect, revealed: true });
    if (isCorrect) setCorrectCount(nextCorrect);
  };

  const handleNext = async () => {
    const isLast = qIndex >= total - 1;
    if (isLast) {
      // Persist final zoning results
      if (playId) {
        setPersisting(true);
        try {
          await updatePlay(playId, {
            zoning_correct: answer.correct ? correctCount : correctCount,
            zoning_total: total,
          });
        } catch {
          // best-effort
        }
        setPersisting(false);
      }
      setDone(true);
    } else {
      setQIndex((i) => i + 1);
      setAnswer({ chosen: null, correct: false, revealed: false });
    }
  };

  const handleNumbers = () => {
    router.push(`/simulator/${dealId}/numbers?playId=${playId ?? ''}` as any);
  };

  const title = t('simulator.stage3_title');
  const errorProps = { error: errorMsg, onCloseError: () => setErrorMsg(null) };

  if (loading) return <SimStage step={3} title={title} loading />;

  const numbersButton = (
    <Button label={t('simulator.stage3_results_btn')} onPress={handleNumbers} busy={persisting} />
  );

  if (total === 0) {
    return (
      <SimStage step={3} title={title} footer={numbersButton} {...errorProps}>
        <EmptyState icon="map-outline" title={t('simulator.stage3_no_questions')} />
      </SimStage>
    );
  }

  if (done) {
    return (
      <SimStage step={3} title={title} footer={numbersButton} {...errorProps}>
        <View style={{ alignItems: 'center', paddingVertical: 48, gap: 20 }}>
          <Text style={{ fontFamily: Fonts.bodyBold, fontSize: 56, color: colors.gold }}>
            {correctCount}/{total}
          </Text>
          <Text style={{ fontFamily: Fonts.bodySemiBold, fontSize: 18, color: colors.textPrimary, textAlign: 'center' }}>
            {t('simulator.stage3_results_title', { correct: correctCount, total })}
          </Text>
          <View style={{ width: '100%', height: 10, backgroundColor: colors.surfaceAlt, borderRadius: 5, overflow: 'hidden' }}>
            <View style={{ width: `${Math.round((correctCount / total) * 100)}%`, height: '100%', backgroundColor: colors.gold }} />
          </View>
        </View>
      </SimStage>
    );
  }

  // ── Question screen ─────────────────────────────────────────────
  const options: { key: OptionKey; label: string }[] = [
    { key: 'a', label: current.option_a },
    { key: 'b', label: current.option_b },
    ...(current.option_c ? [{ key: 'c' as OptionKey, label: current.option_c }] : []),
  ];

  const isCorrectOpt = (opt: OptionKey) =>
    opt.toLowerCase() === (current?.correct_option ?? '').toLowerCase();

  const optionBorderColor = (opt: OptionKey): string => {
    if (!answer.revealed) return colors.border;
    if (isCorrectOpt(opt)) return colors.success;
    if (opt === answer.chosen) return colors.error;
    return colors.border;
  };

  const optionBg = (opt: OptionKey): string => {
    if (!answer.revealed) return colors.surface;
    if (isCorrectOpt(opt)) return colors.successBg;
    if (opt === answer.chosen) return colors.errorBg;
    return colors.surface;
  };

  return (
    <SimStage
      step={3}
      title={title}
      footer={
        <Button
          label={t('simulator.stage3_next')}
          onPress={handleNext}
          disabled={!answer.revealed}
          busy={persisting}
        />
      }
      {...errorProps}
    >
        <Text style={{ fontFamily: Fonts.bodySemiBold, fontSize: 14, color: colors.textMuted, marginBottom: 6 }}>
          {t('simulator.stage3_question_label', { current: qIndex + 1, total })}
        </Text>
        {/* Question */}
        <Text style={{ fontFamily: Fonts.bodySemiBold, fontSize: 20, color: colors.textPrimary, lineHeight: 29, marginBottom: 20 }}>
          {current.question}
        </Text>

        {/* Option cards */}
        <View style={{ gap: 10 }}>
          {options.map(({ key, label }) => (
            <TouchableOpacity
              key={key}
              onPress={() => handleOption(key)}
              activeOpacity={0.8}
              disabled={answer.revealed}
              style={{
                backgroundColor: optionBg(key),
                borderRadius: 14,
                borderWidth: 1.5,
                borderColor: optionBorderColor(key),
                paddingHorizontal: 16,
                paddingVertical: 14,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 12,
              }}
            >
              <View style={{
                width: 28,
                height: 28,
                borderRadius: 14,
                backgroundColor: answer.revealed && isCorrectOpt(key)
                  ? colors.success
                  : answer.revealed && key === answer.chosen
                    ? colors.error
                    : colors.surfaceAlt,
                alignItems: 'center',
                justifyContent: 'center',
              }}>
                <Text style={{ fontFamily: Fonts.bodyBold, fontSize: 14, color: answer.revealed && (isCorrectOpt(key) || key === answer.chosen) ? colors.background : colors.textPrimary }}>{key.toUpperCase()}</Text>
              </View>
              <Text style={{ flex: 1, fontFamily: Fonts.body, fontSize: 16, color: colors.textPrimary, lineHeight: 24 }}>
                {label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Feedback explanation */}
        {answer.revealed && (
          <View style={{
            marginTop: 16,
            backgroundColor: colors.surface,
            borderRadius: 14,
            borderWidth: 1,
            borderColor: answer.correct ? colors.success + '60' : colors.error + '60',
            padding: 16,
          }}>
            <Text style={{ fontFamily: Fonts.bodyBold, fontSize: 14, color: answer.correct ? colors.success : colors.error, marginBottom: 6 }}>
              {answer.correct ? t('simulator.stage3_correct') : t('simulator.stage3_incorrect')}
            </Text>
            <Text style={{ fontFamily: Fonts.body, fontSize: 15, color: colors.textSecondary, lineHeight: 23 }}>
              {current.explanation}
            </Text>
          </View>
        )}
    </SimStage>
  );
}
