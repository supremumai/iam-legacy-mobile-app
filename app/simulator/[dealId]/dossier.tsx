import { useEffect, useState } from 'react';
import { LayoutAnimation, Platform, Text, TouchableOpacity, UIManager, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useLanguage } from '../../../contexts/LanguageContext';
import { useColors } from '../../../contexts/ThemeContext';
import SimStage from '../../../components/SimStage';
import Button from '../../../components/ui/Button';
import { Fonts } from '../../../constants/fonts';
import { fetchDealFull, updatePlay, SimDealFull, SimDealFact } from '../../../lib/simulator';

// Enable LayoutAnimation on Android
if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

const MAX_FICHAS = 3;
interface DossierCard {
  labelKey: string;
  value: string | null;
}

function buildDossierCards(deal: SimDealFull, t: (k: string) => string): DossierCard[] {
  return [
    { labelKey: 'simulator.stage2_attr_price', value: `$${deal.price.toLocaleString()}` },
    { labelKey: 'simulator.stage2_attr_zoning', value: deal.zoning },
    { labelKey: 'simulator.stage2_attr_lot', value: deal.lot_size_sqft ? `${deal.lot_size_sqft.toLocaleString()} ${t('simulator.sqft_unit')}` : null },
    { labelKey: 'simulator.stage2_attr_utilities', value: deal.utilities },
    { labelKey: 'simulator.stage2_attr_flood', value: deal.flood_zone },
    { labelKey: 'simulator.stage2_attr_owner', value: deal.current_owner },
    { labelKey: 'simulator.stage2_attr_jurisdiction', value: deal.jurisdiction },
    { labelKey: 'simulator.stage2_attr_date', value: deal.purchase_date },
  ].filter((c) => c.value != null) as DossierCard[];
}

export default function DossierScreen() {
  const { dealId, playId } = useLocalSearchParams<{ dealId: string; playId: string }>();
  const router = useRouter();
  const { t } = useLanguage();
  const colors = useColors();

  const [deal, setDeal] = useState<SimDealFull | null>(null);
  const [loading, setLoading] = useState(true);
  const [fichasLeft, setFichasLeft] = useState(MAX_FICHAS);
  const [revealedIds, setRevealedIds] = useState<Set<string>>(new Set());
  const [locked, setLocked] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    fetchDealFull(dealId)
      .then(setDeal)
      .catch(() => setErrorMsg(t('common.unknown_error')))
      .finally(() => setLoading(false));
  }, [dealId]);

  const handleReveal = (fact: SimDealFact) => {
    if (locked) return;
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    if (revealedIds.has(fact.id)) {
      // Collapse and refund
      const next = new Set(revealedIds);
      next.delete(fact.id);
      setRevealedIds(next);
      setFichasLeft((f) => Math.min(MAX_FICHAS, f + 1));
    } else {
      if (fichasLeft <= 0) return;
      const next = new Set(revealedIds);
      next.add(fact.id);
      setRevealedIds(next);
      setFichasLeft((f) => f - 1);
    }
  };

  const handleContinue = async () => {
    setLocked(true);
    if (playId) {
      await updatePlay(playId, { facts_investigated: Array.from(revealedIds) }).catch(() => {});
    }
    router.push(`/simulator/${dealId}/zoning?playId=${playId ?? ''}` as any);
  };

  const title = t('simulator.stage2_dossier_header');

  if (loading || !deal) return <SimStage step={2} title={title} loading={loading} error={errorMsg} />;

  const cards = buildDossierCards(deal, t);
  const GOLD = colors.gold;

  return (
    <SimStage
      step={2}
      title={title}
      error={errorMsg}
      onCloseError={() => setErrorMsg(null)}
      footer={<Button label={t('simulator.stage2_continue')} onPress={handleContinue} disabled={locked} />}
    >
      {/* Every known fact at a glance, two per row */}
      <View style={{ backgroundColor: colors.surface, borderRadius: 14, padding: 14, flexDirection: 'row', flexWrap: 'wrap', rowGap: 14 }}>
        {cards.map((item) => (
          <View key={item.labelKey} style={{ width: '50%', paddingRight: 10 }}>
            <Text style={{ fontFamily: Fonts.body, fontSize: 13, color: colors.textMuted }}>{t(item.labelKey)}</Text>
            <Text style={{ fontFamily: Fonts.bodySemiBold, fontSize: 16, lineHeight: 22, color: colors.textPrimary }}>
              {item.value}
            </Text>
          </View>
        ))}
      </View>

      {deal.facts.length > 0 ? (
        <>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 28 }}>
            <Text
              accessibilityRole="header"
              style={{ flex: 1, fontFamily: Fonts.bodySemiBold, fontSize: 18, color: colors.textPrimary }}
            >
              {t('simulator.stage2_research')}
            </Text>
            {Array.from({ length: MAX_FICHAS }).map((_, i) => (
              <Ionicons
                key={i}
                name={i < fichasLeft ? 'search-circle' : 'search-circle-outline'}
                size={26}
                color={i < fichasLeft ? GOLD : colors.textFaint}
              />
            ))}
          </View>
          <Text style={{ fontFamily: Fonts.body, fontSize: 14, lineHeight: 20, color: colors.textMuted, marginTop: 4, marginBottom: 12 }}>
            {t('simulator.stage2_fichas_hint')}
          </Text>
            <View style={{ gap: 8 }}>
              {deal.facts.map((fact) => {
                const revealed = revealedIds.has(fact.id);
                const canInteract = !locked && (revealed || fichasLeft > 0);

                return (
                  <TouchableOpacity
                    key={fact.id}
                    activeOpacity={canInteract ? 0.75 : 1}
                    onPress={canInteract ? () => handleReveal(fact) : undefined}
                    style={{
                      backgroundColor: colors.surface,
                      borderRadius: 14,
                      borderWidth: 1,
                      borderColor: revealed ? GOLD + '60' : colors.border,
                      overflow: 'hidden',
                    }}
                  >
                    {/* Header row */}
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14 }}>
                      <Ionicons
                        name={(fact.icon ?? 'search-outline') as any}
                        size={18}
                        color={revealed ? GOLD : colors.textMuted}
                      />
                      <Text style={{ flex: 1, fontFamily: Fonts.bodySemiBold, fontSize: 15, color: revealed ? colors.textPrimary : colors.textMuted }}>
                        {fact.title}
                      </Text>
                      {!revealed && !locked && (
                        fichasLeft > 0 ? (
                          <Ionicons name="lock-closed-outline" size={16} color={colors.textFaint} />
                        ) : (
                          <Text style={{ fontFamily: Fonts.body, fontSize: 12, color: colors.textFaint }}>
                            {t('simulator.stage2_no_fichas')}
                          </Text>
                        )
                      )}
                      {revealed && !locked && (
                        <Ionicons name="chevron-up" size={16} color={GOLD} />
                      )}
                    </View>

                    {/* Revealed content */}
                    {revealed && (
                      <View style={{ paddingHorizontal: 14, paddingBottom: 14, paddingTop: 0 }}>
                        <View style={{ height: 1, backgroundColor: GOLD + '30', marginBottom: 10 }} />
                        <Text style={{ fontFamily: Fonts.body, fontSize: 15, color: colors.textSecondary, lineHeight: 23 }}>
                          {fact.content}
                        </Text>
                      </View>
                    )}
                  </TouchableOpacity>
                );
              })}
            </View>
        </>
      ) : null}
    </SimStage>
  );
}
