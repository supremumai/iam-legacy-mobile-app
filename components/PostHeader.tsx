import type { ReactNode } from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { useRouter } from 'expo-router';
import type { PostAuthor, Topic } from '../types/database';
import { Fonts } from '../constants/fonts';
import { useColors } from '../contexts/ThemeContext';
import { useLanguage } from '../contexts/LanguageContext';
import Avatar from './ui/Avatar';
import IconButton from './ui/IconButton';

/** Author, time and topic of a post or poll, with its options menu (edit, report, block). */
export default function PostHeader({
  author,
  name,
  time,
  topic,
  badge,
  onOptions,
}: {
  author: PostAuthor | null;
  name: string;
  time: string;
  topic: Topic | null;
  badge?: ReactNode;
  onOptions: () => void;
}) {
  const colors = useColors();
  const router = useRouter();
  const { t } = useLanguage();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
      <TouchableOpacity
        disabled={!author?.id}
        onPress={() => router.push(`/profile?id=${author?.id}` as any)}
        activeOpacity={0.7}
        accessibilityRole="button"
        style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 }}
      >
        <Avatar uri={author?.avatar_url} name={author?.full_name} size={42} />
        <View style={{ flex: 1 }}>
          <Text numberOfLines={1} style={{ fontFamily: Fonts.bodySemiBold, fontSize: 16, color: colors.textPrimary }}>
            {name}
          </Text>
          <Text numberOfLines={1} style={{ fontFamily: Fonts.body, fontSize: 13, lineHeight: 19, color: colors.textMuted }}>
            {time}
            {topic ? (
              <>
                {' · '}
                <Text style={{ fontFamily: Fonts.bodySemiBold, color: colors.gold }}>{topic.name}</Text>
              </>
            ) : null}
          </Text>
        </View>
      </TouchableOpacity>
      {badge}
      <View style={{ marginRight: -10 }}>
        <IconButton icon="ellipsis-horizontal" label={t('community.options')} color={colors.textMuted} onPress={onOptions} />
      </View>
    </View>
  );
}
