import { useEffect, useRef, useState } from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import Animated, {
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  Extrapolation,
} from 'react-native-reanimated';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useLanguage } from '../../../contexts/LanguageContext';
import { useColors } from '../../../contexts/ThemeContext';
import SimStage from '../../../components/SimStage';
import Button from '../../../components/ui/Button';
import { EmptyState } from '../../../components/ui/List';
import { Fonts } from '../../../constants/fonts';
import { fetchDealFull, fetchPlay, updatePlay, SimSurpriseCard } from '../../../lib/simulator';
import { surpriseDelta } from '../../../lib/simMath';

export default function SurpriseScreen() {
  const { dealId, playId } = useLocalSearchParams<{ dealId: string; playId: string }>();
  const router = useRouter();
  const { t } = useLanguage();
  const colors = useColors();
  const GOLD = colors.gold;

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [flipped, setFlipped] = useState(false);
  const [card, setCard] = useState<SimSurpriseCard | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const flipValue = useSharedValue(0);

  useEffect(() => {
    fetchDealFull(dealId)
      .then((deal) => setCard(deal.surprise_cards[0] ?? null))
      .catch(() => setErrorMsg(t('common.unknown_error')))
      .finally(() => setLoading(false));
  }, [dealId]);

  const handleFlip = () => {
    if (flipped) return;
    setFlipped(true);
    flipValue.value = withTiming(1, { duration: 600 });
  };

  const frontStyle = useAnimatedStyle(() => ({
    transform: [{ rotateY: `${interpolate(flipValue.value, [0, 1], [0, 180], Extrapolation.CLAMP)}deg` }],
    backfaceVisibility: 'hidden',
    position: 'absolute',
    width: '100%',
    height: '100%',
  }));

  const backStyle = useAnimatedStyle(() => ({
    transform: [{ rotateY: `${interpolate(flipValue.value, [0, 1], [180, 360], Extrapolation.CLAMP)}deg` }],
    backfaceVisibility: 'hidden',
    position: 'absolute',
    width: '100%',
    height: '100%',
  }));

  const persist = async (adjust: boolean) => {
    if (!playId) return;
    setSaving(true);
    try {
      const play = await fetchPlay(playId);
      const numbers = (play.numbers ?? {}) as Record<string, number>;
      // Once the card has been applied it stays applied: coming back from the
      // numbers screen and continuing must not undo it.
      const adjusted = adjust || !!numbers.surprise_applied;
      const impactDelta = adjusted ? surpriseDelta(card) : 0;
      const updatedNumbers = {
        ...numbers,
        surprise_applied: adjusted ? 1 : 0,
        surprise_impact: impactDelta,
        final_profit: (numbers.net_profit ?? 0) + impactDelta,
      };
      await updatePlay(playId, {
        surprise_card_id: card?.id ?? null,
        adjusted_after_surprise: adjusted,
        numbers: updatedNumbers,
      });
    } catch {
      // best-effort
    }
    setSaving(false);
  };

  const handleAdjust = async () => {
    await persist(true);
    router.push(`/simulator/${dealId}/numbers?playId=${playId ?? ''}&adjusting=true` as any);
  };

  const handleKeep = async () => {
    await persist(false);
    router.push(`/simulator/${dealId}/verdict?playId=${playId ?? ''}` as any);
  };

  const handleContinue = async () => {
    await persist(false);
    router.push(`/simulator/${dealId}/verdict?playId=${playId ?? ''}` as any);
  };

  const title = t('simulator.stage6_title');

  if (loading) return <SimStage step={6} title={title} loading />;

  const delta = surpriseDelta(card);

  return (
    <SimStage
      step={6}
      title={title}
      error={errorMsg}
      onCloseError={() => setErrorMsg(null)}
      footer={
        !card ? (
          <Button label={t('simulator.stage6_continue')} onPress={handleContinue} busy={saving} />
        ) : flipped ? (
          <>
            <Button label={t('simulator.stage6_adjust')} onPress={handleAdjust} busy={saving} />
            <Button label={t('simulator.stage6_keep')} variant="secondary" onPress={handleKeep} disabled={saving} />
          </>
        ) : (
          <Button label={t('simulator.stage6_flip_hint')} onPress={handleFlip} />
        )
      }
    >
      {card ? (
            <TouchableOpacity
              onPress={handleFlip}
              activeOpacity={flipped ? 1 : 0.85}
              style={{ width: '100%', height: 280, marginTop: 24 }}
            >
              <Animated.View style={frontStyle}>
                <View style={{
                  flex: 1,
                  backgroundColor: colors.surface,
                  borderRadius: 20,
                  borderWidth: 1.5,
                  borderColor: GOLD,
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 16,
                }}>
                  <Ionicons name="help" size={96} color={GOLD} style={{ opacity: 0.7 }} />
                </View>
              </Animated.View>

              <Animated.View style={backStyle}>
                <View style={{
                  flex: 1,
                  backgroundColor: colors.surface,
                  borderRadius: 20,
                  borderWidth: 1.5,
                  borderColor: delta < 0 ? colors.error : delta > 0 ? colors.success : GOLD,
                  padding: 24,
                  justifyContent: 'center',
                }}>
                  {delta !== 0 && (
                    <Text style={{ fontFamily: Fonts.bodyBold, fontSize: 15, color: delta < 0 ? colors.error : colors.success, marginBottom: 8 }}>
                      {t(delta > 0 ? 'simulator.stage6_impact_add' : 'simulator.stage6_impact_sub', {
                        amount: Math.abs(delta).toLocaleString(),
                      })}
                    </Text>
                  )}
                  <Text style={{ fontFamily: Fonts.heading, fontSize: 20, color: colors.textPrimary, marginBottom: 12, lineHeight: 28 }}>
                    {card.title}
                  </Text>
                  <Text style={{ fontFamily: Fonts.body, fontSize: 15, color: colors.textSecondary, lineHeight: 23, marginBottom: 12 }}>
                    {card.description}
                  </Text>
                  {card.related_fact_title ? (
                    <Text style={{ fontFamily: Fonts.bodySemiBold, fontSize: 13, color: colors.textFaint }}>
                      {t('simulator.stage6_related_fact', { fact: card.related_fact_title })}
                    </Text>
                  ) : null}
                </View>
              </Animated.View>
            </TouchableOpacity>
      ) : (
        <EmptyState
          icon="checkmark-circle-outline"
          title={t('simulator.stage6_no_card')}
          body={t('simulator.stage6_no_card_sub')}
        />
      )}
    </SimStage>
  );
}
