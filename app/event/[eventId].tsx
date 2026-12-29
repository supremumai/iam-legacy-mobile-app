import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Image, Linking, ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useAuth } from '../../contexts/AuthContext';
import { useIsAdmin } from '../../hooks/useIsAdmin';
import { useColors } from '../../contexts/ThemeContext';
import { useLanguage } from '../../contexts/LanguageContext';
import { supabase } from '../../lib/supabase';
import { toggleSave, fetchSavedIds } from '../../lib/saves';
import { deleteEventImageIfOwned } from '../../lib/upload';
import { EventItem } from '../../types/database';
import ActionSheet from '../../components/ActionSheet';
import BottomBar from '../../components/ui/BottomBar';
import Button from '../../components/ui/Button';
import IconButton, { type IoniconName } from '../../components/ui/IconButton';
import { EmptyState } from '../../components/ui/List';
import ScreenHeader from '../../components/ui/ScreenHeader';
import { Fonts } from '../../constants/fonts';
import { GUTTER, pageWidth } from '../../constants/layout';
import { formatEventWhen } from '../../lib/dateFormat';

export default function EventDetailScreen() {
  const { eventId } = useLocalSearchParams<{ eventId: string }>();
  const router = useRouter();
  const { user } = useAuth();
  const isAdmin = useIsAdmin();
  const colors = useColors();
  const { t, locale } = useLanguage();

  const [event, setEvent] = useState<EventItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [isSaved, setIsSaved] = useState(false);
  const [showOptions, setShowOptions] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!eventId) return;
    (async () => {
      setLoading(true);
      setError(false);
      try {
        const { data, error: fetchError } = await supabase
          .from('events')
          .select('*')
          .eq('id', eventId)
          .single();

        if (fetchError || !data) {
          setError(true);
          setLoading(false);
          return;
        }

        setEvent(data as EventItem);

        if (user?.id) {
          const saved = await fetchSavedIds('event', [data.id], user.id);
          setIsSaved(saved.has(data.id));
        }
      } catch {
        setError(true);
      } finally {
        setLoading(false);
      }
    })();
  }, [eventId, user?.id]);

  const handleToggleSave = async () => {
    if (!event || !user?.id) return;
    const wasSaved = isSaved;
    setIsSaved(!wasSaved);
    try {
      await toggleSave('event', event.id, user.id, wasSaved);
    } catch {
      setIsSaved(wasSaved);
      Alert.alert(t('common.error_title'), t('event_detail.could_not_save'));
    }
  };

  const handleDelete = async () => {
    if (!event) return;
    setDeleting(true);
    try {
      const { error: deleteError } = await supabase.from('events').delete().eq('id', event.id);
      if (deleteError) throw deleteError;
      void deleteEventImageIfOwned(event.image_url);
      router.back();
    } catch {
      setDeleting(false);
      setShowDeleteConfirm(false);
      Alert.alert(t('common.error_title'), t('event_detail.could_not_delete'));
    }
  };

  const openMap = () => {
    const q = encodeURIComponent(event?.location ?? '');
    Linking.openURL(`https://maps.apple.com/?q=${q}`).catch(() =>
      Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${q}`),
    );
  };

  const handleRegister = async () => {
    if (!event?.registration_url) return;
    try {
      await Linking.openURL(event.registration_url);
    } catch {
      Alert.alert(t('common.error_title'), t('event_detail.could_not_open_link'));
    }
  };

  const actions = event ? (
    <>
      {user ? (
        <IconButton
          icon={isSaved ? 'bookmark' : 'bookmark-outline'}
          label={isSaved ? t('event_detail.saved') : t('event_detail.save')}
          onPress={handleToggleSave}
          color={isSaved ? colors.gold : undefined}
          filled
        />
      ) : null}
      {isAdmin ? (
        <IconButton
          icon="ellipsis-horizontal"
          label={t('event_detail.options_title')}
          onPress={() => setShowOptions(true)}
          busy={deleting}
          filled
        />
      ) : null}
    </>
  ) : null;

  if (loading || error || !event) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background }}>
        <ScreenHeader />
        {loading ? (
          <ActivityIndicator color={colors.gold} size="large" style={{ marginTop: 64 }} />
        ) : (
          <EmptyState
            icon="calendar-outline"
            title={error ? t('event_detail.could_not_load') : t('event_detail.not_found')}
          />
        )}
      </View>
    );
  }

  const attendees = event.attendees_count ?? 0;

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScreenHeader right={actions} />
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ ...pageWidth, paddingHorizontal: GUTTER, paddingTop: 4, paddingBottom: 32 }}
      >
        {event.image_url ? (
          <Image
            source={{ uri: event.image_url }}
            style={{ width: '100%', aspectRatio: 16 / 9, borderRadius: 16, marginBottom: 20, backgroundColor: colors.surface }}
            resizeMode="cover"
          />
        ) : null}

        <Text
          accessibilityRole="header"
          style={{ fontFamily: Fonts.heading, fontSize: 26, lineHeight: 34, color: colors.textPrimary }}
        >
          {event.title ?? ''}
        </Text>

        <View style={{ backgroundColor: colors.surface, borderRadius: 14, marginTop: 16, paddingHorizontal: 14, paddingVertical: 6 }}>
          {event.event_date ? (
            <InfoLine icon="calendar-outline" text={formatEventWhen(event.event_date, locale)} />
          ) : null}
          {event.is_online ? (
            <InfoLine icon="globe-outline" text={t('event_detail.online')} />
          ) : event.location ? (
            <InfoLine icon="location-outline" text={event.location} onPress={openMap} />
          ) : null}
          {attendees > 0 ? (
            <InfoLine
              icon="people-outline"
              text={
                attendees === 1
                  ? t('event_detail.attendees_one')
                  : t('event_detail.attendees_count', { count: attendees })
              }
            />
          ) : null}
        </View>

        {event.description ? (
          <>
            <Text
              accessibilityRole="header"
              style={{ fontFamily: Fonts.bodySemiBold, fontSize: 18, color: colors.textPrimary, marginTop: 28, marginBottom: 8 }}
            >
              {t('event_detail.description')}
            </Text>
            <Text style={{ fontFamily: Fonts.body, fontSize: 16, lineHeight: 26, color: colors.textSecondary }}>
              {event.description}
            </Text>
          </>
        ) : null}
      </ScrollView>

      {event.registration_url ? (
        <BottomBar>
          <Button label={t('event_detail.register')} icon="open-outline" onPress={handleRegister} />
        </BottomBar>
      ) : null}

      <ActionSheet
        visible={showOptions}
        onClose={() => setShowOptions(false)}
        title={event.title ?? undefined}
        actions={[
          {
            label: t('event_detail.edit'),
            icon: 'pencil-outline',
            onPress: () => router.push(`/create-event?id=${event.id}` as any),
          },
          {
            label: t('event_detail.delete'),
            icon: 'trash-outline',
            destructive: true,
            onPress: () => setShowDeleteConfirm(true),
          },
        ]}
      />
      <ActionSheet
        visible={showDeleteConfirm}
        onClose={() => setShowDeleteConfirm(false)}
        title={`${t('event_detail.delete_confirm_title')} ${t('event_detail.delete_confirm_body')}`}
        actions={[
          { label: t('event_detail.delete'), icon: 'trash-outline', destructive: true, onPress: handleDelete },
        ]}
      />
    </View>
  );
}

function InfoLine({ icon, text, onPress }: { icon: IoniconName; text: string; onPress?: () => void }) {
  const colors = useColors();
  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={!onPress}
      activeOpacity={0.6}
      accessibilityRole={onPress ? 'link' : undefined}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44, paddingVertical: 6 }}
    >
      <Ionicons name={icon} size={20} color={colors.textMuted} />
      <Text style={{ flex: 1, fontFamily: Fonts.body, fontSize: 16, lineHeight: 22, color: onPress ? colors.gold : colors.textPrimary }}>
        {text}
      </Text>
    </TouchableOpacity>
  );
}
