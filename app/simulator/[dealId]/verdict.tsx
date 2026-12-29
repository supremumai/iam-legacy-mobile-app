import { useEffect, useState } from 'react';
import { Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useLanguage } from '../../../contexts/LanguageContext';
import { useColors } from '../../../contexts/ThemeContext';
import SimStage from '../../../components/SimStage';
import Button from '../../../components/ui/Button';
import { Fonts } from '../../../constants/fonts';
import { fetchDealFull, fetchPlay, updatePlay, awardPointsIfFirstThreeStar, SimDealFull, SimPlay } from '../../../lib/simulator';
import { calcExpertProfit } from '../../../lib/simMath';
import { useAuth } from '../../../contexts/AuthContext';

// ── Rating logic ──────────────────────────────────────────────────
// +1 decision matches expert
// +1 zoning_correct >= 2/3 of zoning_total
// +1 final_profit > 0 and within ±25% of expert_sale_price delta
// ─────────────────────────────────────────────────────────────────

function fmt(n: number | null | undefined) {
  if (n == null) return '—';
  return '$' + Math.round(n).toLocaleString();
}

function normDecision(d: string): string {
  return d === 'pass' ? 'no_buy' : d;
}

function calcRating(deal: SimDealFull, play: SimPlay): number {
  let score = 0;
  const numbers = (play.numbers ?? {}) as Record<string, number>;

  // Decision match — normalize 'pass'/'no_buy' as equivalent
  const expertDecision = normDecision((deal.expert_decision ?? '').toLowerCase());
  const userDecision = normDecision((play.decision ?? '').toLowerCase());
  if (expertDecision && userDecision && expertDecision === userDecision) score += 1;

  // Zoning
  if (play.zoning_total > 0 && play.zoning_correct / play.zoning_total >= 2 / 3) score += 1;

  // Profit quality
  const finalProfit = numbers.final_profit ?? 0;
  const expertProfit = calcExpertProfit(deal);
  if (finalProfit > 0 && expertProfit !== 0 && Math.abs(finalProfit - expertProfit) / Math.abs(expertProfit) <= 0.25) score += 1;

  return score;
}

export default function VerdictScreen() {
  const { dealId, playId } = useLocalSearchParams<{ dealId: string; playId: string }>();
  const router = useRouter();
  const { t } = useLanguage();
  const colors = useColors();
  const { user } = useAuth();
  const GOLD = colors.gold;

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [deal, setDeal] = useState<SimDealFull | null>(null);
  const [play, setPlay] = useState<SimPlay | null>(null);
  const [decision, setDecision] = useState<'build' | 'pass' | 'other' | null>(null);
  const [visionText, setVisionText] = useState('');
  const [strategyText, setStrategyText] = useState('');
  const [rating, setRating] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      fetchDealFull(dealId),
      playId ? fetchPlay(playId) : Promise.resolve(null),
    ])
      .then(([d, p]) => {
        setDeal(d);
        setPlay(p);
      })
      .catch(() => setErrorMsg(t('common.unknown_error')))
      .finally(() => setLoading(false));
  }, [dealId, playId]);

  if (loading || !deal) {
    return <SimStage step={7} title={t('simulator.stage7_title')} loading={loading} error={errorMsg} />;
  }

  const handleSubmit = async () => {
    if (!decision) return;
    setSubmitting(true);
    // Map UI values to DB-constrained values
    const dbDecision = decision === 'pass' ? 'no_buy' : decision;
    const finalPlay = play ? { ...play, decision: dbDecision } : null;
    let computedRating = 0;
    if (finalPlay) {
      computedRating = calcRating(deal, finalPlay);
    }
    setRating(computedRating);
    const ratingString = computedRating === 3 ? 'deal_maker' : computedRating === 2 ? 'casi' : 'riesgoso';
    try {
      if (playId) {
        const numbers = (play?.numbers ?? {}) as Record<string, number>;
        const visionFinal = decision === 'other'
          ? (strategyText || visionText || null)
          : (visionText || null);
        await updatePlay(playId, {
          decision: dbDecision,
          vision_text: visionFinal,
          profit_estimate: numbers.final_profit ?? null,
          rating: ratingString,
        });
        if (computedRating === 3 && user?.id) {
          await awardPointsIfFirstThreeStar(user.id, playId).catch(() => {});
        }
      }
    } catch {
      setSubmitting(false);
      setErrorMsg(t('simulator.error_save'));
      return;
    }
    setSubmitting(false);
    setDone(true);
  };

  // ── Result screen ───────────────────────────────────────────────
  if (done && play) {
    // result screen
    const numbers = (play.numbers ?? {}) as Record<string, number>;
    const finalProfit = numbers.final_profit ?? numbers.net_profit ?? numbers.gross_profit ?? 0;
    const profitColor = finalProfit < 0 ? colors.error : GOLD;

    const expertProfit = calcExpertProfit(deal);

    const tableRows: { label: string; you: string; expert: string }[] = [
      {
        label: t('simulator.stage7_row_build_sqft'),
        you: numbers.build_sqft ? `${Math.round(numbers.build_sqft).toLocaleString()} ${t('simulator.sqft_unit')}` : '—',
        expert: deal.expert_build_sqft ? `${deal.expert_build_sqft.toLocaleString()} ${t('simulator.sqft_unit')}` : '—',
      },
      {
        label: t('simulator.stage7_row_sale_price'),
        you: fmt(numbers.sale_price),
        expert: fmt(deal.expert_sale_price),
      },
      {
        label: t('simulator.stage7_row_holding'),
        you: numbers.holding_months ? t('simulator.stage7_months', { n: numbers.holding_months }) : '—',
        expert: deal.expert_holding_months ? t('simulator.stage7_months', { n: deal.expert_holding_months }) : '—',
      },
      {
        label: t('simulator.stage7_row_profit'),
        you: fmt(finalProfit),
        expert: fmt(expertProfit),
      },
      {
        label: t('simulator.stage7_row_decision'),
        you: decision === 'build' ? t('simulator.stage7_build_label') : decision === 'pass' ? t('simulator.stage7_pass_label') : t('simulator.stage7_other_label'),
        expert: (() => {
          const ed = normDecision((deal.expert_decision ?? '').toLowerCase());
          if (ed === 'build') return t('simulator.stage7_build_label');
          if (ed === 'no_buy') return t('simulator.stage7_pass_label');
          if (ed === 'other') return t('simulator.stage7_other_label');
          return deal.expert_decision ?? '—';
        })(),
      },
    ];

    const starColors = Array.from({ length: 3 }, (_, i) => (i < rating ? GOLD : colors.surface));

    const leave = () => router.dismissTo('/education?view=simulator' as any);

    return (
      <SimStage
        step={7}
        title={t('simulator.stage7_result_title')}
        onBack={leave}
        footer={
          <>
            <Button label={t('simulator.stage7_play_again')} onPress={leave} />
            <Button
              label={t('simulator.stage7_portfolio')}
              variant="secondary"
              onPress={() => router.push('/simulator/portfolio' as any)}
            />
          </>
        }
      >
          {/* Title + stars */}
          <View style={{ flexDirection: 'row', gap: 8, marginBottom: 4 }}>
            {starColors.map((c, i) => (
              <Ionicons key={i} name="star" size={28} color={c} />
            ))}
          </View>
          <Text style={{ fontFamily: Fonts.bodySemiBold, fontSize: 15, color: colors.textMuted, marginBottom: 28 }}>
            {t('simulator.stage7_rating', { rating })}
          </Text>

          {/* Net profit hero */}
          <View style={{ backgroundColor: colors.surface, borderRadius: 16, padding: 20, marginBottom: 24, borderWidth: 1, borderColor: profitColor + '60' }}>
            <Text style={{ fontFamily: Fonts.bodyBold, fontSize: 32, color: profitColor }}>
              {finalProfit >= 0 ? '+' : ''}{fmt(finalProfit)}
            </Text>
            <Text style={{ fontFamily: Fonts.body, fontSize: 14, color: colors.textMuted, marginTop: 4 }}>
              {t('simulator.stage7_row_profit')}
            </Text>
          </View>

          {/* Comparison table */}
          <Text style={{ fontFamily: Fonts.bodySemiBold, fontSize: 14, color: colors.textMuted, marginBottom: 12 }}>
            {t('simulator.stage7_comparison_header')}
          </Text>
          <View style={{ backgroundColor: colors.surface, borderRadius: 14, overflow: 'hidden', borderWidth: 1, borderColor: colors.border, marginBottom: 24 }}>
            {/* Header row */}
            <View style={{ flexDirection: 'row', backgroundColor: colors.surface, paddingHorizontal: 14, paddingVertical: 10 }}>
              <Text style={{ flex: 2, fontFamily: Fonts.bodyBold, fontSize: 13, color: colors.textMuted }}>{t('simulator.stage7_col_item')}</Text>
              <Text style={{ flex: 1, fontFamily: Fonts.bodyBold, fontSize: 13, color: GOLD, textAlign: 'right' }}>{t('simulator.stage7_col_you')}</Text>
              <Text style={{ flex: 1, fontFamily: Fonts.bodyBold, fontSize: 13, color: colors.textMuted, textAlign: 'right' }}>{t('simulator.stage7_col_expert')}</Text>
            </View>
            {tableRows.map((row, i) => (
              <View key={row.label} style={{ flexDirection: 'row', paddingHorizontal: 14, paddingVertical: 12, borderTopWidth: i > 0 ? 1 : 0, borderTopColor: colors.border }}>
                <Text style={{ flex: 2, fontFamily: Fonts.body, fontSize: 14, color: colors.textSecondary }}>{row.label}</Text>
                <Text style={{ flex: 1, fontFamily: Fonts.bodySemiBold, fontSize: 14, color: GOLD, textAlign: 'right' }}>{row.you}</Text>
                <Text style={{ flex: 1, fontFamily: Fonts.body, fontSize: 14, color: colors.textMuted, textAlign: 'right' }}>{row.expert}</Text>
              </View>
            ))}
          </View>

          {/* Lesson */}
          {deal.lesson ? (
            <>
              <Text style={{ fontFamily: Fonts.bodySemiBold, fontSize: 14, color: colors.textMuted, marginBottom: 10 }}>
                {t('simulator.stage7_lesson_header')}
              </Text>
              <View style={{ backgroundColor: colors.surface, borderRadius: 14, padding: 18, borderWidth: 1, borderColor: GOLD + '40', marginBottom: 28 }}>
                <Text style={{ fontFamily: Fonts.body, fontSize: 16, color: colors.textPrimary, lineHeight: 26 }}>
                  {deal.lesson}
                </Text>
              </View>
            </>
          ) : null}

          {/* Expert rationale */}
          {deal.expert_rationale ? (
            <View style={{ backgroundColor: colors.surface, borderRadius: 14, padding: 18, borderWidth: 1, borderColor: colors.border, marginBottom: 28 }}>
              <Text style={{ fontFamily: Fonts.bodySemiBold, fontSize: 13, color: colors.textMuted, marginBottom: 8 }}>
                {deal.expert_decision ? `${(deal.expert_decision ?? '').toUpperCase()} — ` : ''}{t('simulator.stage7_col_expert')}
              </Text>
              <Text style={{ fontFamily: Fonts.body, fontSize: 15, color: colors.textSecondary, lineHeight: 24 }}>
                {deal.expert_rationale}
              </Text>
            </View>
          ) : null}
      </SimStage>
    );
  }

  return (
    <SimStage
      step={7}
      title={t('simulator.stage7_title')}
      error={errorMsg}
      onCloseError={() => setErrorMsg(null)}
      footer={
        <Button
          label={t('simulator.stage7_submit')}
          onPress={handleSubmit}
          disabled={!decision}
          busy={submitting}
        />
      }
    >
      <Text style={{ fontFamily: Fonts.bodySemiBold, fontSize: 20, color: colors.textPrimary, lineHeight: 29, marginTop: 4, marginBottom: 20 }}>
        {t('simulator.stage7_question')}
      </Text>

        {/* Decision cards */}
        <View style={{ flexDirection: 'row', gap: 10, marginBottom: 16 }}>
          {([
            { key: 'build', icon: 'hammer-outline', color: GOLD, label: t('simulator.stage7_build') },
            { key: 'pass', icon: 'close-circle-outline', color: colors.error, label: t('simulator.stage7_pass') },
            { key: 'other', icon: 'bulb-outline', color: colors.textMuted, label: t('simulator.stage7_other') },
          ] as const).map(({ key, icon, color, label }) => {
            const active = decision === key;
            return (
              <TouchableOpacity
                key={key}
                onPress={() => setDecision(key)}
                activeOpacity={0.8}
                style={{
                  flex: 1,
                  backgroundColor: active ? color : colors.surface,
                  borderRadius: 14,
                  paddingVertical: 22,
                  alignItems: 'center',
                  gap: 8,
                  borderWidth: 2,
                  borderColor: active ? color : colors.border,
                }}
              >
                <Ionicons name={icon} size={28} color={active ? colors.background : color} />
                <Text style={{ fontFamily: Fonts.bodyBold, fontSize: 14, color: active ? colors.background : colors.textPrimary, textAlign: 'center' }}>
                  {label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Strategy input — only for 'other' */}
        {decision === 'other' && (
          <View style={{ marginBottom: 12 }}>
            <Text style={{ fontFamily: Fonts.bodySemiBold, fontSize: 14, color: colors.textMuted, marginBottom: 8 }}>
              {t('simulator.stage7_other_strategy_label')}
            </Text>
            <TextInput
              value={strategyText}
              onChangeText={setStrategyText}
              placeholder={t('simulator.stage7_other_strategy_placeholder')}
              placeholderTextColor={colors.textFaint}
              multiline
              numberOfLines={3}
              style={{
                backgroundColor: colors.surface,
                borderRadius: 14,
                borderWidth: 1,
                borderColor: colors.border,
                padding: 14,
                fontFamily: Fonts.body,
                fontSize: 16,
                color: colors.textPrimary,
                minHeight: 80,
                textAlignVertical: 'top',
              }}
            />
          </View>
        )}

        {/* Vision text */}
        <Text style={{ fontFamily: Fonts.bodySemiBold, fontSize: 14, color: colors.textMuted, marginBottom: 8 }}>
          {t('simulator.stage7_vision_label')}
        </Text>
        <TextInput
          value={visionText}
          onChangeText={setVisionText}
          placeholder={t('simulator.stage7_vision_placeholder')}
          placeholderTextColor={colors.textFaint}
          multiline
          numberOfLines={4}
          style={{
            backgroundColor: colors.surface,
            borderRadius: 14,
            borderWidth: 1,
            borderColor: colors.border,
            padding: 14,
            fontFamily: Fonts.body,
            fontSize: 16,
            color: colors.textPrimary,
            minHeight: 100,
            textAlignVertical: 'top',
            marginBottom: 28,
          }}
        />
    </SimStage>
  );
}
