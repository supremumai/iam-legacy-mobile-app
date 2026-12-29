import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useAuth } from '../contexts/AuthContext';
import { useBlocks } from '../contexts/BlocksContext';
import { excludeBlocked } from '../lib/moderation';
import { useLanguage } from '../contexts/LanguageContext';
import { supabase } from '../lib/supabase';
import { formatRelativeTime } from '../lib/time';
import { NotificationWithActor, PostAuthor } from '../types/database';
import ScreenHeader from '../components/ui/ScreenHeader';
import { EmptyState } from '../components/ui/List';
import Avatar from '../components/ui/Avatar';
import type { IoniconName } from '../components/ui/IconButton';
import { Fonts } from '../constants/fonts';
import { pageWidth } from '../constants/layout';
import { useColors } from '../contexts/ThemeContext';

const KINDS: Record<string, { icon: IoniconName; text: string }> = {
  report: { icon: 'flag', text: 'moderation.notif_report' },
  post_like: { icon: 'heart', text: 'notifications.liked_post' },
  post_comment: { icon: 'chatbubble', text: 'notifications.commented_post' },
  mention: { icon: 'at', text: 'notifications.mentioned_you' },
  comment_reply: { icon: 'arrow-undo', text: 'notifications.replied_comment' },
};

function normalizeActor(raw: any): PostAuthor | null {
  const profiles = raw['profiles'];
  const actorRaw = Array.isArray(profiles) ? (profiles[0] ?? null) : (profiles ?? null);
  if (!actorRaw) return null;
  return {
    id: actorRaw.id,
    full_name: actorRaw.full_name ?? null,
    username: actorRaw.username ?? null,
    avatar_url: actorRaw.avatar_url ?? null,
  };
}

export default function NotificationsScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user } = useAuth();
  const { locale, t } = useLanguage();
  const colors = useColors();
  const { blockedIds, blockedKey, loaded: blocksLoaded } = useBlocks();

  const [notifications, setNotifications] = useState<NotificationWithActor[]>([]);
  // Track which items were unread at open-time — stays stable after mark-as-read fires
  const [wasUnreadIds, setWasUnreadIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!blocksLoaded) return;
    if (!user?.id) {
      setLoading(false);
      return;
    }

    let cancelled = false;

    (async () => {
      try {
        const { data, error: fetchError } = await excludeBlocked(
          supabase
            .from('notifications')
            .select(
              'id, recipient_id, actor_id, type, post_id, comment_id, is_read, created_at, profiles!notifications_actor_id_fkey(id, full_name, username, avatar_url)',
            )
            .eq('recipient_id', user.id),
          'actor_id',
          blockedIds,
        )
          .order('created_at', { ascending: false })
          .limit(100);

        if (fetchError) {
          console.warn('[Notifications] fetch error:', fetchError.message);
          if (!cancelled) setError(true);
          return;
        }

        const normalized: NotificationWithActor[] = (data ?? []).map((raw: any) => ({
          id: raw.id,
          recipient_id: raw.recipient_id,
          actor_id: raw.actor_id,
          type: raw.type as NotificationWithActor['type'],
          post_id: raw.post_id,
          comment_id: raw.comment_id ?? null,
          is_read: raw.is_read,
          created_at: raw.created_at,
          actor: normalizeActor(raw),
        }));

        if (cancelled) return;

        // Capture which items were unread before we mark them read
        const unreadIds = new Set(
          normalized.filter((n) => !n.is_read).map((n) => n.id),
        );
        setWasUnreadIds(unreadIds);

        // Optimistically mark all as read locally
        const allRead = normalized.map((n) => ({ ...n, is_read: true }));
        setNotifications(allRead);

        // Fire-and-forget DB update for unread rows
        if (unreadIds.size > 0) {
          supabase
            .from('notifications')
            .update({ is_read: true })
            .eq('recipient_id', user.id)
            .eq('is_read', false)
            .then(({ error: updateError }) => {
              if (updateError) {
                console.warn('[Notifications] mark-as-read error:', updateError.message);
              }
            });
        }
      } catch (e) {
        console.warn('[Notifications] fetch threw:', e);
        if (!cancelled) setError(true);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [user?.id, blocksLoaded, blockedKey, reloadKey]);

  // Instant hide when a notification's actor has just been blocked.
  const visibleNotifications = notifications.filter((n) => !blockedIds.has(n.actor_id));

  if (!loading && error) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background }}>
        <ScreenHeader title={t('notifications.title')} />
        <EmptyState
          icon="cloud-offline-outline"
          title={t('notifications.could_not_load')}
          action={t('events.retry')}
          onAction={() => {
            setError(false);
            setLoading(true);
            setReloadKey((k) => k + 1);
          }}
        />
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScreenHeader title={t('notifications.title')} />

      {loading ? (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <ActivityIndicator color={colors.gold} size="large" />
        </View>
      ) : (
        <FlatList<NotificationWithActor>
          data={visibleNotifications}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ ...pageWidth, paddingHorizontal: 8, paddingTop: 4, paddingBottom: insets.bottom + 24 }}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={
            <EmptyState
              icon="notifications-outline"
              title={t('notifications.empty')}
              body={t('notifications.empty_body')}
            />
          }
          renderItem={({ item: notification }) => {
            const actor = notification.actor;
            const actorName = actor?.full_name ?? t('profile.legacy_member_fallback');
            const kind = KINDS[notification.type] ?? KINDS.comment_reply;
            const wasUnread = wasUnreadIds.has(notification.id);
            return (
              <TouchableOpacity
                onPress={() =>
                  router.push(
                    (notification.type === 'report' ? '/admin/reports' : `/post?id=${notification.post_id}`) as any,
                  )
                }
                activeOpacity={0.6}
                accessibilityRole="button"
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 12,
                  minHeight: 68,
                  paddingHorizontal: 8,
                  paddingVertical: 10,
                  marginBottom: 2,
                  borderRadius: 14,
                  backgroundColor: wasUnread ? colors.surface : 'transparent',
                }}
              >
                <View>
                  <Avatar uri={actor?.avatar_url} name={actorName} size={44} />
                  <View
                    style={{
                      position: 'absolute',
                      bottom: -5,
                      right: -7,
                      width: 22,
                      height: 22,
                      borderRadius: 11,
                      backgroundColor: colors.background,
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <Ionicons name={kind.icon} size={13} color={colors.gold} />
                  </View>
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={{ fontFamily: Fonts.body, fontSize: 15, lineHeight: 21, color: colors.textPrimary }}>
                    <Text style={{ fontFamily: Fonts.bodySemiBold }}>{actorName}</Text>
                    {t(kind.text)}
                  </Text>
                  <Text style={{ fontFamily: Fonts.body, fontSize: 13, color: colors.textMuted }}>
                    {formatRelativeTime(notification.created_at, locale)}
                  </Text>
                </View>
                {wasUnread ? (
                  <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: colors.gold, marginRight: 4 }} />
                ) : null}
              </TouchableOpacity>
            );
          }}
        />
      )}
    </View>
  );
}
