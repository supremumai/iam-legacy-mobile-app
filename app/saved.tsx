import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, Image, RefreshControl, ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useAuth } from '../contexts/AuthContext';
import { useBlocks } from '../contexts/BlocksContext';
import { excludeBlocked } from '../lib/moderation';
import { useLanguage } from '../contexts/LanguageContext';
import { supabase } from '../lib/supabase';
import { toggleSave } from '../lib/saves';
import { HomeEventCard, HomePostCard as FullHomePostCard } from '../lib/home';
import { formatEventWhen } from '../lib/dateFormat';
import { findFirstYouTubeVideoId, youTubeThumbnailUrl } from '../lib/youtube';
import ScreenHeader from '../components/ui/ScreenHeader';
import { formatRelativeTime } from '../lib/time';
import { plainMentions } from '../components/MentionText';
import IconButton, { type IoniconName } from '../components/ui/IconButton';
import { EmptyState, SectionTitle } from '../components/ui/List';
import { Fonts } from '../constants/fonts';
import { GUTTER, pageWidth } from '../constants/layout';
import { useColors } from '../contexts/ThemeContext';

// This screen only loads the fields it shows.
type HomePostCard = Pick<
  FullHomePostCard,
  'id' | 'authorId' | 'content' | 'image_url' | 'created_at' | 'authorName'
>;

// ─── Display-name helper (mirrors private fn in lib/home.ts) ─────────────────

function resolveDisplayName(profilesRaw: unknown, legacyFallback: string): string {
  const p: Record<string, unknown> | null = Array.isArray(profilesRaw)
    ? ((profilesRaw[0] as Record<string, unknown>) ?? null)
    : ((profilesRaw as Record<string, unknown>) ?? null);
  if (!p) return legacyFallback;
  if (p.full_name) return String(p.full_name);
  if (p.username) return `@${String(p.username)}`;
  return legacyFallback;
}

function SavedRow({
  title,
  detail,
  imageUrl,
  icon,
  onPress,
  onUnsave,
}: {
  title: string;
  detail?: string | null;
  imageUrl?: string | null;
  icon: IoniconName;
  onPress: () => void;
  onUnsave: () => void;
}) {
  const colors = useColors();
  const { t } = useLanguage();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', paddingLeft: GUTTER, paddingRight: 6 }}>
      <TouchableOpacity
        onPress={onPress}
        activeOpacity={0.6}
        accessibilityRole="button"
        style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 }}
      >
        {imageUrl ? (
          <Image source={{ uri: imageUrl }} style={{ width: 64, height: 64, borderRadius: 12, backgroundColor: colors.surface }} />
        ) : (
          <View
            style={{
              width: 64,
              height: 64,
              borderRadius: 12,
              backgroundColor: colors.surface,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Ionicons name={icon} size={24} color={colors.textMuted} />
          </View>
        )}
        <View style={{ flex: 1, gap: 2 }}>
          <Text
            numberOfLines={2}
            style={{ fontFamily: Fonts.bodySemiBold, fontSize: 15, lineHeight: 21, color: colors.textPrimary }}
          >
            {title}
          </Text>
          {detail ? (
            <Text numberOfLines={1} style={{ fontFamily: Fonts.body, fontSize: 14, color: colors.textMuted }}>
              {detail}
            </Text>
          ) : null}
        </View>
      </TouchableOpacity>
      <IconButton icon="bookmark" label={t('saved.remove')} onPress={onUnsave} color={colors.gold} size={20} />
    </View>
  );
}

// ─── Screen ───────────────────────────────────────────────────────────────────

export default function SavedScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user } = useAuth();

  const { t, locale } = useLanguage();
  const colors = useColors();
  const { blockedIds, blockedKey, loaded: blocksLoaded } = useBlocks();

  const [events, setEvents] = useState<HomeEventCard[]>([]);
  const [posts, setPosts] = useState<HomePostCard[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // ── Fetch all saved items (bulk, no N+1) ──────────────────────────────────
  const fetchData = useCallback(async () => {
    if (!blocksLoaded) return;
    if (!user?.id) {
      setLoading(false);
      setRefreshing(false);
      return;
    }
    try {
      // Step 1: all save rows for this user
      const { data: saveRows, error: saveError } = await supabase
        .from('saves')
        .select('saveable_type, saveable_id')
        .eq('user_id', user.id);

      if (saveError) throw saveError;

      const rows = (saveRows ?? []) as Array<{ saveable_type: string; saveable_id: string }>;
      const eventIds = rows
        .filter((r) => r.saveable_type === 'event')
        .map((r) => r.saveable_id);
      const postIds = rows
        .filter((r) => r.saveable_type === 'post')
        .map((r) => r.saveable_id);

      // Sentinel for empty groups — avoids unnecessary queries
      const noData = { data: [] as any[], error: null };

      // Step 2: bulk fetch objects, all in parallel
      const [eventsResult, postsResult] = await Promise.all([
        eventIds.length > 0
          ? supabase
              .from('events')
              .select('id, title, location, event_date, is_online, image_url')
              .in('id', eventIds)
          : Promise.resolve(noData),
        postIds.length > 0
          ? excludeBlocked(
              supabase
                .from('posts')
                .select('id, user_id, content, image_url, created_at, profiles(full_name, username)')
                .in('id', postIds),
              'user_id',
              blockedIds,
            )
          : Promise.resolve(noData),
      ]);

      setEvents((eventsResult.data ?? []) as HomeEventCard[]);
      setPosts(
        (postsResult.data ?? []).map((row: any) => ({
          id: row.id,
          authorId: row.user_id ?? null,
          content: row.content ?? '',
          image_url: row.image_url ?? null,
          created_at: row.created_at,
          authorName: resolveDisplayName(row.profiles, t('profile.legacy_member_fallback')),
        })),
      );
    } catch (e) {
      console.warn('[Saved] fetchData threw:', e);
      // Partial display is better than wiping state on error; leave existing lists
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user?.id, t, blocksLoaded, blockedKey]);

  useEffect(() => {
    setLoading(true);
    fetchData();
  }, [fetchData]);

  const handleRefresh = () => {
    setRefreshing(true);
    fetchData();
  };

  // ── Unsave handlers: optimistic remove + rollback on error ────────────────

  const handleUnsaveEvent = async (event: HomeEventCard) => {
    if (!user?.id) return;
    setEvents((prev) => prev.filter((e) => e.id !== event.id));
    try {
      await toggleSave('event', event.id, user.id, true);
    } catch (e: unknown) {
      setEvents((prev) => [...prev, event]);
      Alert.alert(t('saved.could_not_remove'), e instanceof Error ? e.message : t('common.unknown_error'));
    }
  };

  const handleUnsavePost = async (post: HomePostCard) => {
    if (!user?.id) return;
    setPosts((prev) => prev.filter((p) => p.id !== post.id));
    try {
      await toggleSave('post', post.id, user.id, true);
    } catch (e: unknown) {
      setPosts((prev) => [...prev, post]);
      Alert.alert(t('saved.could_not_remove'), e instanceof Error ? e.message : t('common.unknown_error'));
    }
  };

  const visiblePosts = useMemo(
    () => (blockedIds.size > 0 ? posts.filter((p) => !(p.authorId && blockedIds.has(p.authorId))) : posts),
    [posts, blockedIds],
  );
  const hasAnySaved = events.length > 0 || visiblePosts.length > 0;

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScreenHeader title={t('saved.title')} />
      {loading ? (
        <ActivityIndicator color={colors.gold} size="large" style={{ marginTop: 64 }} />
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ ...pageWidth, paddingBottom: insets.bottom + 24 }}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={colors.gold} colors={[colors.gold]} />
          }
        >
          {!hasAnySaved ? (
            <EmptyState icon="bookmark-outline" title={t('saved.empty_title')} body={t('saved.empty_body')} />
          ) : null}
          {events.length > 0 ? <SectionTitle title={t('saved.section_events')} /> : null}
          {events.map((item) => (
            <SavedRow
              key={item.id}
              icon="calendar-outline"
              imageUrl={item.image_url}
              title={item.title ?? t('home.untitled_event')}
              detail={item.event_date ? formatEventWhen(item.event_date, locale) : null}
              onPress={() => router.push(`/event/${item.id}` as any)}
              onUnsave={() => handleUnsaveEvent(item)}
            />
          ))}
          {visiblePosts.length > 0 ? <SectionTitle title={t('saved.section_posts')} /> : null}
          {visiblePosts.map((item) => {
            const videoId = item.image_url ? null : findFirstYouTubeVideoId(item.content);
            return (
              <SavedRow
                key={item.id}
                icon="chatbubble-outline"
                imageUrl={item.image_url ?? (videoId ? youTubeThumbnailUrl(videoId) : null)}
                title={plainMentions(item.content)}
                detail={`${item.authorName} · ${formatRelativeTime(item.created_at, locale)}`}
                onPress={() => router.push(`/post?id=${item.id}` as any)}
                onUnsave={() => handleUnsavePost(item)}
              />
            );
          })}
        </ScrollView>
      )}
    </View>
  );
}
