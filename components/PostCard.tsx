import { useState } from 'react';
import { View, TouchableOpacity, Alert, Image } from 'react-native';
import { supabase } from '../lib/supabase';
import { formatRelativeTime } from '../lib/time';
import { findFirstYouTubeVideoId } from '../lib/youtube';
import { PostWithAuthor } from '../types/database';
import { Fonts } from '../constants/fonts';
import { GUTTER } from '../constants/layout';
import { useColors } from '../contexts/ThemeContext';
import YouTubePreview from './YouTubePreview';
import { useLanguage } from '../contexts/LanguageContext';
import MentionText from './MentionText';
import ActionSheet from './ActionSheet';
import PostActions from './PostActions';
import PostHeader from './PostHeader';
import { useModeration } from './ModerationModals';

interface PostCardProps {
  post: PostWithAuthor;
  currentUserId: string | undefined;
  onDeleted: (postId: string) => void;
  isLiked: boolean;
  onToggleLike: (post: PostWithAuthor) => void;
  onOpenComments: (post: PostWithAuthor) => void;
  onOpenPost: (post: PostWithAuthor) => void;
  onEditPost: (post: PostWithAuthor) => void;
  /** Whether this post is saved by the current user. Default: false. */
  isSaved?: boolean;
  /** Called when the user taps the bookmark icon. Parent manages optimistic state. */
  onToggleSave?: (post: PostWithAuthor) => void;
}

export default function PostCard({
  post,
  currentUserId,
  onDeleted,
  isLiked,
  onToggleLike,
  onOpenComments,
  onOpenPost,
  onEditPost,
  isSaved = false,
  onToggleSave,
}: PostCardProps) {
  const { t, locale } = useLanguage();
  const colors = useColors();
  const isOwner = post.user_id === currentUserId;
  const [optionsVisible, setOptionsVisible] = useState(false);
  const [deleteConfirmVisible, setDeleteConfirmVisible] = useState(false);
  const moderation = useModeration();
  const author = post.author;

  const displayName = author?.full_name ?? 'Legacy Member';

  const editedSuffix = post.updated_at ? t('community.edited_suffix') : '';
  const subLine = `${formatRelativeTime(post.created_at, locale)}${editedSuffix}`;
  const videoId = findFirstYouTubeVideoId(post.content);

  // ─── Delete (called from delete-confirm sheet) ────────────────────────────
  const performDelete = async () => {
    try {
      const { error } = await supabase.from('posts').delete().eq('id', post.id);
      if (error) {
        Alert.alert(t('community.could_not_delete_post'), error.message);
        return;
      }
      onDeleted(post.id);
    } catch (e: unknown) {
      Alert.alert(
        t('community.could_not_delete_post'),
        e instanceof Error ? e.message : t('common.unknown_error'),
      );
    }
  };

  return (
    <View
      style={{
        paddingHorizontal: GUTTER,
        paddingTop: 14,
        paddingBottom: 12,
        borderBottomWidth: 1,
        borderBottomColor: colors.borderSubtle,
      }}
    >
      <PostHeader
        author={author}
        name={displayName}
        time={subLine}
        topic={post.topic}
        onOptions={() => setOptionsVisible(true)}
      />

      {/* ── Content + image — tappable to open post detail ── */}
      <TouchableOpacity onPress={() => onOpenPost(post)} activeOpacity={0.85}>
        <MentionText
          text={post.content}
          style={{
            fontFamily: Fonts.body,
            fontSize: 16,
            lineHeight: 24,
            color: colors.textPrimary,
            marginTop: 10,
          }}
        />

        {/* Post image — shown only when image_url is present (image wins over video) */}
        {post.image_url ? (
          <Image
            source={{ uri: post.image_url }}
            style={{ width: '100%', aspectRatio: 4 / 3, borderRadius: 14, marginTop: 12 }}
            resizeMode="cover"
          />
        ) : null}
      </TouchableOpacity>

      {/* YouTube preview — sibling to the onOpenPost touchable, not nested inside it.
          Nested Pressables have unreliable precedence on Android; keeping YouTubePreview
          as a sibling means its tap always opens the video while tapping the text above
          still navigates to the post detail screen. Only shown when no uploaded image. */}
      {!post.image_url && videoId ? (
        <YouTubePreview videoId={videoId} size="full" />
      ) : null}

      <PostActions
        likes={post.likes_count}
        comments={post.comments_count}
        isLiked={isLiked}
        isSaved={isSaved}
        onLike={() => onToggleLike(post)}
        onComment={() => onOpenComments(post)}
        onSave={() => onToggleSave?.(post)}
      />

      {/* Options sheet */}
      <ActionSheet
        visible={optionsVisible}
        onClose={() => setOptionsVisible(false)}
        title={t('community.post_options')}
        actions={
          isOwner
            ? [
                {
                  label: t('community.edit_post'),
                  icon: 'create-outline',
                  onPress: () => onEditPost(post),
                },
                {
                  label: t('community.delete_post'),
                  icon: 'trash-outline',
                  destructive: true,
                  onPress: () => setDeleteConfirmVisible(true),
                },
              ]
            : [
                {
                  label: t('moderation.report'),
                  icon: 'flag-outline',
                  onPress: () => moderation.openReport({ type: 'post', id: post.id }),
                },
                {
                  label: t('moderation.block_user'),
                  icon: 'ban-outline',
                  destructive: true,
                  onPress: () => moderation.openBlock({ userId: post.user_id, name: displayName, content: { type: 'post', id: post.id } }),
                },
              ]
        }
      />

      {/* Delete confirm sheet */}
      <ActionSheet
        visible={deleteConfirmVisible}
        onClose={() => setDeleteConfirmVisible(false)}
        title={t('community.delete_confirm_body')}
        actions={[
          {
            label: t('events.delete'),
            icon: 'trash-outline',
            destructive: true,
            onPress: performDelete,
          },
        ]}
      />

      {moderation.element}
    </View>
  );
}
