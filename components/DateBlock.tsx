import { Text, View } from 'react-native';
import { Fonts } from '../constants/fonts';
import { useColors } from '../contexts/ThemeContext';
import { useLanguage } from '../contexts/LanguageContext';
import { formatDateBlock } from '../lib/dateFormat';

export default function DateBlock({ iso }: { iso: string | null }) {
  const colors = useColors();
  const { locale } = useLanguage();
  const { month, day } = formatDateBlock(iso, locale);
  return (
    <View
      style={{
        width: 52,
        height: 56,
        borderRadius: 12,
        backgroundColor: colors.surfaceAlt,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Text style={{ fontFamily: Fonts.bodySemiBold, fontSize: 12, color: colors.gold }}>{month}</Text>
      <Text style={{ fontFamily: Fonts.bodyBold, fontSize: 20, lineHeight: 25, color: colors.textPrimary }}>{day}</Text>
    </View>
  );
}
