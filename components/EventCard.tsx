import { useState } from 'react';
import { Alert, Image, Linking, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { EventItem } from '../types/database';
import { Fonts } from '../constants/fonts';
import { GUTTER } from '../constants/layout';
import { useColors } from '../contexts/ThemeContext';
import { useIsAdmin } from '../hooks/useIsAdmin';
import { useLanguage } from '../contexts/LanguageContext';
import { formatEventWhen } from '../lib/dateFormat';
import ActionSheet from './ActionSheet';
import DateBlock from './DateBlock';
import Button from './ui/Button';
import IconButton, { type IoniconName } from './ui/IconButton';

interface Props {
  event: EventItem;
  isPast: boolean;
  isSaved?: boolean;
  onToggleSave?: (event: EventItem) => void;
  onDelete?: (event: EventItem) => void;
  onPress: (event: EventItem) => void;
}

/** One event in the list. Upcoming events show their picture and actions; past ones are a plain row. */
export default function EventCard({ event, isPast, isSaved = false, onToggleSave, onDelete, onPress }: Props) {
  const router = useRouter();
  const isAdmin = useIsAdmin();
  const { t, locale } = useLanguage();
  const colors = useColors();
  const [optionsVisible, setOptionsVisible] = useState(false);
  const [deleteVisible, setDeleteVisible] = useState(false);

  const attendees = event.attendees_count ?? 0;
  const goingLabel = attendees === 1 ? t('events.one_going') : t('events.count_going', { count: attendees });
  const place = event.is_online ? t('home.online') : event.location ?? t('events.in_person');

  const meta = (icon: IoniconName, text: string) => (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 }}>
      <Ionicons name={icon} size={15} color={colors.textMuted} />
      <Text numberOfLines={1} style={{ flex: 1, fontFamily: Fonts.body, fontSize: 14, color: colors.textSecondary }}>
        {text}
      </Text>
    </View>
  );

  return (
    <View
      style={{
        marginHorizontal: GUTTER,
        marginBottom: 12,
        borderRadius: 16,
        backgroundColor: colors.surface,
        overflow: 'hidden',
      }}
    >
      <TouchableOpacity activeOpacity={0.8} onPress={() => onPress(event)} accessibilityRole="button">
        {event.image_url && !isPast ? (
          <Image source={{ uri: event.image_url }} style={{ width: '100%', aspectRatio: 2.2 }} resizeMode="cover" />
        ) : null}
        <View style={{ flexDirection: 'row', gap: 14, padding: 14, paddingBottom: isPast ? 14 : 6 }}>
          <DateBlock iso={event.event_date} />
          <View style={{ flex: 1 }}>
            <Text numberOfLines={2} style={{ fontFamily: Fonts.bodySemiBold, fontSize: 17, lineHeight: 23, color: colors.textPrimary }}>
              {event.title ?? t('home.untitled_event')}
            </Text>
            {event.event_date ? meta('time-outline', formatEventWhen(event.event_date, locale)) : null}
            {meta(event.is_online ? 'videocam-outline' : 'location-outline', place)}
          </View>
        </View>
      </TouchableOpacity>

      {isPast ? null : (
        <View style={{ flexDirection: 'row', alignItems: 'center', paddingLeft: 14, paddingRight: 8, paddingBottom: 10, gap: 2 }}>
          <Text style={{ flex: 1, fontFamily: Fonts.body, fontSize: 14, color: colors.textMuted }}>{goingLabel}</Text>
          {isAdmin && onDelete ? (
            <IconButton
              icon="ellipsis-horizontal"
              label={t('events.options_title')}
              color={colors.textMuted}
              onPress={() => setOptionsVisible(true)}
            />
          ) : null}
          <IconButton
            icon={isSaved ? 'bookmark' : 'bookmark-outline'}
            label={t('community.save')}
            size={20}
            color={isSaved ? colors.gold : colors.textMuted}
            onPress={() => onToggleSave?.(event)}
          />
          {event.registration_url ? (
            <Button
              compact
              label={t('events.register')}
              style={{ marginLeft: 6, marginRight: 6 }}
              onPress={async () => {
                try {
                  await Linking.openURL(event.registration_url!);
                } catch {
                  Alert.alert(t('events.could_not_open_link'));
                }
              }}
            />
          ) : null}
        </View>
      )}

      {isPast && isAdmin && onDelete ? (
        <View style={{ position: 'absolute', top: 4, right: 4 }}>
          <IconButton
            icon="ellipsis-horizontal"
            label={t('events.options_title')}
            color={colors.textMuted}
            onPress={() => setOptionsVisible(true)}
          />
        </View>
      ) : null}

      <ActionSheet
        visible={optionsVisible}
        onClose={() => setOptionsVisible(false)}
        title={t('events.options_title')}
        actions={[
          { label: t('events.edit_event'), icon: 'create-outline', onPress: () => router.push(`/create-event?id=${event.id}` as any) },
          { label: t('events.delete_event'), icon: 'trash-outline', destructive: true, onPress: () => setDeleteVisible(true) },
        ]}
      />
      <ActionSheet
        visible={deleteVisible}
        onClose={() => setDeleteVisible(false)}
        title={`${t('events.delete_confirm_title')} ${t('events.delete_confirm_body')}`}
        actions={[{ label: t('events.delete'), icon: 'trash-outline', destructive: true, onPress: () => onDelete?.(event) }]}
      />
    </View>
  );
}
