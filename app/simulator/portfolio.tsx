import { useEffect, useState } from 'react';
import { ActivityIndicator, Image, ScrollView, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../contexts/AuthContext';
import { useLanguage } from '../../contexts/LanguageContext';
import { useColors } from '../../contexts/ThemeContext';
import { SimModal } from '../../components/SimModal';
import ScreenHeader from '../../components/ui/ScreenHeader';
import { EmptyState } from '../../components/ui/List';
import { Fonts } from '../../constants/fonts';
import { pageWidth } from '../../constants/layout';
import { formatDateFull } from '../../lib/dateFormat';
import { fetchCompletedPlays, fetchDealsByIds, ratingToNum, SimPlay, SimDeal } from '../../lib/simulator';

function fmt(n: number | null | undefined) {
  if (n == null) return '—';
  return (n >= 0 ? '+' : '') + '$' + Math.round(Math.abs(n)).toLocaleString();
}

export default function PortfolioScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t, locale } = useLanguage();
  const colors = useColors();
  const { user } = useAuth();
  const GOLD = colors.gold;

  const [loading, setLoading] = useState(true);
  const [plays, setPlays] = useState<SimPlay[]>([]);
  const [dealsMap, setDealsMap] = useState<Record<string, SimDeal>>({});
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!user?.id) { setLoading(false); return; }
    fetchCompletedPlays(user.id)
      .then(async (p) => {
        setPlays(p);
        if (p.length > 0) {
          const ids = [...new Set(p.map((x) => x.deal_id).filter(Boolean) as string[])];
          const deals = await fetchDealsByIds(ids);
          const map: Record<string, SimDeal> = {};
          deals.forEach((d) => { map[d.id] = d; });
          setDealsMap(map);
        }
      })
      .catch(() => setErrorMsg(t('common.unknown_error')))
      .finally(() => setLoading(false));
  }, [user?.id]);

  const normDecision = (d: string) => d === 'pass' ? 'no_buy' : d;
  const totalPlayed = plays.length;
  const expertMatchCount = plays.filter((p) => {
    const deal = p.deal_id ? dealsMap[p.deal_id] : null;
    if (!deal) return false;
    return normDecision((deal.expert_decision ?? '').toLowerCase()) === normDecision((p.decision ?? '').toLowerCase());
  }).length;
  const accuracyPct = totalPlayed > 0 ? Math.round((expertMatchCount / totalPlayed) * 100) : 0;
  const bestRating = plays.reduce((max, p) => Math.max(max, ratingToNum(p.rating)), 0);

  if (loading) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator color={GOLD} size="large" />
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <SimModal visible={!!errorMsg} message={errorMsg ?? ''} onClose={() => setErrorMsg(null)} />
      <ScreenHeader title={t('simulator.portfolio_title')} />

      <ScrollView contentContainerStyle={{ ...pageWidth, paddingHorizontal: 16, paddingBottom: insets.bottom + 28 }} showsVerticalScrollIndicator={false}>
        {/* Track-record strip */}
        {totalPlayed > 0 && (
          <View style={{ flexDirection: 'row', gap: 10, marginBottom: 24 }}>
            {[
              { label: t('simulator.portfolio_stat_played'), value: String(totalPlayed) },
              { label: t('simulator.portfolio_stat_accuracy'), value: `${accuracyPct}%` },
              { label: t('simulator.portfolio_stat_best_rating'), value: `${bestRating}/3` },
            ].map(({ label, value }) => (
              <View key={label} style={{ flex: 1, backgroundColor: colors.surface, borderRadius: 14, padding: 14, alignItems: 'center', borderWidth: 1, borderColor: colors.border }}>
                <Text style={{ fontFamily: Fonts.bodyBold, fontSize: 22, color: GOLD }}>{value}</Text>
                <Text style={{ fontFamily: Fonts.body, fontSize: 12, color: colors.textMuted, textAlign: 'center', marginTop: 4 }}>{label}</Text>
              </View>
            ))}
          </View>
        )}

        {/* Play cards */}
        {plays.length === 0 ? (
          <EmptyState icon="briefcase-outline" title={t('simulator.portfolio_empty')} body={t('simulator.portfolio_empty_sub')} />
        ) : (
          plays.map((play) => {
            const deal = play.deal_id ? dealsMap[play.deal_id] : null;
            const nums = (play.numbers ?? {}) as Record<string, number>;
            const profit = play.profit_estimate ?? nums.final_profit ?? null;
            const ratingNum = ratingToNum(play.rating);
            const decisionKey = play.decision === 'build'
              ? 'portfolio_decision_build'
              : (play.decision === 'pass' || play.decision === 'no_buy')
                ? 'portfolio_decision_pass'
                : 'portfolio_decision_other';
            const decisionColor = play.decision === 'build' ? GOLD : (play.decision === 'pass' || play.decision === 'no_buy') ? colors.error : colors.textMuted;
            const date = formatDateFull(new Date(play.created_at), locale);

            return (
              <View
                key={play.id}
                style={{ backgroundColor: colors.surface, borderRadius: 14, marginBottom: 12, borderWidth: 1, borderColor: colors.border, overflow: 'hidden' }}
              >
                {deal?.image_url ? (
                  <Image source={{ uri: deal.image_url }} style={{ width: '100%', aspectRatio: 16 / 9 }} resizeMode="cover" />
                ) : (
                  <View style={{ width: '100%', aspectRatio: 16 / 9, backgroundColor: colors.surfaceDeep, alignItems: 'center', justifyContent: 'center' }}>
                    <Ionicons name="business-outline" size={36} color={GOLD} style={{ opacity: 0.35 }} />
                  </View>
                )}
                <View style={{ padding: 16 }}>
                <View style={{ flexDirection: 'row', alignItems: 'flex-start', marginBottom: 10 }}>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontFamily: Fonts.bodyBold, fontSize: 16, color: colors.textPrimary }} numberOfLines={1}>
                      {deal?.title ?? '—'}
                    </Text>
                    <Text style={{ fontFamily: Fonts.body, fontSize: 13, color: colors.textMuted, marginTop: 2 }} numberOfLines={1}>
                      {deal?.address ?? '—'}
                    </Text>
                  </View>
                  {/* Decision chip */}
                  <View style={{ borderRadius: 10, paddingHorizontal: 8, paddingVertical: 4, borderWidth: 1.5, borderColor: decisionColor, marginLeft: 10 }}>
                    <Text style={{ fontFamily: Fonts.bodyBold, fontSize: 12, color: decisionColor }}>
                      {t(`simulator.${decisionKey}`)}
                    </Text>
                  </View>
                </View>

                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                  <View>
                    <Text style={{ fontFamily: Fonts.bodySemiBold, fontSize: 12, color: colors.textFaint }}>
                      {t('simulator.portfolio_est_profit')}
                    </Text>
                    <Text style={{ fontFamily: Fonts.bodyBold, fontSize: 16, color: profit != null && profit < 0 ? colors.error : GOLD, marginTop: 2 }}>
                      {fmt(profit)}
                    </Text>
                  </View>
                  <View style={{ alignItems: 'flex-end', gap: 4 }}>
                    <View style={{ flexDirection: 'row', gap: 4 }}>
                      {Array.from({ length: 3 }, (_, i) => (
                        <Ionicons key={i} name="star" size={14} color={i < ratingNum ? GOLD : colors.surface} />
                      ))}
                    </View>
                    <Text style={{ fontFamily: Fonts.body, fontSize: 12, color: colors.textFaint }}>{date}</Text>
                  </View>
                </View>
                </View>
              </View>
            );
          })
        )}
      </ScrollView>
    </View>
  );
}
