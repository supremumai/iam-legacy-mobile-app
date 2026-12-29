import { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Text, TextInput, View, TouchableOpacity } from 'react-native';
import MentionInput, { extractMentions } from './MentionInput';
import MentionText from './MentionText';
import ActionSheet from './ActionSheet';
import { useModeration } from './ModerationModals';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../contexts/AuthContext';
import { useBlocks } from '../contexts/BlocksContext';
import { supabase } from '../lib/supabase';
import { formatRelativeTime } from '../lib/time';
import { buildCommentThreads } from '../lib/comments';
import { useLanguage } from '../contexts/LanguageContext';
import { findFirstYouTubeVideoId } from '../lib/youtube';
import { excludeBlocked } from '../lib/moderation';
import { CommentWithAuthor, PostAuthor, ThreadedComment } from '../types/database';
import { Fonts } from '../constants/fonts';
import { GUTTER, pageWidth } from '../constants/layout';
import { useColors } from '../contexts/ThemeContext';
import Avatar from './ui/Avatar';
import IconButton from './ui/IconButton';
import { EmptyState, SectionTitle } from './ui/List';
import YouTubePreview from './YouTubePreview';

export interface CommentThreadProps {
  postId: string;
  onCommentCountChange: (postId: string, delta: number) => void;
  /**
   * Optional close callback — only meaningful in a Modal context.
   * The full-screen post detail usage doesn't pass this.
   */
  onRequestClose?: () => void;
  /** Shown above the comments and scrolls with them, such as the post itself. */
  header?: React.ReactElement;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function normalizeAuthor(raw: any): PostAuthor | null {
  const authorRaw = Array.isArray(raw.profiles)
    ? (raw.profiles[0] ?? null)
    : (raw.profiles ?? null);
  if (!authorRaw) return null;
  return {
    id: authorRaw.id,
    full_name: authorRaw.full_name ?? null,
    username: authorRaw.username ?? null,
    avatar_url: authorRaw.avatar_url ?? null,
  };
}

function resolveDisplayName(author: PostAuthor | null): string {
  return author?.full_name ?? 'Legacy Member';
}

const COMMENT_COLS =
  'id, post_id, user_id, parent_id, content, created_at, profiles(id, full_name, username, avatar_url)';

// ─── Single comment row ───────────────────────────────────────────────────────

interface CommentRowProps {
  comment: CommentWithAuthor;
  isReply: boolean;
  currentUserId: string | undefined;
  onReply: (c: CommentWithAuthor) => void;
  onDelete: (c: CommentWithAuthor) => void;
  onOptions: (c: CommentWithAuthor) => void;
}

function CommentRow({ comment, isReply, currentUserId, onReply, onDelete, onOptions }: CommentRowProps) {
  const { locale, t } = useLanguage();
  const colors = useColors();
  const isOwner = comment.user_id === currentUserId;
  const authorName = resolveDisplayName(comment.author);
  const commentVideoId = findFirstYouTubeVideoId(comment.content);

  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'flex-start',
        paddingVertical: 10,
      }}
    >
      <Avatar uri={comment.author?.avatar_url} name={authorName} size={isReply ? 28 : 36} />

      <View style={{ flex: 1, marginLeft: 10 }}>
        {/* Name + time + delete */}
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Text
            style={{
              fontFamily: Fonts.bodySemiBold,
              fontSize: 15,
              color: colors.textPrimary,
            }}
          >
            {authorName}
            <Text
              style={{
                fontFamily: Fonts.body,
                fontSize: 13,
                color: colors.textMuted,
              }}
            >
              {' · '}
              {formatRelativeTime(comment.created_at, locale)}
            </Text>
          </Text>
          {isOwner ? (
            <TouchableOpacity
              onPress={() => onDelete(comment)}
              hitSlop={8}
              activeOpacity={0.5}
            >
              <Ionicons name="trash-outline" size={15} color={colors.textMuted} />
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              onPress={() => onOptions(comment)}
              hitSlop={8}
              activeOpacity={0.5}
            >
              <Ionicons name="ellipsis-horizontal" size={16} color={colors.textMuted} />
            </TouchableOpacity>
          )}
        </View>

        {/* Content */}
        <MentionText
          text={comment.content}
          style={{
            fontFamily: Fonts.body,
            fontSize: 15,
            color: colors.textPrimary,
            lineHeight: 22,
            marginTop: 2,
          }}
        />

        {/* YouTube preview — compact, sits within the comment's flex:1 block so
            replies are automatically indented at the same level as the text */}
        {commentVideoId ? (
          <YouTubePreview videoId={commentVideoId} size="compact" />
        ) : null}

        {/* Reply button */}
        <TouchableOpacity
          onPress={() => onReply(comment)}
          hitSlop={8}
          activeOpacity={0.6} style={{ alignSelf: 'flex-start', marginTop: 4 }}
        >
          <Text
            style={{
              fontFamily: Fonts.bodySemiBold,
              fontSize: 13,
              color: colors.gold,
            }}
          >
            {t('comment.reply')}
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

// ─── Threaded item (top-level + its replies) ──────────────────────────────────

interface ThreadedItemProps {
  thread: ThreadedComment;
  currentUserId: string | undefined;
  onReply: (c: CommentWithAuthor) => void;
  onDelete: (c: CommentWithAuthor) => void;
  onOptions: (c: CommentWithAuthor) => void;
}

function ThreadedItem({ thread, currentUserId, onReply, onDelete, onOptions }: ThreadedItemProps) {
  return (
    <View
      style={{
        paddingHorizontal: GUTTER,
      }}
    >
      {/* Top-level comment */}
      <CommentRow
        comment={thread}
        isReply={false}
        currentUserId={currentUserId}
        onReply={onReply}
        onDelete={onDelete}
        onOptions={onOptions}
      />

      {/* Replies block */}
      {thread.replies.length > 0 && (
        <View
          style={{
            marginLeft: 46,
            marginBottom: 8,
          }}
        >
          {thread.replies.map((reply) => (
            <CommentRow
              key={reply.id}
              comment={reply}
              isReply={true}
              currentUserId={currentUserId}
              onReply={onReply}
              onDelete={onDelete}
              onOptions={onOptions}
            />
          ))}
        </View>
      )}
    </View>
  );
}

// ─── Composer + reply bar (shared between both scroll modes) ──────────────────

interface ComposerProps {
  replyingTo: CommentWithAuthor | null;
  onClearReply: () => void;
  inputText: string;
  onChangeText: (t: string) => void;
  onSubmit: () => void;
  canSubmit: boolean;
  inputRef: React.RefObject<TextInput | null>;
}

const COMMENT_MAX = 5000;
const COMMENT_WARN = 4000;

function ComposerSection({
  replyingTo,
  onClearReply,
  inputText,
  onChangeText,
  onSubmit,
  canSubmit,
  inputRef,
}: ComposerProps) {
  const colors = useColors();
  const { t } = useLanguage();
  const inputVideoId = findFirstYouTubeVideoId(inputText);

  return (
    <>
      {/* Reply context bar */}
      {replyingTo ? (
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            paddingHorizontal: 16,
            paddingVertical: 8,
            backgroundColor: colors.surfaceAlt,
            borderTopWidth: 1,
            borderTopColor: colors.borderSubtle,
          }}
        >
          <Text
            style={{
              fontFamily: Fonts.body,
              fontSize: 13,
              color: colors.textMuted,
            }}
          >
            {t('comment.replying_to', { name: resolveDisplayName(replyingTo.author) })}
          </Text>
          <TouchableOpacity
            onPress={onClearReply}
            hitSlop={8}
            activeOpacity={0.6}
          >
            <Ionicons name="close" size={16} color={colors.textMuted} />
          </TouchableOpacity>
        </View>
      ) : null}

      {/* Live YouTube preview — shown while typing a comment that contains a link */}
      {inputVideoId ? (
        <View style={{ paddingHorizontal: 16, paddingVertical: 8 }}>
          <YouTubePreview videoId={inputVideoId} size="compact" />
        </View>
      ) : null}

      <View style={{ ...pageWidth, paddingHorizontal: GUTTER, paddingVertical: 10 }}>
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'flex-end',
            backgroundColor: colors.surfaceAlt,
            borderRadius: 24,
            paddingLeft: 16,
            paddingRight: 4,
            paddingVertical: 2,
          }}
        >
          <View style={{ flex: 1 }}>
          <MentionInput
            inputRef={inputRef as React.RefObject<TextInput>}
            style={{
              fontFamily: Fonts.body,
              fontSize: 16,
              color: colors.textPrimary,
              minHeight: 44,
              maxHeight: 120,
              paddingTop: 11,
              paddingBottom: 11,
            }}
            placeholder={t(replyingTo ? 'comment.write_reply' : 'comment.write_comment')}
            placeholderTextColor={colors.textPlaceholder}
            value={inputText}
            onChangeText={onChangeText}
            multiline
            maxLength={COMMENT_MAX}
          />
          </View>
          <IconButton
            icon="arrow-up-circle"
            label={t('comment.send')}
            onPress={() => canSubmit && onSubmit()}
            size={32}
            color={canSubmit ? colors.gold : colors.textFaint}
          />
        </View>
      </View>
      {inputText.length >= COMMENT_WARN && (
        <Text
          style={{
            fontFamily: Fonts.body,
            fontSize: 12,
            textAlign: 'right',
            paddingHorizontal: 16,
            paddingBottom: 6,
            color: inputText.length > COMMENT_MAX ? colors.error : inputText.length >= COMMENT_MAX - 100 ? colors.gold : colors.textMuted,
          }}
        >
          {t('comment.char_counter', { count: inputText.length.toLocaleString(), max: COMMENT_MAX.toLocaleString() })}
        </Text>
      )}
    </>
  );
}

// ─── Main component ───────────────────────────────────────────────────────────

export default function CommentThread({
  postId,
  onCommentCountChange,
  onRequestClose: _onRequestClose,
  header,
}: CommentThreadProps) {
  const { user } = useAuth();
  const colors = useColors();
  const { t } = useLanguage();
  const { blockedIds, blockedKey, loaded: blocksLoaded } = useBlocks();
  const moderation = useModeration();
  const [optionsComment, setOptionsComment] = useState<CommentWithAuthor | null>(null);
  const loadedPostIdRef = useRef<string | null>(null);
  const [comments, setComments] = useState<CommentWithAuthor[]>([]);
  const [loading, setLoading] = useState(false);
  const [inputText, setInputText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [replyingTo, setReplyingTo] = useState<CommentWithAuthor | null>(null);
  const [pendingDeleteComment, setPendingDeleteComment] = useState<CommentWithAuthor | null>(null);
  const inputRef = useRef<TextInput>(null);

  // Fetch comments on mount, when postId changes, and when the blocked set changes
  // (server-side exclusion means an unblock needs a refetch to bring comments back).
  useEffect(() => {
    if (!blocksLoaded) return;
    let cancelled = false;
    if (loadedPostIdRef.current !== postId) {
      loadedPostIdRef.current = postId;
      setLoading(true);
      setComments([]);
    }

    (async () => {
      try {
        const { data, error } = await excludeBlocked(
          supabase
            .from('post_comments')
            .select(COMMENT_COLS)
            .eq('post_id', postId),
          'user_id',
          blockedIds,
        )
          .order('created_at', { ascending: true })
          .limit(100);

        if (error) {
          console.warn('[CommentThread] fetch error:', error.message);
          return;
        }

        if (!cancelled) {
          const normalized: CommentWithAuthor[] = (data ?? []).map((raw: any) => ({
            id: raw.id,
            post_id: raw.post_id,
            user_id: raw.user_id,
            parent_id: raw.parent_id ?? null,
            content: raw.content,
            created_at: raw.created_at,
            author: normalizeAuthor(raw),
          }));
          setComments(normalized);
        }
      } catch (e) {
        console.warn('[CommentThread] fetch threw:', e);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [postId, blocksLoaded, blockedKey]);

  const handleReply = (comment: CommentWithAuthor) => {
    setReplyingTo(comment);
    inputRef.current?.focus();
  };

  const handleSubmit = async () => {
    if (!user?.id || submitting) return;
    const trimmed = inputText.trim();
    if (!trimmed || trimmed.length > COMMENT_MAX) return;

    // Depth cap: replying to a reply attaches to the grandparent
    const parentId = replyingTo
      ? (replyingTo.parent_id ?? replyingTo.id)
      : null;

    setSubmitting(true);
    try {
      const { data, error } = await supabase
        .from('post_comments')
        .insert({
          post_id: postId,
          user_id: user.id,
          content: trimmed,
          parent_id: parentId,
        })
        .select(COMMENT_COLS)
        .single();

      if (error) {
        Alert.alert(t('comment.could_not_comment'), error.message);
        return;
      }

      const newComment: CommentWithAuthor = {
        id: data.id,
        post_id: data.post_id,
        user_id: data.user_id,
        parent_id: data.parent_id ?? null,
        content: data.content,
        created_at: data.created_at,
        author: normalizeAuthor(data),
      };

      setComments((prev) => [...prev, newComment]);
      setInputText('');
      setReplyingTo(null);
      onCommentCountChange(postId, 1);

      // Fire mention notifications — fire-and-forget
      const mentions = extractMentions(trimmed);
      if (mentions.length > 0 && user?.id) {
        const uniqueIds = [...new Set(mentions.map((m) => m.userId))].filter((id) => id !== user.id);
        if (uniqueIds.length > 0) {
          supabase.from('notifications').insert(
            uniqueIds.map((recipientId) => ({
              recipient_id: recipientId,
              actor_id: user.id,
              type: 'mention',
              post_id: postId,
              comment_id: data.id,
            })),
          ).then(({ error: nErr }) => {
            if (nErr) console.warn('[CommentThread] mention notification error:', nErr.message);
          });
        }
      }
    } catch (e: unknown) {
      Alert.alert(t('comment.could_not_comment'), e instanceof Error ? e.message : t('common.unknown_error'));
      // Keep replyingTo so the user doesn't lose their reply target
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteComment = (comment: CommentWithAuthor) => {
    setPendingDeleteComment(comment);
  };

  const performDeleteComment = async (comment: CommentWithAuthor) => {
    const repliesCount =
      comment.parent_id === null
        ? comments.filter((c) => c.parent_id === comment.id).length
        : 0;
    try {
      const { error } = await supabase
        .from('post_comments')
        .delete()
        .eq('id', comment.id);

      if (error) {
        Alert.alert(t('comment.could_not_delete'), error.message);
        return;
      }

      if (repliesCount > 0) {
        setComments((prev) =>
          prev.filter((c) => c.id !== comment.id && c.parent_id !== comment.id),
        );
        onCommentCountChange(postId, -(1 + repliesCount));
      } else {
        setComments((prev) => prev.filter((c) => c.id !== comment.id));
        onCommentCountChange(postId, -1);
      }

      if (replyingTo?.id === comment.id || replyingTo?.parent_id === comment.id) {
        setReplyingTo(null);
      }
    } catch (e: unknown) {
      Alert.alert(t('comment.could_not_delete'), e instanceof Error ? e.message : t('common.unknown_error'));
    }
  };

  // Instant client-side hide: blocked authors' comments, plus replies under them.
  const visibleComments = useMemo(() => {
    if (blockedIds.size === 0) return comments;
    const hiddenIds = new Set(comments.filter((c) => blockedIds.has(c.user_id)).map((c) => c.id));
    return comments.filter(
      (c) => !blockedIds.has(c.user_id) && !(c.parent_id && hiddenIds.has(c.parent_id)),
    );
  }, [comments, blockedIds]);

  const threads = buildCommentThreads(visibleComments);
  const canSubmit = inputText.trim().length > 0 && inputText.length <= COMMENT_MAX && !submitting;

  const composerProps: ComposerProps = {
    replyingTo,
    onClearReply: () => setReplyingTo(null),
    inputText,
    onChangeText: setInputText,
    onSubmit: handleSubmit,
    canSubmit,
    inputRef,
  };

    return (
      <View style={{ flex: 1 }}>
          <FlatList<ThreadedComment>
            data={threads}
            keyExtractor={(thread) => thread.id}
            style={{ flex: 1 }}
            contentContainerStyle={{ ...pageWidth, paddingBottom: 16 }}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            ListHeaderComponent={
              header ? (
                <>
                  {header}
                  <SectionTitle title={t('comment.title')} />
                </>
              ) : undefined
            }
            ListEmptyComponent={
              loading ? (
                <ActivityIndicator color={colors.gold} size="large" style={{ marginTop: 40 }} />
              ) : (
                <EmptyState icon="chatbubble-outline" title={t('comment.empty')} body={t('comment.empty_body')} />
              )
            }
            renderItem={({ item: thread }) => (
              <ThreadedItem
                thread={thread}
                currentUserId={user?.id}
                onReply={handleReply}
                onDelete={handleDeleteComment}
                onOptions={setOptionsComment}
              />
            )}
          />
        <ComposerSection {...composerProps} />
        <ActionSheet
          visible={!!pendingDeleteComment}
          onClose={() => setPendingDeleteComment(null)}
          title={t('community.delete_confirm_body')}
          actions={[
            {
              label: t('comment.delete'),
              icon: 'trash-outline',
              destructive: true,
              onPress: () => pendingDeleteComment && performDeleteComment(pendingDeleteComment),
            },
          ]}
        />
        <ActionSheet
          visible={!!optionsComment}
          onClose={() => setOptionsComment(null)}
          title={t('moderation.comment_options')}
          actions={[
            {
              label: t('moderation.report'),
              icon: 'flag-outline',
              onPress: () => optionsComment && moderation.openReport({ type: 'comment', id: optionsComment.id }),
            },
            {
              label: t('moderation.block_user'),
              icon: 'ban-outline',
              destructive: true,
              onPress: () =>
                optionsComment &&
                moderation.openBlock({
                  userId: optionsComment.user_id,
                  name: resolveDisplayName(optionsComment.author),
                  content: { type: 'comment', id: optionsComment.id },
                }),
            },
          ]}
        />
        {moderation.element}
      </View>
    );
}
