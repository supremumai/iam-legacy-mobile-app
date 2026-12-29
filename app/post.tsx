import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Share,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useAuth } from '../contexts/AuthContext';
import { useBlocks } from '../contexts/BlocksContext';
import { supabase } from '../lib/supabase';
import { fetchPostById, fetchPollMeta } from '../lib/posts';
import { fetchSavedIds, toggleSave } from '../lib/saves';
import { PollWithMeta, PostWithAuthor } from '../types/database';
import ScreenHeader from '../components/ui/ScreenHeader';
import { useLanguage } from '../contexts/LanguageContext';
import { useColors } from '../contexts/ThemeContext';
import IconButton from '../components/ui/IconButton';
import { EmptyState } from '../components/ui/List';
import PostCard from '../components/PostCard';
import PollCard from '../components/PollCard';
import CommentThread from '../components/CommentThread';

export default function PostScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user } = useAuth();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { isBlocked } = useBlocks();

  const [post, setPost] = useState<PostWithAuthor | null>(null);
  const [pollMeta, setPollMeta] = useState<PollWithMeta | null>(null);
  const [isLiked, setIsLiked] = useState(false);
  const [isSaved, setIsSaved] = useState(false);
  const [loading, setLoading] = useState(true);
  // null = still loading / success; string = fetch error; 'not_found' = deleted post
  const [fetchError, setFetchError] = useState<string | 'not_found' | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const colors = useColors();
  const { t } = useLanguage();

  // ─── On-mount fetch: post + like status ─────────────────────────────────
  useEffect(() => {
    if (!id) {
      setLoading(false);
      setFetchError('not_found');
      return;
    }
    let cancelled = false;

    (async () => {
      setLoading(true);
      setFetchError(null);

      try {
        const [postResult, likeResult, savedSet] = await Promise.all([
          fetchPostById(id),
          user?.id
            ? supabase
                .from('post_likes')
                .select('id')
                .eq('post_id', id)
                .eq('user_id', user.id)
                .maybeSingle()
            : Promise.resolve({ data: null, error: null }),
          user?.id
            ? fetchSavedIds('post', [id], user.id)
            : Promise.resolve(new Set<string>()),
        ]);

        if (cancelled) return;

        if (postResult.error) {
          setFetchError(postResult.error);
          return;
        }

        if (!postResult.post) {
          setFetchError('not_found');
          return;
        }

        setPost(postResult.post);
        setIsLiked(likeResult.data !== null);
        setIsSaved(savedSet.has(id));

        // Fetch poll metadata when the post is a poll
        if (postResult.post.post_type === 'poll') {
          const meta = await fetchPollMeta(postResult.post.id, user?.id ?? null);
          if (!cancelled) setPollMeta(meta);
        }
      } catch (e) {
        if (!cancelled) {
          setFetchError('Could not load this post.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [id, user?.id, reloadKey]);

  // ─── Silent focus-refetch ─────────────────────────────────────────────────
  // Runs every time this screen regains focus (e.g. returning from edit-post).
  // Does NOT set loading=true — no spinner, replaces post state silently on
  // success, leaves currently-displayed post as-is on error.
  useFocusEffect(
    useCallback(() => {
      if (!id) return;
      let cancelled = false;

      (async () => {
        try {
          const result = await fetchPostById(id);
          if (cancelled) return;
          if (result.post) {
            setPost(result.post);
            if (result.post.post_type === 'poll') {
              const meta = await fetchPollMeta(result.post.id, user?.id ?? null);
              if (!cancelled && meta) setPollMeta(meta);
            }
          }
          // On error or not-found: leave existing state unchanged
        } catch {
          // Leave existing state unchanged
        }
      })();

      return () => {
        cancelled = true;
      };
    }, [id, user?.id]),
  );

  // ─── Like toggle (optimistic) ────────────────────────────────────────────
  const handleToggleLike = async (p: PostWithAuthor) => {
    if (!user?.id) return;
    const currentlyLiked = isLiked;

    setIsLiked(!currentlyLiked);
    setPost((prev) =>
      prev
        ? {
            ...prev,
            likes_count: currentlyLiked
              ? Math.max(0, prev.likes_count - 1)
              : prev.likes_count + 1,
          }
        : prev,
    );

    try {
      if (!currentlyLiked) {
        const { error } = await supabase
          .from('post_likes')
          .insert({ post_id: p.id, user_id: user.id });
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('post_likes')
          .delete()
          .eq('post_id', p.id)
          .eq('user_id', user.id);
        if (error) throw error;
      }
    } catch (e: unknown) {
      setIsLiked(currentlyLiked);
      setPost((prev) =>
        prev
          ? {
              ...prev,
              likes_count: currentlyLiked
                ? prev.likes_count + 1
                : Math.max(0, prev.likes_count - 1),
            }
          : prev,
      );
      Alert.alert(t('community.could_not_update_like'), e instanceof Error ? e.message : t('common.unknown_error'));
    }
  };

  // ─── Save toggle (optimistic + rollback) — Batch 46b ────────────────────
  const handleToggleSave = async (_p: PostWithAuthor) => {
    if (!post || !user?.id) return;
    const currentlySaved = isSaved;
    setIsSaved(!currentlySaved);
    try {
      await toggleSave('post', post.id, user.id, currentlySaved);
    } catch (e: unknown) {
      setIsSaved(currentlySaved);
      Alert.alert(t('community.could_not_update_save'), e instanceof Error ? e.message : t('common.unknown_error'));
    }
  };

  // ─── Share ───────────────────────────────────────────────────────────────
  const handleShare = async () => {
    if (!post) return;
    const author = post.author;
    const authorDisplayName =
      author?.full_name ??
      (author?.username ? `@${author.username}` : t('profile.legacy_member_fallback'));
    const content =
      post.content.length > 200
        ? post.content.slice(0, 200) + '…'
        : post.content;

    try {
      await Share.share({
        message: t('post.share_message', { name: authorDisplayName, content }),
      });
    } catch {
      // User dismissed share sheet — no-op
    }
  };

  const available = post && !fetchError && !isBlocked(post.user_id);

  if (loading || !available) {
    const missing = fetchError === 'not_found' || !fetchError;
    return (
      <View style={{ flex: 1, backgroundColor: colors.background }}>
        <ScreenHeader title={t('post.title')} />
        {loading ? (
          <ActivityIndicator color={colors.gold} size="large" style={{ marginTop: 64 }} />
        ) : (
          <EmptyState
            icon={missing ? 'document-outline' : 'cloud-offline-outline'}
            title={missing ? t('post.not_found') : fetchError!}
            action={missing ? undefined : t('events.retry')}
            onAction={() => {
              setLoading(true);
              setReloadKey((k) => k + 1);
            }}
          />
        )}
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScreenHeader
        title={t('post.title')}
        right={<IconButton icon="share-outline" label={t('post.share')} onPress={handleShare} filled />}
      />
      <KeyboardAvoidingView
        style={{ flex: 1, paddingBottom: insets.bottom }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <CommentThread
          postId={post.id}
          onCommentCountChange={(_postId, delta) => {
            setPost((prev) =>
              prev ? { ...prev, comments_count: Math.max(0, prev.comments_count + delta) } : prev,
            );
          }}
          header={
            post.post_type === 'poll' && pollMeta !== null ? (
              <PollCard
                post={post}
                pollMeta={pollMeta}
                currentUserId={user?.id}
                onVoteChange={setPollMeta}
                onDeleted={() => router.back()}
              />
            ) : (
              <PostCard
                post={post}
                currentUserId={user?.id}
                isLiked={isLiked}
                onToggleLike={handleToggleLike}
                isSaved={isSaved}
                onToggleSave={handleToggleSave}
                onDeleted={() => router.back()}
                onOpenComments={() => {}}
                onOpenPost={() => {}}
                onEditPost={(p) => router.push(`/edit-post?id=${p.id}` as any)}
              />
            )
          }
        />
      </KeyboardAvoidingView>
    </View>
  );
}
