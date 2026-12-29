import { useCallback, useEffect, useState } from 'react';
import { Alert, ScrollView, View, Text, Image, ActivityIndicator } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { useBlocks } from '../contexts/BlocksContext';
import { supabase } from '../lib/supabase';
import { fetchProfileWithTopics } from '../lib/profiles';
import { ProfileWithTopics } from '../types/database';
import { Fonts } from '../constants/fonts';
import { GUTTER, pageWidth } from '../constants/layout';
import { useColors } from '../contexts/ThemeContext';
import Avatar from '../components/ui/Avatar';
import Button from '../components/ui/Button';
import IconButton from '../components/ui/IconButton';
import { EmptyState } from '../components/ui/List';
import ScreenHeader from '../components/ui/ScreenHeader';
import LevelBadge from '../components/LevelBadge';
import ActionSheet from '../components/ActionSheet';
import { useModeration } from '../components/ModerationModals';
import { fetchCompletedPlays } from '../lib/simulator';

function formatCount(n: number): string {
  if (n >= 1000) {
    const formatted = (n / 1000).toFixed(1);
    return formatted.endsWith('.0') ? formatted.slice(0, -2) + 'k' : formatted + 'k';
  }
  return n.toString();
}

export default function ProfileScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string }>();
  const id = Array.isArray(params.id) ? params.id[0] : params.id;

  const { profile: ownProfile, user, refreshProfile, loading: authLoading } = useAuth();

  const isOwnProfile = !id || id === user?.id;

  const { t } = useLanguage();
  const colors = useColors();
  const moderation = useModeration();
  const { isBlocked, unblock } = useBlocks();
  const [menuVisible, setMenuVisible] = useState(false);

  // ── Other-user state ──────────────────────────────────────────────────────
  const [viewedProfile, setViewedProfile] = useState<ProfileWithTopics | null>(null);
  const [loadingViewed, setLoadingViewed] = useState(false);
  const [viewedError, setViewedError] = useState(false);

  const handleLoadViewed = useCallback(async () => {
    if (!id) return;
    setLoadingViewed(true);
    setViewedError(false);
    const { data, error } = await fetchProfileWithTopics(id);
    if (error || !data) {
      setViewedError(true);
    } else {
      setViewedProfile(data);
    }
    setLoadingViewed(false);
  }, [id]);

  useEffect(() => {
    if (isOwnProfile || !id) return;
    handleLoadViewed();
  }, [id, isOwnProfile, handleLoadViewed]);

  // ── Activity counts (Posts / Comments / Resources) ───────────────────────
  const targetUserId = isOwnProfile ? user?.id : id;

  const [postsCount, setPostsCount] = useState<number>(0);
  const [loadingPosts, setLoadingPosts] = useState(true);

  const [commentsCount, setCommentsCount] = useState<number>(0);
  const [loadingComments, setLoadingComments] = useState(true);

  const [hasConstructorBadge, setHasConstructorBadge] = useState(false);

  useEffect(() => {
    setPostsCount(0);
    setCommentsCount(0);
    setLoadingPosts(true);
    setLoadingComments(true);

    if (!targetUserId) {
      setLoadingPosts(false);
      setLoadingComments(false);
      return;
    }

    (async () => {
      try {
        const { count } = await supabase
          .from('posts')
          .select('id', { count: 'exact', head: true })
          .eq('user_id', targetUserId);
        setPostsCount(count ?? 0);
      } catch (e) {
        console.warn('[Profile] posts count threw:', e);
        setPostsCount(0);
      } finally {
        setLoadingPosts(false);
      }
    })();

    (async () => {
      try {
        const { count } = await supabase
          .from('post_comments')
          .select('id', { count: 'exact', head: true })
          .eq('user_id', targetUserId);
        setCommentsCount(count ?? 0);
      } catch (e) {
        console.warn('[Profile] comments count threw:', e);
        setCommentsCount(0);
      } finally {
        setLoadingComments(false);
      }
    })();


    // Constructor badge: check for any 3-star sim play
    if (targetUserId) {
      fetchCompletedPlays(targetUserId)
        .then((plays) => setHasConstructorBadge(plays.some((p) => p.rating === 'deal_maker')))
        .catch(() => {});
    }
  }, [targetUserId]);

  const isLoading = isOwnProfile ? authLoading : loadingViewed;
  const activeProfile: ProfileWithTopics | null = isOwnProfile ? ownProfile : viewedProfile;
  const hasError = isOwnProfile ? !ownProfile : viewedError || !viewedProfile;

  if (isLoading || !activeProfile || hasError) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background }}>
        <ScreenHeader />
        {isLoading ? (
          <ActivityIndicator color={colors.gold} size="large" style={{ marginTop: 64 }} />
        ) : (
          <EmptyState
            icon="person-outline"
            title={t('profile.could_not_load')}
            action={t('events.retry')}
            onAction={isOwnProfile ? refreshProfile : handleLoadViewed}
          />
        )}
      </View>
    );
  }

  const displayName =
    activeProfile.full_name ??
    t(isOwnProfile ? 'profile.complete_your_profile' : 'profile.legacy_member_fallback');
  const stats = [
    { id: 'points', value: formatCount(activeProfile.points ?? 0), label: t('profile.stat_points') },
    { id: 'posts', value: loadingPosts ? '–' : formatCount(postsCount), label: t('profile.stat_posts') },
    { id: 'comments', value: loadingComments ? '–' : formatCount(commentsCount), label: t('profile.stat_comments') },
  ];

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScreenHeader
        right={
          isOwnProfile ? (
            <>
              <IconButton
                icon="bookmark-outline"
                label={t('profile.action_saved')}
                onPress={() => router.push('/saved' as any)}
                filled
              />
              <IconButton
                icon="settings-outline"
                label={t('profile.action_settings')}
                onPress={() => router.push('/settings' as any)}
                filled
              />
            </>
          ) : (
            <IconButton
              icon="ellipsis-horizontal"
              label={t('profile.options')}
              onPress={() => setMenuVisible(true)}
              filled
            />
          )
        }
      />
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ ...pageWidth, paddingHorizontal: GUTTER, paddingBottom: insets.bottom + 32 }}
      >
        {activeProfile.cover_url ? (
          <Image
            source={{ uri: activeProfile.cover_url }}
            style={{ width: '100%', height: 120, borderRadius: 16, marginBottom: -36, backgroundColor: colors.surface }}
            resizeMode="cover"
          />
        ) : null}

        <View
          style={{
            alignSelf: 'flex-start',
            marginLeft: activeProfile.cover_url ? 12 : 0,
            marginTop: activeProfile.cover_url ? 0 : 8,
            borderRadius: 48,
            borderWidth: activeProfile.cover_url ? 4 : 0,
            borderColor: colors.background,
          }}
        >
          <Avatar uri={activeProfile.avatar_url} name={activeProfile.full_name} size={84} />
        </View>

        <Text
          accessibilityRole="header"
          style={{ fontFamily: Fonts.heading, fontSize: 26, lineHeight: 34, color: colors.textPrimary, marginTop: 10 }}
        >
          {displayName}
        </Text>
        {activeProfile.role || activeProfile.location ? (
          <Text style={{ fontFamily: Fonts.body, fontSize: 15, lineHeight: 22, color: colors.textMuted }}>
            {[activeProfile.role, activeProfile.location].filter(Boolean).join(' · ')}
          </Text>
        ) : null}

        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
          <LevelBadge points={activeProfile.points} />
          {hasConstructorBadge ? (
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 5,
                backgroundColor: colors.surfaceAlt,
                borderRadius: 999,
                paddingHorizontal: 12,
                paddingVertical: 5,
              }}
            >
              <Ionicons name="hammer" size={13} color={colors.gold} />
              <Text style={{ fontFamily: Fonts.bodySemiBold, fontSize: 13, color: colors.gold }}>
                {t('simulator.portfolio_badge_constructor')}
              </Text>
            </View>
          ) : null}
        </View>

        {activeProfile.bio ? (
          <Text style={{ fontFamily: Fonts.body, fontSize: 16, lineHeight: 24, color: colors.textSecondary, marginTop: 14 }}>
            {activeProfile.bio}
          </Text>
        ) : isOwnProfile ? (
          <Text style={{ fontFamily: Fonts.body, fontSize: 15, lineHeight: 22, color: colors.textMuted, marginTop: 14 }}>
            {t('profile.bio_empty')}
          </Text>
        ) : null}

        {isOwnProfile ? (
          <Button
            label={t('profile.edit_profile')}
            icon="create-outline"
            variant="secondary"
            onPress={() => router.push('/edit-profile' as any)}
            style={{ marginTop: 18 }}
          />
        ) : null}

        <View style={{ flexDirection: 'row', backgroundColor: colors.surface, borderRadius: 14, marginTop: 16, paddingVertical: 14 }}>
          {stats.map((stat, i) => (
            <View
              key={stat.id}
              style={{
                flex: 1,
                alignItems: 'center',
                borderLeftWidth: i > 0 ? 1 : 0,
                borderLeftColor: colors.borderSubtle,
              }}
            >
              <Text style={{ fontFamily: Fonts.bodyBold, fontSize: 20, color: colors.textPrimary }}>{stat.value}</Text>
              <Text style={{ fontFamily: Fonts.body, fontSize: 13, color: colors.textMuted }}>{stat.label}</Text>
            </View>
          ))}
        </View>

        {activeProfile.topics && activeProfile.topics.length > 0 ? (
          <>
            <Text
              accessibilityRole="header"
              style={{ fontFamily: Fonts.bodySemiBold, fontSize: 18, color: colors.textPrimary, marginTop: 28, marginBottom: 10 }}
            >
              {t('topics.title')}
            </Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {activeProfile.topics.map((topic) => (
                <View
                  key={topic.id}
                  style={{ backgroundColor: colors.surfaceAlt, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 7 }}
                >
                  <Text style={{ fontFamily: Fonts.bodySemiBold, fontSize: 14, color: colors.textSecondary }}>{topic.name}</Text>
                </View>
              ))}
            </View>
          </>
        ) : null}
      </ScrollView>

      {!isOwnProfile && id ? (
        <ActionSheet
          visible={menuVisible}
          onClose={() => setMenuVisible(false)}
          title={displayName}
          actions={[
            {
              label: t('moderation.report'),
              icon: 'flag-outline',
              onPress: () => moderation.openReport({ type: 'user', id }),
            },
            isBlocked(id)
              ? {
                  label: t('moderation.unblock_user'),
                  icon: 'checkmark-circle-outline',
                  onPress: async () => {
                    if (!(await unblock(id))) {
                      Alert.alert(t('common.error_title'), t('moderation.unblock_error'));
                    }
                  },
                }
              : {
                  label: t('moderation.block_user'),
                  icon: 'ban-outline',
                  destructive: true,
                  onPress: () => moderation.openBlock({ userId: id, name: displayName }),
                },
          ]}
        />
      ) : null}
      {moderation.element}
    </View>
  );
}
