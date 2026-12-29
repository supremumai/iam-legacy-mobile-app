import { ActivityIndicator, Text, TouchableOpacity, type StyleProp, type ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Fonts } from '../../constants/fonts';
import { useColors } from '../../contexts/ThemeContext';
import type { IoniconName } from './IconButton';

export default function Button({
  label,
  onPress,
  variant = 'primary',
  icon,
  compact = false,
  disabled = false,
  busy = false,
  style,
}: {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'danger';
  icon?: IoniconName;
  compact?: boolean;
  disabled?: boolean;
  busy?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const colors = useColors();
  const primary = variant === 'primary';
  const off = disabled && !busy;
  const fg = off ? colors.textFaint : primary ? colors.background : variant === 'danger' ? colors.error : colors.textPrimary;
  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={disabled || busy}
      activeOpacity={0.75}
      accessibilityRole="button"
      style={[
        {
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 8,
          minHeight: compact ? 38 : 50,
          paddingHorizontal: compact ? 16 : 20,
          borderRadius: compact ? 19 : 14,
          backgroundColor: off || !primary ? colors.surfaceAlt : colors.gold,
        },
        style,
      ]}
    >
      {busy ? (
        <ActivityIndicator size="small" color={fg} />
      ) : (
        <>
          {icon ? <Ionicons name={icon} size={compact ? 17 : 19} color={fg} /> : null}
          <Text numberOfLines={1} style={{ fontFamily: Fonts.bodySemiBold, fontSize: compact ? 14 : 16, color: fg }}>
            {label}
          </Text>
        </>
      )}
    </TouchableOpacity>
  );
}
