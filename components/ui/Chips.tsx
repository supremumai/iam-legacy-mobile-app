import { ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Fonts } from '../../constants/fonts';
import { GUTTER } from '../../constants/layout';
import { useColors } from '../../contexts/ThemeContext';
import type { IoniconName } from './IconButton';

export interface ChipOption<T> {
  value: T;
  label: string;
  icon?: string | null;
}

/** One-line, side-scrolling filter. */
export function ChipRow<T extends string | null>({
  options,
  value,
  onChange,
  inset = GUTTER,
}: {
  options: ChipOption<T>[];
  value: T;
  onChange: (value: T) => void;
  inset?: number;
}) {
  const colors = useColors();
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      style={{ flexGrow: 0 }}
      contentContainerStyle={{ gap: 8, paddingHorizontal: inset }}
    >
      {options.map((o) => {
        const active = o.value === value;
        const fg = active ? colors.background : colors.textSecondary;
        return (
          <TouchableOpacity
            key={o.value ?? '_all'}
            onPress={() => onChange(o.value)}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 6,
              height: 36,
              paddingHorizontal: 14,
              borderRadius: 18,
              backgroundColor: active ? colors.gold : colors.surfaceAlt,
            }}
          >
            {o.icon ? <Ionicons name={o.icon as IoniconName} size={14} color={fg} /> : null}
            <Text style={{ fontFamily: Fonts.bodySemiBold, fontSize: 14, color: fg }}>{o.label}</Text>
          </TouchableOpacity>
        );
      })}
    </ScrollView>
  );
}

/** Two or three equal choices, such as Courses / Simulator or Post / Poll. */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  const colors = useColors();
  return (
    <View style={{ flexDirection: 'row', backgroundColor: colors.surface, borderRadius: 12, padding: 3 }}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <TouchableOpacity
            key={o.value}
            onPress={() => onChange(o.value)}
            activeOpacity={0.8}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            style={{
              flex: 1,
              minHeight: 38,
              paddingHorizontal: 6,
              borderRadius: 10,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: active ? colors.gold : 'transparent',
            }}
          >
            <Text
              numberOfLines={1}
              style={{
                fontFamily: Fonts.bodySemiBold,
                fontSize: 14,
                color: active ? colors.background : colors.textSecondary,
              }}
            >
              {o.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}
