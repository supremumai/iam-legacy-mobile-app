import { ActivityIndicator, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Fonts } from '../../constants/fonts';
import { useColors } from '../../contexts/ThemeContext';

export type IoniconName = React.ComponentProps<typeof Ionicons>['name'];

/** 44pt touch target. `filled` draws the round background used in the top bar. */
export default function IconButton({
  icon,
  label,
  onPress,
  color,
  size = 22,
  filled = false,
  badge = 0,
  busy = false,
}: {
  icon: IoniconName;
  /** Read by screen readers. */
  label: string;
  onPress: () => void;
  color?: string;
  size?: number;
  filled?: boolean;
  badge?: number;
  busy?: boolean;
}) {
  const colors = useColors();
  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={busy}
      activeOpacity={0.6}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}
    >
      <View
        style={{
          width: 40,
          height: 40,
          borderRadius: 20,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: filled ? colors.surface : 'transparent',
        }}
      >
        {busy ? (
          <ActivityIndicator size="small" color={color ?? colors.textPrimary} />
        ) : (
          <Ionicons name={icon} size={size} color={color ?? colors.textPrimary} />
        )}
      </View>
      {badge > 0 ? (
        <View
          style={{
            position: 'absolute',
            top: 2,
            right: 0,
            minWidth: 18,
            height: 18,
            borderRadius: 9,
            paddingHorizontal: 4,
            backgroundColor: '#C4302B',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Text style={{ fontFamily: Fonts.bodyBold, fontSize: 11, color: '#FFFFFF' }}>
            {badge > 9 ? '9+' : badge}
          </Text>
        </View>
      ) : null}
    </TouchableOpacity>
  );
}
