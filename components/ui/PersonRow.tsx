import type { ReactNode } from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { Fonts } from '../../constants/fonts';
import { useColors } from '../../contexts/ThemeContext';
import Avatar from './Avatar';

/** One person in a list: picture, name, second line, and something on the right. */
export default function PersonRow({
  name,
  avatarUrl,
  detail,
  left,
  right,
  highlighted = false,
  onPress,
}: {
  name: string;
  avatarUrl?: string | null;
  detail?: ReactNode;
  left?: ReactNode;
  right?: ReactNode;
  highlighted?: boolean;
  onPress?: () => void;
}) {
  const colors = useColors();
  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={!onPress}
      activeOpacity={0.6}
      accessibilityRole={onPress ? 'button' : undefined}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        minHeight: 64,
        paddingVertical: 8,
        paddingHorizontal: 8,
        borderRadius: 14,
        backgroundColor: highlighted ? colors.surface : 'transparent',
      }}
    >
      {left}
      <Avatar uri={avatarUrl} name={name} size={44} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text numberOfLines={1} style={{ fontFamily: Fonts.bodySemiBold, fontSize: 16, color: colors.textPrimary }}>
          {name}
        </Text>
        {typeof detail === 'string' ? (
          <Text numberOfLines={1} style={{ fontFamily: Fonts.body, fontSize: 14, color: colors.textMuted }}>
            {detail}
          </Text>
        ) : (
          detail
        )}
      </View>
      {right}
    </TouchableOpacity>
  );
}
