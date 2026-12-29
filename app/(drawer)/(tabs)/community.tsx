import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, RefreshControl, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useAuth } from '../../../contexts/AuthContext';
import { useBlocks } from '../../../contexts/BlocksContext';
import { excludeBlocked } from '../../../lib/moderation';
import { supabase } from '../../../lib/supabase';
import { fetchSavedIds, toggleSave } from '../../../lib/saves';
import { Poll, PollOption, PollWithMeta, PostWithAuthor, Topic } from '../../../types/database';
import { normalizePostRow } from '../../../lib/posts';
import { useColors } from '../../../contexts/ThemeContext';
import { pageWidth } from '../../../constants/layout';
import { ChipRow } from '../../../components/ui/Chips';
import { EmptyState } from '../../../components/ui/List';
import GlobalHeader from '../../../components/GlobalHeader';
import PostComposer from '../../../components/PostComposer';
import PostCard from '../../../components/PostCard';
import PollCard from '../../../components/PollCard';
import CommentsSheet from '../../../components/CommentsSheet';
import { useLanguage } from '../../../contexts/LanguageContext';

export default function CommunityScreen() {
  const { user } = useAuth();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  // Set by the prompt on Home; a new value each time opens the composer again.
  const { compose } = useLocalSearchParams<{ compose?: string }>();
  const listRef = useRef<FlatList<PostWithAuthor>>(null);
  const { t } = useLanguage();
  const colors = useColors();
  const { blockedIds, blockedKey, loaded: blocksLoaded } = useBlocks();
  const hasLoadedRef = useRef(false);
  const [posts, setPosts] = useState<PostWithAuthor[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [likedPostIds, setLikedPostIds] = useState<Set<string>>(new Set());
  const [savedPostIds, setSavedPostIds] = useState<Set<string>>(new Set());
  const [pollsByPostId, setPollsByPostId] = useState<Map<string, PollWithMeta>>(new Map());
  const [commentsSheetPost, setCommentsSheetPost] = useState<PostWithAuthor | null>(null);

  // Topic filter — null means "All" (no filter)
  const [topics, setTopics] = useState<Array<Pick<Topic, 'id' | 'name' | 'icon'>>>([]);
  const [activeTopicId, setActiveTopicId] = useState<string | null>(null);

  // Fetch topics once on mount — fail silently
  useEffect(() => {
    (async () => {
      try {
        const { data } = await supabase
          .from('topics')
          .select('id, name, icon')
          .order('sort_order');
        if (data) setTopics(data as Array<Pick<Topic, 'id' | 'name' | 'icon'>>);
      } catch {
        // Topic filter is optional — do nothing on failure
      }
    })();
  }, []);

  useEffect(() => {
    if (compose) listRef.current?.scrollToOffset({ offset: 0, animated: false });
  }, [compose]);

  const COLS = 'id, user_id, content, image_url, likes_count, comments_count, created_at, updated_at, topic_id, post_type, profiles(id, full_name, username, avatar_url), topic:topics(id, slug, name, icon, sort_order)';

  const fetchPosts = useCallback(async () => {
    if (!blocksLoaded) return;
    try {
      const { data, error } = await excludeBlocked(
        supabase.from('posts').select(COLS),
        'user_id',
        blockedIds,
      )
        .order('created_at', { ascending: false })
        .limit(50);

      if (error) {
        console.warn('[Community] fetchPosts error:', error.message);
        return;
      }

      const fetchedPosts = (data ?? []).map(normalizePostRow);
      setPosts(fetchedPosts);

      // Single query per concern — bulk, no N+1 (Batch 46b: adds saved posts)
      if (user?.id && fetchedPosts.length > 0) {
        try {
          const postIds = fetchedPosts.map((p) => p.id);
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
          console.warn('[Community] likes/saves fetch threw:', e);
          setLikedPostIds(new Set());
          setSavedPostIds(new Set());
        }
      } else {
        setLikedPostIds(new Set());
        setSavedPostIds(new Set());
      }

      // ── Bulk poll fetch — one query per resource, never N+1 ──────────────
      const pollPostIds = fetchedPosts
        .filter((p) => p.post_type === 'poll')
        .map((p) => p.id);

      if (pollPostIds.length > 0) {
        try {
          const { data: pollRows } = await supabase
            .from('polls')
            .select('*, poll_options(*)')
            .in('post_id', pollPostIds);

          const rows = (pollRows ?? []) as any[];
          const pollIds = rows.map((r) => r.id as string);

          // Single query for all votes by current user across these polls
          let voteRows: Array<{ poll_id: string; poll_option_id: string }> = [];
          if (user?.id && pollIds.length > 0) {
            const { data: votes } = await supabase
              .from('poll_votes')
              .select('poll_id, poll_option_id')
              .eq('user_id', user.id)
              .in('poll_id', pollIds);
            voteRows = (votes ?? []) as Array<{ poll_id: string; poll_option_id: string }>;
          }

          // Map poll_id → list of voted option ids
          const votesByPollId = new Map<string, string[]>();
          for (const v of voteRows) {
            const arr = votesByPollId.get(v.poll_id) ?? [];
            arr.push(v.poll_option_id);
            votesByPollId.set(v.poll_id, arr);
          }

          const newPollMap = new Map<string, PollWithMeta>();
          for (const row of rows) {
            const options: PollOption[] = ((row.poll_options ?? []) as any[])
              .map(
                (o: any): PollOption => ({
                  id: o.id,
                  poll_id: o.poll_id,
                  label: o.label,
                  sort_order: o.sort_order ?? 0,
                  votes_count: o.votes_count ?? 0,
                }),
              )
              .sort((a: PollOption, b: PollOption) => a.sort_order - b.sort_order);

            const poll: Poll = {
              id: row.id,
              post_id: row.post_id,
              question: row.question,
              allow_multiple: row.allow_multiple ?? false,
              closes_at: row.closes_at ?? null,
              created_at: row.created_at,
            };

            // total_votes: sum of votes_count already maintained by DB trigger
            const total_votes = options.reduce((sum, o) => sum + o.votes_count, 0);
            const userVotedOptionIds = votesByPollId.get(row.id) ?? [];

            newPollMap.set(row.post_id, { poll, options, userVotedOptionIds, total_votes });
          }

          setPollsByPostId(newPollMap);
        } catch (e) {
          console.warn('[Community] poll fetch threw:', e);
          setPollsByPostId(new Map());
        }
      } else {
        setPollsByPostId(new Map());
      }
    } catch (e) {
      console.warn('[Community] fetchPosts threw:', e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user?.id, blocksLoaded, blockedKey]);

  useEffect(() => {
    // Only show the spinner on the first load; a block/unblock refetches silently.
    if (!hasLoadedRef.current) setLoading(true);
    fetchPosts().then(() => {
      if (blocksLoaded) hasLoadedRef.current = true;
    });
  }, [fetchPosts, blocksLoaded]);

  // Silent refetch whenever this screen regains focus (e.g. returning from
  // post detail after a delete, or switching back from another tab/screen).
  // Does not set loading=true, so no spinner — feels seamless.
  useFocusEffect(
    useCallback(() => {
      fetchPosts();
    }, [fetchPosts]),
  );

  const handleRefresh = () => {
    setRefreshing(true);
    fetchPosts();
  };

  const handlePostCreated = () => {
    fetchPosts();
  };

  const handlePostDeleted = (postId: string) => {
    setPosts((prev) => prev.filter((p) => p.id !== postId));
  };

  const handleToggleLike = async (post: PostWithAuthor) => {
    if (!user?.id) return;
    const currentlyLiked = likedPostIds.has(post.id);

    // Optimistic update
    setLikedPostIds((prev) => {
      const next = new Set(prev);
      if (currentlyLiked) next.delete(post.id);
      else next.add(post.id);
      return next;
    });
    setPosts((prev) =>
      prev.map((p) =>
        p.id === post.id
          ? {
              ...p,
              likes_count: currentlyLiked
                ? Math.max(0, p.likes_count - 1)
                : p.likes_count + 1,
            }
          : p,
      ),
    );

    try {
      if (!currentlyLiked) {
        const { error } = await supabase
          .from('post_likes')
          .insert({ post_id: post.id, user_id: user.id });
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('post_likes')
          .delete()
          .eq('post_id', post.id)
          .eq('user_id', user.id);
        if (error) throw error;
      }
    } catch (e: unknown) {
      // Revert both optimistic changes
      setLikedPostIds((prev) => {
        const next = new Set(prev);
        if (currentlyLiked) next.add(post.id);
        else next.delete(post.id);
        return next;
      });
      setPosts((prev) =>
        prev.map((p) =>
          p.id === post.id
            ? {
                ...p,
                likes_count: currentlyLiked
                  ? p.likes_count + 1
                  : Math.max(0, p.likes_count - 1),
              }
            : p,
        ),
      );
      Alert.alert(t('community.could_not_update_like'), e instanceof Error ? e.message : t('common.unknown_error'));
    }
  };

  // ── Save toggle (optimistic + rollback) — Batch 46b ──────────────────────
  const handleToggleSave = async (post: PostWithAuthor) => {
    if (!user?.id) return;
    const isCurrentlySaved = savedPostIds.has(post.id);

    setSavedPostIds((prev) => {
      const next = new Set(prev);
      isCurrentlySaved ? next.delete(post.id) : next.add(post.id);
      return next;
    });

    try {
      await toggleSave('post', post.id, user.id, isCurrentlySaved);
    } catch (e: unknown) {
      setSavedPostIds((prev) => {
        const next = new Set(prev);
        isCurrentlySaved ? next.add(post.id) : next.delete(post.id);
        return next;
      });
      Alert.alert(t('community.could_not_update_save'), e instanceof Error ? e.message : t('common.unknown_error'));
    }
  };

  const handleVoteChange = useCallback((postId: string, updated: PollWithMeta) => {
    setPollsByPostId((prev) => {
      const next = new Map(prev);
      next.set(postId, updated);
      return next;
    });
  }, []);

  const handleCommentCountChange = (postId: string, delta: number) => {
    setPosts((prev) =>
      prev.map((p) =>
        p.id === postId
          ? { ...p, comments_count: Math.max(0, p.comments_count + delta) }
          : p,
      ),
    );
  };

  // ─── Derived: filter posts by active topic ───────────────────────────────
  // Blocked authors are hidden instantly (client-side); the refetch above also
  // excludes them server-side.
  const unblockedPosts = blockedIds.size > 0 ? posts.filter((p) => !blockedIds.has(p.user_id)) : posts;
  const filteredPosts = activeTopicId
    ? unblockedPosts.filter((p) => p.topic_id === activeTopicId)
    : unblockedPosts;

  const listHeader = (
    <View style={{ paddingTop: 4, paddingBottom: 6 }}>
      <PostComposer onPostCreated={handlePostCreated} openKey={compose} />
      {topics.length > 0 ? (
        <View style={{ marginTop: 14 }}>
          <ChipRow<string | null>
            options={[
              { value: null, label: t('community.filter_all') },
              ...topics.map((topic) => ({ value: topic.id, label: topic.name, icon: topic.icon })),
            ]}
            value={activeTopicId}
            onChange={setActiveTopicId}
          />
        </View>
      ) : null}
    </View>
  );

  // With a topic selected and posts elsewhere, name the topic in the message.
  const isTopicFilteredEmpty =
    !loading && activeTopicId !== null && posts.length > 0 && filteredPosts.length === 0;
  const activeTopicName = topics.find((topic) => topic.id === activeTopicId)?.name ?? t('community.this_topic_fallback');

  const listEmpty = loading ? (
    <ActivityIndicator color={colors.gold} size="large" style={{ marginVertical: 56 }} />
  ) : isTopicFilteredEmpty ? (
    <EmptyState
      icon="chatbubbles-outline"
      title={t('community.no_posts_in_topic', { topic: activeTopicName })}
      body={t('community.be_first_to_post_here')}
    />
  ) : (
    <EmptyState icon="chatbubbles-outline" title={t('community.no_posts_yet')} body={t('community.be_first_to_share')} />
  );

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <GlobalHeader title={t('community.title')} />
      <FlatList<PostWithAuthor>
        ref={listRef}
        data={filteredPosts}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ ...pageWidth, paddingBottom: insets.bottom + 32 }}
        renderItem={({ item }) => {
          if (item.post_type === 'poll') {
            const meta = pollsByPostId.get(item.id);
            if (!meta) return null;
            return (
              <PollCard
                post={item}
                pollMeta={meta}
                currentUserId={user?.id}
                onVoteChange={(updated) => handleVoteChange(item.id, updated)}
                onDeleted={handlePostDeleted}
              />
            );
          }
          return (
            <PostCard
              post={item}
              currentUserId={user?.id}
              onDeleted={handlePostDeleted}
              isLiked={likedPostIds.has(item.id)}
              onToggleLike={handleToggleLike}
              isSaved={savedPostIds.has(item.id)}
              onToggleSave={handleToggleSave}
              onOpenComments={(post) => setCommentsSheetPost(post)}
              onOpenPost={(post) => router.push(`/post?id=${post.id}` as any)}
              onEditPost={(post) => router.push(`/edit-post?id=${post.id}` as any)}
            />
          );
        }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={colors.gold}
            colors={[colors.gold]}
          />
        }
        ListHeaderComponent={listHeader}
        ListEmptyComponent={listEmpty}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      />
      <CommentsSheet
        visible={commentsSheetPost !== null}
        post={commentsSheetPost}
        onClose={() => setCommentsSheetPost(null)}
        onCommentCountChange={handleCommentCountChange}
      />
    </View>
  );
}
