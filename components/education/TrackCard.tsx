import { Image, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Fonts } from '../../constants/fonts';
import { GUTTER } from '../../constants/layout';
import { useColors } from '../../contexts/ThemeContext';
import { useLanguage } from '../../contexts/LanguageContext';
import IconButton from '../ui/IconButton';
import { getTrackIcon } from '../../lib/education';
import type { EduTrack } from '../../lib/education';

interface TrackCardProps {
  track: EduTrack;
  onPress: () => void;
  onEdit?: () => void;
  isDraft?: boolean;
}

export default function TrackCard({ track, onPress, onEdit, isDraft }: TrackCardProps) {
  const { t } = useLanguage();
  const colors = useColors();
  const icon = getTrackIcon(track.title);
  const totalModules = track.courses.reduce((sum, c) => sum + (c.modules_count ?? 0), 0);
  const progress = track.progress_percent ?? 0;
  const done = track.modules_done ?? 0;
  const barWidth = `${Math.min(Math.max(progress, 0), 100)}%` as const;

  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.75}
      accessibilityRole="button"
      style={{
        marginHorizontal: GUTTER,
        marginBottom: 12,
        borderRadius: 16,
        backgroundColor: colors.surface,
        padding: 14,
      }}
    >
      <View style={{ flexDirection: 'row', gap: 14 }}>
        {track.thumbnail_url ? (
          <Image source={{ uri: track.thumbnail_url }} style={{ width: 76, height: 76, borderRadius: 12 }} resizeMode="cover" />
        ) : (
          <View
            style={{ width: 76, height: 76, borderRadius: 12, backgroundColor: colors.surfaceAlt, alignItems: 'center', justifyContent: 'center' }}
          >
            <Ionicons name={icon as any} size={30} color={colors.gold} />
          </View>
        )}
        <View style={{ flex: 1, justifyContent: 'center', gap: 3 }}>
          <Text numberOfLines={2} style={{ fontFamily: Fonts.bodySemiBold, fontSize: 17, lineHeight: 23, color: colors.textPrimary }}>
            {track.title}
          </Text>
          {track.tagline ? (
            <Text numberOfLines={2} style={{ fontFamily: Fonts.body, fontSize: 14, lineHeight: 20, color: colors.textMuted }}>
              {track.tagline}
            </Text>
          ) : null}
          {isDraft ? (
            <Text style={{ fontFamily: Fonts.bodySemiBold, fontSize: 13, color: colors.warning }}>
              {t('education.admin_draft_badge')}
            </Text>
          ) : null}
        </View>
        {onEdit ? (
          <View style={{ marginTop: -8, marginRight: -10 }}>
            <IconButton icon="pencil-outline" size={18} color={colors.textMuted} label={t('education.admin_edit_track')} onPress={onEdit} />
          </View>
        ) : null}
      </View>

      <View style={{ height: 6, borderRadius: 3, backgroundColor: colors.whiteOverlay10, marginTop: 14, overflow: 'hidden' }}>
        {progress > 0 ? <View style={{ height: 6, width: barWidth, borderRadius: 3, backgroundColor: colors.gold }} /> : null}
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 }}>
        <Text style={{ fontFamily: Fonts.body, fontSize: 14, color: colors.textMuted }}>
          {progress > 0
            ? t('education.track_modules_done', { done, total: totalModules })
            : t('education.track_modules_label', { count: totalModules })}
        </Text>
        <Text style={{ fontFamily: Fonts.bodySemiBold, fontSize: 14, color: progress > 0 ? colors.gold : colors.textMuted }}>
          {progress > 0 ? `${progress}%` : t('education.track_not_started')}
        </Text>
      </View>
    </TouchableOpacity>
  );
}
