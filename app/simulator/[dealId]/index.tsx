import { useEffect, useState } from 'react';
import { Image, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../../contexts/AuthContext';
import { useLanguage } from '../../../contexts/LanguageContext';
import { useColors } from '../../../contexts/ThemeContext';
import SimStage from '../../../components/SimStage';
import Button from '../../../components/ui/Button';
import { Fonts } from '../../../constants/fonts';
import { fetchDealFull, createPlay, fetchLastPlayForDeal, ratingToNum, SimDealFull, SimPlay } from '../../../lib/simulator';

export default function Stage1Screen() {
  const { dealId } = useLocalSearchParams<{ dealId: string }>();
  const router = useRouter();
  const { user } = useAuth();
  const { t } = useLanguage();
  const colors = useColors();

  const [deal, setDeal] = useState<SimDealFull | null>(null);
  const [lastPlay, setLastPlay] = useState<SimPlay | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState<'yes' | 'no' | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    fetchDealFull(dealId)
      .then((d) => {
        setDeal(d);
        if (user?.id) {
          fetchLastPlayForDeal(user.id, d.id)
            .then(setLastPlay)
            .catch(() => {});
        }
      })
      .catch(() => setErrorMsg(t('common.unknown_error')))
      .finally(() => setLoading(false));
  }, [dealId, user?.id]);

  const handleGutCall = async (call: 'yes' | 'no') => {
    if (!user?.id || !deal) return;
    setSubmitting(call);
    try {
      const gutCall = call === 'yes' ? 'build' : 'no';
      const play = await createPlay({ user_id: user.id, deal_id: deal.id, gut_call: gutCall });
      router.push(`/simulator/${dealId}/dossier?playId=${play.id}` as any);
    } catch {
      setErrorMsg(t('simulator.error_generic'));
    } finally {
      setSubmitting(null);
    }
  };

  const title = t('simulator.stage1_title');

  if (loading || !deal) return <SimStage step={1} title={title} loading={loading} error={errorMsg} />;

  const GOLD = colors.gold;

  return (
    <SimStage
      step={1}
      title={title}
      error={errorMsg}
      onCloseError={() => setErrorMsg(null)}
      footer={
        <>
          <Text style={{ fontFamily: Fonts.bodySemiBold, fontSize: 18, color: colors.textPrimary, textAlign: 'center' }}>
            {t('simulator.stage1_question')}
          </Text>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Button
              label={t('simulator.stage1_yes')}
              onPress={() => handleGutCall('yes')}
              busy={submitting === 'yes'}
              disabled={submitting === 'no'}
              style={{ flex: 1 }}
            />
            <Button
              label={t('simulator.stage1_no')}
              variant="secondary"
              onPress={() => handleGutCall('no')}
              busy={submitting === 'no'}
              disabled={submitting === 'yes'}
              style={{ flex: 1 }}
            />
          </View>
        </>
      }
    >
      {deal.image_url ? (
        <Image
          source={{ uri: deal.image_url }}
          style={{ width: '100%', aspectRatio: 16 / 9, borderRadius: 16, backgroundColor: colors.surface }}
          resizeMode="cover"
        />
      ) : (
        <View style={{ width: '100%', aspectRatio: 16 / 9, borderRadius: 16, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name="business-outline" size={48} color={colors.textMuted} />
        </View>
      )}
      <Text style={{ fontFamily: Fonts.bodyBold, fontSize: 22, color: GOLD, marginTop: 18 }}>
        ${deal.price.toLocaleString()}
      </Text>
      <Text accessibilityRole="header" style={{ fontFamily: Fonts.heading, fontSize: 26, lineHeight: 34, color: colors.textPrimary, marginTop: 2 }}>
        {deal.title}
      </Text>
      <Text style={{ fontFamily: Fonts.body, fontSize: 15, lineHeight: 22, color: colors.textMuted, marginTop: 2, marginBottom: 16 }}>
        {deal.address}
      </Text>

          {/* Replay banner */}
          {lastPlay?.decision ? (() => {
            const nums = (lastPlay.numbers ?? {}) as Record<string, number>;
            const profit = lastPlay.profit_estimate ?? nums.final_profit ?? null;
            const decisionLabel = lastPlay.decision === 'build'
              ? t('simulator.stage7_build_label')
              : (lastPlay.decision === 'pass' || lastPlay.decision === 'no_buy')
                ? t('simulator.stage7_pass_label')
                : t('simulator.stage7_other_label');
            const profitStr = profit != null ? '$' + Math.round(profit).toLocaleString() : '—';
            const ratingStr = lastPlay.rating ? t('simulator.stage1_replay_rating', { rating: ratingToNum(lastPlay.rating) }) : '';
            return (
              <View style={{ backgroundColor: colors.surface, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 8, marginBottom: 14, flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderColor: colors.border }}>
                <Ionicons name="time-outline" size={14} color={GOLD} />
                <Text style={{ fontFamily: Fonts.body, fontSize: 13, color: colors.textMuted, flex: 1 }} numberOfLines={2}>
                  {t('simulator.stage1_replay_last', { decision: decisionLabel, profit: profitStr })}{ratingStr}
                </Text>
              </View>
            );
          })() : null}
    </SimStage>
  );
}
