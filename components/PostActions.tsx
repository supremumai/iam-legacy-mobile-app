import { Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Fonts } from '../constants/fonts';
import { useColors } from '../contexts/ThemeContext';
import { useLanguage } from '../contexts/LanguageContext';

/** Like, comment and save, with full-size touch targets. */
export default function PostActions({
  likes,
  comments,
  isLiked,
  isSaved,
  onLike,
  onComment,
  onSave,
}: {
  likes: number;
  comments: number;
  isLiked: boolean;
  isSaved: boolean;
  onLike: () => void;
  onComment: () => void;
  onSave: () => void;
}) {
  const colors = useColors();
  const { t } = useLanguage();
  const items = [
    { key: 'like', label: t('community.like'), icon: isLiked ? 'heart' : 'heart-outline', on: isLiked, color: colors.error, count: likes, onPress: onLike },
    { key: 'comments', label: t('community.comments'), icon: 'chatbubble-outline', on: false, color: colors.gold, count: comments, onPress: onComment },
    { key: 'save', label: t('community.save'), icon: isSaved ? 'bookmark' : 'bookmark-outline', on: isSaved, color: colors.gold, count: null, onPress: onSave },
  ] as const;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginLeft: -8, marginRight: -10, marginTop: 4, marginBottom: -8 }}>
      {items.map((i) => (
        <TouchableOpacity
          key={i.key}
          onPress={i.onPress}
          activeOpacity={0.6}
          accessibilityRole="button"
          accessibilityLabel={i.count === null ? i.label : `${i.label}: ${i.count}`}
          accessibilityState={{ selected: i.on }}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 7,
            height: 44,
            minWidth: 44,
            paddingHorizontal: 8,
            marginLeft: i.key === 'save' ? 'auto' : 0,
          }}
        >
          <Ionicons name={i.icon} size={20} color={i.on ? i.color : colors.textMuted} />
          {i.count === null ? null : (
            <Text style={{ fontFamily: Fonts.bodySemiBold, fontSize: 14, color: colors.textMuted }}>{i.count}</Text>
          )}
        </TouchableOpacity>
      ))}
    </View>
  );
}
