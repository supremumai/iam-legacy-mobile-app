import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useLanguage } from '../../../contexts/LanguageContext';
import { useColors } from '../../../contexts/ThemeContext';
import SimStage from '../../../components/SimStage';
import Button from '../../../components/ui/Button';
import IconButton from '../../../components/ui/IconButton';
import { Fonts } from '../../../constants/fonts';
import { fetchDealFull, fetchPlay, updatePlay, SimDealFull } from '../../../lib/simulator';
import {
  calcNumbers,
  closingPct,
  DEFAULT_COST_PER_SQFT,
  HOLDING_RATE_PER_MONTH,
  mergeAdjustedNumbers,
} from '../../../lib/simMath';

function fmt(n: number) {
  return '$' + Math.round(n).toLocaleString();
}

interface StepperProps {
  label: string;
  value: number;
  unit: string;
  step: number;
  min: number;
  max: number;
  onChange: (v: number) => void;
  colors: ReturnType<typeof import('../../../contexts/ThemeContext').useColors>;
}

function Stepper({ label, value, unit, step, min, max, onChange, colors }: StepperProps) {
  const { t } = useLanguage();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 10 }}>
      <View style={{ flex: 1 }}>
        <Text style={{ fontFamily: Fonts.body, fontSize: 14, color: colors.textMuted }}>{label}</Text>
        <Text style={{ fontFamily: Fonts.bodyBold, fontSize: 20, lineHeight: 27, color: colors.textPrimary }}>
          {unit === '$' ? fmt(value) : `${value.toLocaleString()} ${unit}`}
        </Text>
      </View>
      <IconButton
        icon="remove"
        label={`${t('simulator.decrease')}: ${label}`}
        onPress={() => onChange(Math.max(min, value - step))}
        color={value <= min ? colors.textFaint : colors.gold}
        filled
      />
      <IconButton
        icon="add"
        label={`${t('simulator.increase')}: ${label}`}
        onPress={() => onChange(Math.min(max, value + step))}
        color={value >= max ? colors.textFaint : colors.gold}
        filled
      />
    </View>
  );
}

export default function NumbersScreen() {
  const { dealId, playId, adjusting } = useLocalSearchParams<{ dealId: string; playId: string; adjusting?: string }>();
  const isAdjusting = adjusting === 'true';
  const router = useRouter();
  const { t } = useLanguage();
  const colors = useColors();
  const GOLD = colors.gold;

  const [deal, setDeal] = useState<SimDealFull | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [buildSqft, setBuildSqft] = useState(2000);
  const [holdingMonths, setHoldingMonths] = useState(12);
  const [salePrice, setSalePrice] = useState(500000);

  useEffect(() => {
    const dealPromise = fetchDealFull(dealId);
    const playPromise = (isAdjusting && playId) ? fetchPlay(playId) : Promise.resolve(null);
    Promise.all([dealPromise, playPromise])
      .then(([d, play]) => {
        setDeal(d);
        if (isAdjusting && play?.numbers) {
          const n = play.numbers as Record<string, number>;
          setBuildSqft(n.build_sqft ?? d.expert_build_sqft ?? 2000);
          setHoldingMonths(n.holding_months ?? d.expert_holding_months ?? 12);
          setSalePrice(n.sale_price ?? d.expert_sale_price ?? Math.round(d.price * 1.6));
        } else {
          setBuildSqft(d.expert_build_sqft ?? 2000);
          setHoldingMonths(d.expert_holding_months ?? 12);
          setSalePrice(d.expert_sale_price ?? Math.round(d.price * 1.6));
        }
      })
      .catch(() => setErrorMsg(t('common.unknown_error')))
      .finally(() => setLoading(false));
  }, [dealId, playId, isAdjusting]);

  if (loading || !deal) {
    return <SimStage step={4} title={t('simulator.stage4_title')} loading={loading} error={errorMsg} />;
  }

  const { constructionCost, holdingCost, closingCost, profit } = calcNumbers(deal, buildSqft, holdingMonths, salePrice);

  const barPct = Math.max(0, Math.min(profit / (deal.price * 0.6), 1)) * 100;
  const profitColor = profit < 0 ? colors.error : profit < deal.price * 0.05 ? colors.textMuted : GOLD;

  const handleContinue = async () => {
    setSaving(true);
    try {
      if (playId) {
        const numbers = {
          purchase_price: deal.price,
          build_sqft: buildSqft,
          cost_per_sqft: deal.expert_cost_per_sqft ?? DEFAULT_COST_PER_SQFT,
          holding_months: holdingMonths,
          sale_price: salePrice,
          construction_cost: constructionCost,
          holding_cost: holdingCost,
          closing_cost: closingCost,
          gross_profit: profit,
        };
        if (isAdjusting) {
          const play = await fetchPlay(playId);
          const previous = (play.numbers ?? {}) as Record<string, number>;
          await updatePlay(playId, { numbers: mergeAdjustedNumbers(previous, numbers) });
        } else {
          await updatePlay(playId, { numbers });
        }
      }
    } catch {
      // best-effort
    }
    setSaving(false);
    if (isAdjusting) {
      router.push(`/simulator/${dealId}/surprise?playId=${playId ?? ''}` as any);
    } else {
      router.push(`/simulator/${dealId}/loan?playId=${playId ?? ''}` as any);
    }
  };

  return (
    <SimStage
      step={4}
      title={t('simulator.stage4_title')}
      error={errorMsg}
      onCloseError={() => setErrorMsg(null)}
      footer={<Button label={isAdjusting ? t('simulator.stage4_back_to_surprise') : t('simulator.stage4_continue')} onPress={handleContinue} busy={saving} />}
    >
      {/* El Contador */}
      <View style={{ backgroundColor: colors.surface, borderRadius: 16, padding: 20, marginBottom: 24, borderWidth: 1, borderColor: GOLD + '40' }}>
        <Text style={{ fontFamily: Fonts.bodySemiBold, fontSize: 12, color: GOLD, marginBottom: 8 }}>
          {t('simulator.stage4_counter_label')}
        </Text>
        <Text style={{ fontFamily: Fonts.bodyBold, fontSize: 36, color: profitColor, marginBottom: 12 }}>
          {profit < 0 ? '-' : '+'}{fmt(Math.abs(profit))}
        </Text>
        <View style={{ height: 8, backgroundColor: colors.surface, borderRadius: 4, overflow: 'hidden' }}>
          <View style={{ width: `${barPct}%`, height: '100%', backgroundColor: profitColor, borderRadius: 4 }} />
        </View>
      </View>

      {/* Steppers */}
      <Stepper
        label={t('simulator.stage4_build_sqft')}
        value={buildSqft}
        unit={t('simulator.sqft_unit')}
        step={250}
        min={500}
        max={10000}
        onChange={setBuildSqft}
        colors={colors}
      />
      <Stepper
        label={t('simulator.stage4_holding')}
        value={holdingMonths}
        unit={t('simulator.stage4_months_unit')}
        step={1}
        min={1}
        max={36}
        onChange={setHoldingMonths}
        colors={colors}
      />
      <Stepper
        label={t('simulator.stage4_sale_price')}
        value={salePrice}
        unit="$"
        step={10000}
        min={50000}
        max={5000000}
        onChange={setSalePrice}
        colors={colors}
      />

      {/* Summary card */}
      <View style={{ backgroundColor: colors.surface, borderRadius: 14, padding: 18, marginTop: 8, borderWidth: 1, borderColor: colors.border, gap: 10 }}>
        {[
          { label: t('simulator.stage4_construction'), value: fmt(constructionCost), hint: `${buildSqft.toLocaleString()} ${t('simulator.sqft_unit')} × $${deal.expert_cost_per_sqft ?? DEFAULT_COST_PER_SQFT}/${t('simulator.sqft_unit')}` },
          { label: t('simulator.stage4_holding_cost'), value: fmt(holdingCost), hint: `${HOLDING_RATE_PER_MONTH * 100}% × ${holdingMonths} ${t('simulator.stage4_months_unit')}` },
          { label: t('simulator.stage4_closing_cost'), value: fmt(closingCost), hint: `${closingPct(deal)}% ${t('simulator.stage4_of_sale')}` },
        ].map(({ label, value, hint }) => (
          <View key={label}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Text style={{ fontFamily: Fonts.body, fontSize: 15, color: colors.textMuted }}>{label}</Text>
              <Text style={{ fontFamily: Fonts.bodySemiBold, fontSize: 15, color: colors.textSecondary }}>{value}</Text>
            </View>
            <Text style={{ fontFamily: Fonts.body, fontSize: 12, color: colors.textFaint, marginTop: 2 }}>{hint}</Text>
          </View>
        ))}
        <View style={{ height: 1, backgroundColor: colors.border }} />
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Text style={{ fontFamily: Fonts.bodyBold, fontSize: 16, color: colors.textPrimary }}>{t('simulator.stage4_gross_profit')}</Text>
          <Text style={{ fontFamily: Fonts.bodyBold, fontSize: 16, color: profitColor }}>{profit >= 0 ? '' : '-'}{fmt(Math.abs(profit))}</Text>
        </View>
      </View>
    </SimStage>
  );
}
