import { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, Image, ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import {
  HomeEventCard,
  HomePostCard,
  fetchUpcomingEvents,
  fetchRecentPosts,
} from '../../../lib/home';
import { ContinueLearningResult, HomeCourse, fetchContinueLearning, fetchHomeCourses } from '../../../lib/education';
import { formatEventWhen } from '../../../lib/dateFormat';
import { formatRelativeTime } from '../../../lib/time';
import { findFirstYouTubeVideoId, youTubeThumbnailUrl } from '../../../lib/youtube';
import { fetchSavedIds, toggleSave } from '../../../lib/saves';
import { supabase } from '../../../lib/supabase';
import { Fonts } from '../../../constants/fonts';
import { GUTTER, pageWidth } from '../../../constants/layout';
import { useColors } from '../../../contexts/ThemeContext';
import GlobalHeader from '../../../components/GlobalHeader';
import DateBlock from '../../../components/DateBlock';
import PostActions from '../../../components/PostActions';
import { plainMentions } from '../../../components/MentionText';
import ContinueLearningCard from '../../../components/education/ContinueLearningCard';
import Avatar from '../../../components/ui/Avatar';
import { SectionTitle } from '../../../components/ui/List';
import { useLanguage } from '../../../contexts/LanguageContext';
import { useAuth } from '../../../contexts/AuthContext';
import { useBlocks } from '../../../contexts/BlocksContext';

const CARD_WIDTH = 220;

/** Row in the "Upcoming events" block. */
function EventRow({ item, onPress }: { item: HomeEventCard; onPress: () => void }) {
  const { t, locale } = useLanguage();
  const colors = useColors();
  const place = item.is_online ? t('home.online') : item.location;
  const when = item.event_date ? formatEventWhen(item.event_date, locale) : null;
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.7}
      accessibilityRole="button"
      style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: GUTTER, paddingVertical: 8 }}
    >
      <DateBlock iso={item.event_date} />
      <View style={{ flex: 1 }}>
        <Text numberOfLines={1} style={{ fontFamily: Fonts.bodySemiBold, fontSize: 16, color: colors.textPrimary }}>
          {item.title ?? t('home.untitled_event')}
        </Text>
        <Text numberOfLines={1} style={{ fontFamily: Fonts.body, fontSize: 14, lineHeight: 20, color: colors.textSecondary }}>
          {when}
        </Text>
        {place ? (
          <Text numberOfLines={1} style={{ fontFamily: Fonts.body, fontSize: 14, lineHeight: 20, color: colors.textMuted }}>
            {place}
          </Text>
        ) : null}
      </View>
      <Ionicons name="chevron-forward" size={18} color={colors.textFaint} />
    </TouchableOpacity>
  );
}

interface CommunityPostCardProps {
  item: HomePostCard;
  isLiked: boolean;
  isSaved: boolean;
  onPress: () => void;
  onToggleLike: () => void;
  onToggleSave: () => void;
}

/** Compact post: text beside a small picture, so several fit on one screen. */
function CommunityPostCard({ item, isLiked, isSaved, onPress, onToggleLike, onToggleSave }: CommunityPostCardProps) {
  const { t, locale } = useLanguage();
  const colors = useColors();

  const isPoll = item.post_type === 'poll';
  const videoId = item.image_url ? null : findFirstYouTubeVideoId(item.content);
  const thumbUri = item.image_url ?? (videoId ? youTubeThumbnailUrl(videoId) : null);
  const votes = item.pollTotalVotes === 1 ? t('community.one_vote') : t('community.count_votes', { count: item.pollTotalVotes });

  return (
    <View
      style={{
        marginHorizontal: GUTTER,
        marginBottom: 10,
        borderRadius: 16,
        backgroundColor: colors.surface,
        paddingHorizontal: 14,
        paddingTop: 14,
        paddingBottom: 12,
      }}
    >
      <TouchableOpacity onPress={onPress} activeOpacity={0.7} accessibilityRole="button">
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Avatar uri={item.authorAvatar} name={item.authorName} size={34} />
          <View style={{ flex: 1 }}>
            <Text numberOfLines={1} style={{ fontFamily: Fonts.bodySemiBold, fontSize: 15, color: colors.textPrimary }}>
              {item.authorName}
            </Text>
            <Text numberOfLines={1} style={{ fontFamily: Fonts.body, fontSize: 13, lineHeight: 18, color: colors.textMuted }}>
              {isPoll ? `${t('community.poll_badge')} · ` : ''}
              {formatRelativeTime(item.created_at, locale)}
              {item.topic_name ? ` · ${item.topic_name}` : ''}
            </Text>
          </View>
        </View>
        <View style={{ flexDirection: 'row', gap: 12, marginTop: 10 }}>
          <View style={{ flex: 1 }}>
            <Text
              numberOfLines={3}
              style={{
                fontFamily: isPoll ? Fonts.bodySemiBold : Fonts.body,
                fontSize: 16,
                lineHeight: 23,
                color: colors.textPrimary,
              }}
            >
              {isPoll ? item.pollQuestion ?? item.content : plainMentions(item.content)}
            </Text>
            {isPoll ? (
              <Text style={{ fontFamily: Fonts.body, fontSize: 14, lineHeight: 22, color: colors.textMuted }}>{votes}</Text>
            ) : null}
          </View>
          {thumbUri ? (
            <View style={{ width: 84, height: 84, borderRadius: 12, overflow: 'hidden', backgroundColor: colors.surfaceAlt }}>
              <Image source={{ uri: thumbUri }} style={{ width: 84, height: 84 }} resizeMode="cover" />
              {videoId ? (
                <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' }}>
                  <Ionicons name="play-circle" size={32} color={colors.playIconColor} />
                </View>
              ) : null}
            </View>
          ) : null}
        </View>
      </TouchableOpacity>
      <PostActions
        likes={item.likes_count}
        comments={item.comments_count}
        isLiked={isLiked}
        isSaved={isSaved}
        onLike={onToggleLike}
        onComment={onPress}
        onSave={onToggleSave}
      />
    </View>
  );
}

function CourseCard({ item, onPress }: { item: HomeCourse; onPress: () => void }) {
  const { t } = useLanguage();
  const colors = useColors();
  const thumb = item.thumbnail_url ?? item.track_thumbnail_url;

  const difficulty = item.difficulty?.toLowerCase() ?? null;
  const difficultyLabels: Record<string, string> = {
    beginner: t('education.difficulty_beginner'),
    intermediate: t('education.difficulty_intermediate'),
    advanced: t('education.difficulty_advanced'),
  };
  const difficultyLabel = difficulty ? (difficultyLabels[difficulty] ?? item.difficulty) : null;
  const modulesLabel =
    item.modules_count === 1 ? t('home.one_module') : t('home.count_modules', { count: item.modules_count });

  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.75}
      accessibilityRole="button"
      style={{ width: CARD_WIDTH, borderRadius: 16, backgroundColor: colors.surface, overflow: 'hidden' }}
    >
      {thumb ? (
        <Image source={{ uri: thumb }} style={{ width: CARD_WIDTH, height: 116 }} resizeMode="cover" />
      ) : (
        <View style={{ height: 116, backgroundColor: colors.surfaceAlt, alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name="book-outline" size={30} color={colors.gold} />
        </View>
      )}
      <View style={{ padding: 12, gap: 4 }}>
        <Text numberOfLines={2} style={{ fontFamily: Fonts.bodySemiBold, fontSize: 15, lineHeight: 21, color: colors.textPrimary }}>
          {item.title}
        </Text>
        <Text numberOfLines={1} style={{ fontFamily: Fonts.body, fontSize: 13, color: colors.textMuted }}>
          {difficultyLabel ? `${difficultyLabel} · ` : ''}
          {modulesLabel}
        </Text>
      </View>
    </TouchableOpacity>
  );
}

function EmptyLine({ message }: { message: string }) {
  const colors = useColors();
  return (
    <Text style={{ fontFamily: Fonts.body, fontSize: 15, color: colors.textMuted, paddingHorizontal: GUTTER }}>{message}</Text>
  );
}

function greetingKey(hour: number): string {
  if (hour >= 5 && hour < 12) return 'home.good_morning';
  return hour >= 12 && hour < 18 ? 'home.good_afternoon' : 'home.good_evening';
}

// ─── Screen ───────────────────────────────────────────────────────────────────

export default function HomeScreen() {
  const router = useRouter();
  const { t } = useLanguage();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { user, profile } = useAuth();
  const { blockedIds, blockedKey, loaded: blocksLoaded } = useBlocks();

  // Each section has independent loaded/items state
  const [events, setEvents] = useState<HomeEventCard[]>([]);
  const [eventsLoaded, setEventsLoaded] = useState(false);
  const [posts, setPosts] = useState<HomePostCard[]>([]);
  const [postsLoaded, setPostsLoaded] = useState(false);
  const [courses, setCourses] = useState<HomeCourse[]>([]);
  const [coursesLoaded, setCoursesLoaded] = useState(false);

  const [continueLearning, setContinueLearning] = useState<ContinueLearningResult | null>(null);

  const [likedPostIds, setLikedPostIds] = useState<Set<string>>(new Set());
  const [savedPostIds, setSavedPostIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    // Independent IIFEs — none awaits the others; all fire concurrently.
    (async () => {
      const { items } = await fetchUpcomingEvents();
      setEvents(items);
      setEventsLoaded(true);
    })();

    (async () => {
      const items = await fetchHomeCourses();
      setCourses(items);
      setCoursesLoaded(true);
    })();
  }, [user?.id]);

  // On focus, so it moves on after a lesson or quiz.
  useFocusEffect(
    useCallback(() => {
      fetchContinueLearning(user?.id ?? null).then(setContinueLearning);
    }, [user?.id]),
  );

  // Posts refetch when the blocked set changes (server-side exclusion); the
  // client-side filter below hides a newly blocked author instantly.
  useEffect(() => {
    if (!blocksLoaded) return;
    (async () => {
      const { items } = await fetchRecentPosts(blockedIds);
      setPosts(items);
      setPostsLoaded(true);

      if (user?.id && items.length > 0) {
        try {
          const postIds = items.map((p) => p.id);
          const [likeRows, savedSet] = await Promise.all([
            supabase
              .from('post_likes')
              .select('post_id')
              .eq('user_id', user.id)
              .in('post_id', postIds),
            fetchSavedIds('post', postIds, user.id),
          ]);
          setLikedPostIds(new Set((likeRows.data ?? []).map((r: any) => r.post_id as string)));
          setSavedPostIds(savedSet);
        } catch (e) {
          console.warn('[Home] likes/saves fetch threw:', e);
        }
      }
    })();
  }, [user?.id, blocksLoaded, blockedKey]);

  const visiblePosts = useMemo(
    () => (blockedIds.size > 0 ? posts.filter((p) => !(p.authorId && blockedIds.has(p.authorId))) : posts),
    [posts, blockedIds],
  );

  const handleToggleLike = async (post: HomePostCard) => {
    if (!user?.id) return;
    const currentlyLiked = likedPostIds.has(post.id);

    setLikedPostIds((prev) => {
      const next = new Set(prev);
      currentlyLiked ? next.delete(post.id) : next.add(post.id);
      return next;
    });
    setPosts((prev) =>
      prev.map((p) =>
        p.id === post.id
          ? { ...p, likes_count: currentlyLiked ? Math.max(0, p.likes_count - 1) : p.likes_count + 1 }
          : p,
      ),
    );

    try {
      if (!currentlyLiked) {
        const { error } = await supabase.from('post_likes').insert({ post_id: post.id, user_id: user.id });
        if (error) throw error;
      } else {
        const { error } = await supabase.from('post_likes').delete().eq('post_id', post.id).eq('user_id', user.id);
        if (error) throw error;
      }
    } catch (e) {
      setLikedPostIds((prev) => {
        const next = new Set(prev);
        currentlyLiked ? next.add(post.id) : next.delete(post.id);
        return next;
      });
      setPosts((prev) =>
        prev.map((p) =>
          p.id === post.id
            ? { ...p, likes_count: currentlyLiked ? p.likes_count + 1 : Math.max(0, p.likes_count - 1) }
            : p,
        ),
      );
      Alert.alert(t('community.could_not_update_like'));
    }
  };

  const handleToggleSave = async (post: HomePostCard) => {
    if (!user?.id) return;
    const isCurrentlySaved = savedPostIds.has(post.id);

    setSavedPostIds((prev) => {
      const next = new Set(prev);
      isCurrentlySaved ? next.delete(post.id) : next.add(post.id);
      return next;
    });

    try {
      await toggleSave('post', post.id, user.id, isCurrentlySaved);
    } catch (e) {
      setSavedPostIds((prev) => {
        const next = new Set(prev);
        isCurrentlySaved ? next.add(post.id) : next.delete(post.id);
        return next;
      });
      Alert.alert(t('community.could_not_update_save'));
    }
  };

  const firstName = profile?.full_name?.trim().split(/\s+/)[0] ?? profile?.username;
  const greeting = t(greetingKey(new Date().getHours()));
  const goTo = (section: 'community' | 'events' | 'education', query = '') =>
    router.navigate(`/(drawer)/(tabs)/${section}${query}` as any);

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <GlobalHeader />

      <ScrollView
        style={{ flex: 1 }}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ ...pageWidth, paddingBottom: insets.bottom + 32 }}
      >
        <Text
          style={{
            fontFamily: Fonts.heading,
            fontSize: 28,
            lineHeight: 36,
            color: colors.textPrimary,
            paddingHorizontal: GUTTER,
            marginTop: 12,
          }}
        >
          {greeting}
          {firstName ? (
            <>
              {', '}
              <Text style={{ color: colors.gold }}>{firstName}</Text>
            </>
          ) : null}
        </Text>

        {/* Opens the composer in Community */}
        <TouchableOpacity
          onPress={() => goTo('community', `?compose=${Date.now()}`)}
          activeOpacity={0.7}
          accessibilityRole="button"
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            marginHorizontal: GUTTER,
            marginTop: 16,
            minHeight: 54,
            paddingLeft: 18,
            paddingRight: 8,
            borderRadius: 27,
            backgroundColor: colors.surface,
          }}
        >
          <Text numberOfLines={1} style={{ flex: 1, fontFamily: Fonts.body, fontSize: 16, color: colors.textMuted }}>
            {t('composer.prompt')}
          </Text>
          <View style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: colors.gold, alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name="add" size={24} color={colors.background} />
          </View>
        </TouchableOpacity>

        {continueLearning ? (
          <>
            <SectionTitle title={t('education.continue_learning')} />
            <ContinueLearningCard item={continueLearning} />
          </>
        ) : null}

        <SectionTitle title={t('home.upcoming_events')} action={t('home.see_all')} onAction={() => goTo('events')} />
        {!eventsLoaded ? null : events.length === 0 ? (
          <EmptyLine message={t('home.no_upcoming_events')} />
        ) : (
          events
            .slice(0, 3)
            .map((item) => <EventRow key={item.id} item={item} onPress={() => router.push(`/event/${item.id}` as any)} />)
        )}

        <SectionTitle title={t('home.from_the_community')} action={t('home.see_all')} onAction={() => goTo('community')} />
        {!postsLoaded ? null : visiblePosts.length === 0 ? (
          <EmptyLine message={t('home.no_posts_yet')} />
        ) : (
          visiblePosts
            .slice(0, 3)
            .map((item) => (
              <CommunityPostCard
                key={item.id}
                item={item}
                isLiked={likedPostIds.has(item.id)}
                isSaved={savedPostIds.has(item.id)}
                onPress={() => router.push(`/post?id=${item.id}` as any)}
                onToggleLike={() => handleToggleLike(item)}
                onToggleSave={() => handleToggleSave(item)}
              />
            ))
        )}

        <SectionTitle title={t('home.latest_in_education')} action={t('home.see_all')} onAction={() => goTo('education')} />
        {!coursesLoaded ? null : courses.length === 0 ? (
          <EmptyLine message={t('home.no_courses_yet')} />
        ) : (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: GUTTER, gap: 12 }}>
            {courses.map((item) => (
              <CourseCard key={item.id} item={item} onPress={() => router.push(`/education/course/${item.id}` as any)} />
            ))}
          </ScrollView>
        )}
      </ScrollView>
    </View>
  );
}
