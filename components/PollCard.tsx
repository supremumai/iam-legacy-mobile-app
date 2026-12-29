import { useCallback, useEffect, useState } from 'react';
import { Alert, Image, Pressable, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { supabase } from '../lib/supabase';
import { getInitials } from '../lib/avatar';
import { formatRelativeTime } from '../lib/time';
import { Poll, PollOption, PollWithMeta, PostWithAuthor } from '../types/database';
import { Fonts } from '../constants/fonts';
import { useColors } from '../contexts/ThemeContext';
import { useLanguage } from '../contexts/LanguageContext';
import ActionSheet from './ActionSheet';
import { useModeration } from './ModerationModals';

interface PollCardProps {
  post: PostWithAuthor;
  pollMeta: PollWithMeta;
  currentUserId: string | undefined;
  onVoteChange: (updated: PollWithMeta) => void;
  onDeleted: (postId: string) => void;
}

function formatCloses(
  closesAt: string | null,
  isClosed: boolean,
  t: (key: string, params?: object) => string,
): string {
  if (!closesAt) return '';
  if (isClosed) return t('community.poll_closed_suffix');
  const diffMs = new Date(closesAt).getTime() - Date.now();
  const hours = Math.floor(diffMs / (1000 * 60 * 60));
  if (hours < 1) return t('community.poll_closes_under_1h_suffix');
  if (hours < 24) return t('community.poll_closes_in_hours_suffix', { hours });
  return t('community.poll_closes_in_days_suffix', { days: Math.floor(hours / 24) });
}

export default function PollCard({
  post,
  pollMeta,
  currentUserId,
  onVoteChange,
  onDeleted,
}: PollCardProps) {
  const router = useRouter();
  const { t, locale } = useLanguage();
  const colors = useColors();
  const [localMeta, setLocalMeta] = useState<PollWithMeta>(pollMeta);
  const [voting, setVoting] = useState(false);
  const [optionsVisible, setOptionsVisible] = useState(false);
  const [deleteConfirmVisible, setDeleteConfirmVisible] = useState(false);
  const moderation = useModeration();
  const isOwner = post.user_id === currentUserId;

  // Sync when parent refreshes the feed
  useEffect(() => {
    setLocalMeta(pollMeta);
  }, [pollMeta]);

  const author = post.author;
  const initials = getInitials(author?.full_name, author?.username);
  const displayName =
    author?.full_name ?? (author?.username ? `@${author.username}` : 'Legacy Member');
  const subLine = author?.username
    ? `@${author.username} · ${formatRelativeTime(post.created_at, locale)}`
    : formatRelativeTime(post.created_at, locale);

  const { poll, options, userVotedOptionIds, total_votes } = localMeta;
  const isClosed = poll.closes_at !== null && new Date(poll.closes_at) < new Date();
  const hasVoted = userVotedOptionIds.length > 0;
  const showResults = hasVoted || isClosed;

  const handleOptionPress = useCallback(
    async (optionId: string) => {
      if (voting || !currentUserId || isClosed) return;

      const isCurrentlyVoted = userVotedOptionIds.includes(optionId);

      let newVotedIds: string[];
      let newOptions: PollOption[];

      if (poll.allow_multiple) {
        if (isCurrentlyVoted) {
          newVotedIds = userVotedOptionIds.filter((id) => id !== optionId);
          newOptions = options.map((o) =>
            o.id === optionId ? { ...o, votes_count: Math.max(0, o.votes_count - 1) } : o,
          );
        } else {
          newVotedIds = [...userVotedOptionIds, optionId];
          newOptions = options.map((o) =>
            o.id === optionId ? { ...o, votes_count: o.votes_count + 1 } : o,
          );
        }
      } else {
        // Single-choice: change vote — DB trigger removes the previous one
        const previousVotedId = userVotedOptionIds[0] ?? null;
        newVotedIds = [optionId];
        newOptions = options.map((o) => {
          if (o.id === optionId) return { ...o, votes_count: o.votes_count + 1 };
          if (previousVotedId && o.id === previousVotedId)
            return { ...o, votes_count: Math.max(0, o.votes_count - 1) };
          return o;
        });
      }

      const newTotal = newOptions.reduce((sum, o) => sum + o.votes_count, 0);
      const optimisticMeta: PollWithMeta = {
        ...localMeta,
        options: newOptions,
        userVotedOptionIds: newVotedIds,
        total_votes: newTotal,
      };

      const prevMeta = localMeta;
      setLocalMeta(optimisticMeta);
      onVoteChange(optimisticMeta);
      setVoting(true);

      try {
        if (poll.allow_multiple && isCurrentlyVoted) {
          // Deselect: delete the specific vote row
          const { error } = await supabase
            .from('poll_votes')
            .delete()
            .eq('poll_id', poll.id)
            .eq('poll_option_id', optionId)
            .eq('user_id', currentUserId);
          if (error) throw error;
        } else {
          // Insert vote (DB trigger removes old single-choice vote automatically)
          const { error } = await supabase
            .from('poll_votes')
            .insert({ poll_id: poll.id, poll_option_id: optionId, user_id: currentUserId });
          if (error) throw error;
        }
      } catch (e) {
        // Rollback optimistic update
        setLocalMeta(prevMeta);
        onVoteChange(prevMeta);
        Alert.alert(
          t('community.could_not_vote'),
          e instanceof Error ? e.message : t('common.unknown_error'),
        );
      } finally {
        setVoting(false);
      }
    },
    [voting, currentUserId, isClosed, userVotedOptionIds, poll, options, localMeta, onVoteChange],
  );

  const performDelete = async () => {
    try {
      const { error } = await supabase.from('posts').delete().eq('id', post.id);
      if (error) throw error;
      onDeleted(post.id);
    } catch (e: any) {
      Alert.alert(t('community.could_not_delete_post'), e?.message ?? t('common.unknown_error'));
    }
  };

  // ─── Shared avatar + name block ───────────────────────────────────────────
  const avatarBlock = (
    <View
      style={{
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: colors.surface,
        borderWidth: 1,
        borderColor: colors.border,
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
        flexShrink: 0,
      }}
    >
      {author?.avatar_url ? (
        <Image source={{ uri: author.avatar_url }} style={{ width: 40, height: 40 }} />
      ) : (
        <Text style={{ fontFamily: Fonts.bodyBold, fontSize: 14, color: colors.textPrimary }}>
          {initials}
        </Text>
      )}
    </View>
  );

  const nameBlock = (
    <View style={{ flex: 1, marginLeft: 12 }}>
      <Text style={{ fontFamily: Fonts.bodySemiBold, fontSize: 14, color: colors.textPrimary }}>
        {displayName}
      </Text>
      <Text
        style={{
          fontFamily: Fonts.body,
          fontSize: 12,
          color: colors.textMuted,
          marginTop: 1,
        }}
      >
        {subLine}
      </Text>
    </View>
  );

  return (
    <View
      style={{
        backgroundColor: colors.surface,
        borderWidth: 1,
        borderColor: colors.border,
        borderRadius: 12,
        padding: 16,
        marginHorizontal: 20,
        marginBottom: 12,
      }}
    >
      {/* ── Header: same structure as PostCard ── */}
      <View style={{ flexDirection: 'row', alignItems: 'center', width: '100%' }}>
        {author?.id ? (
          <Pressable
            onPress={() => router.push(`/profile?id=${author.id}` as any)}
            style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}
          >
            {({ pressed }) => (
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  flex: 1,
                  opacity: pressed ? 0.7 : 1,
                }}
              >
                {avatarBlock}
                {nameBlock}
              </View>
            )}
          </Pressable>
        ) : (
          <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
            {avatarBlock}
            {nameBlock}
          </View>
        )}

        {/* Poll badge */}
        <View
          style={{
            backgroundColor: colors.borderSubtle,
            borderWidth: 1,
            borderColor: colors.borderStrong,
            borderRadius: 100,
            paddingHorizontal: 8,
            paddingVertical: 3,
            marginLeft: 8,
          }}
        >
          <Text style={{ fontFamily: Fonts.bodySemiBold, fontSize: 10, color: colors.gold }}>
            {t('community.poll_badge')}
          </Text>
        </View>

        {/* Kebab — delete own poll, or report / block another member's */}
        <Pressable onPress={() => setOptionsVisible(true)} hitSlop={8} style={{ paddingLeft: 8 }}>
          {({ pressed }) => (
            <View style={{ opacity: pressed ? 0.6 : 1 }}>
              <Ionicons name="ellipsis-horizontal" size={20} color={colors.textMuted} />
            </View>
          )}
        </Pressable>
      </View>

      {/* ── Poll question ── */}
      <Text
        style={{
          fontFamily: Fonts.bodySemiBold,
          fontSize: 15,
          color: colors.textPrimary,
          lineHeight: 22,
          marginTop: 12,
          marginBottom: 10,
        }}
      >
        {poll.question}
      </Text>

      {/* ── Options ── */}
      {!showResults ? (
        // Not yet voted + poll open → tappable rows with radio/checkbox indicator
        <View style={{ gap: 8 }}>
          {options.map((option) => (
            <TouchableOpacity
              key={option.id}
              onPress={() => handleOptionPress(option.id)}
              activeOpacity={0.7}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 10,
                backgroundColor: colors.whiteOverlay4,
                borderWidth: 1,
                borderColor: colors.border,
                borderRadius: 8,
                paddingHorizontal: 12,
                paddingVertical: 10,
              }}
            >
              {/* Radio (circle) for single-choice, square for multiple */}
              <View
                style={{
                  width: 18,
                  height: 18,
                  borderRadius: poll.allow_multiple ? 4 : 9,
                  borderWidth: 1.5,
                  borderColor: colors.borderStrong,
                  flexShrink: 0,
                }}
              />
              <Text style={{ fontFamily: Fonts.body, fontSize: 14, color: colors.textPrimary, flex: 1 }}>
                {option.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      ) : (
        // Results view: progress bars + percentages + voted check marks
        <View style={{ gap: 10 }}>
          {options.map((option) => {
            const pct =
              total_votes > 0
                ? Math.round((option.votes_count / total_votes) * 100)
                : 0;
            const isVoted = userVotedOptionIds.includes(option.id);

            const resultContent = (
              <View>
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    marginBottom: 5,
                  }}
                >
                  <View
                    style={{ flexDirection: 'row', alignItems: 'center', flex: 1, gap: 6 }}
                  >
                    {isVoted ? (
                      <Ionicons name="checkmark-circle" size={15} color={colors.gold} />
                    ) : (
                      <View style={{ width: 15, height: 15 }} />
                    )}
                    <Text
                      style={{
                        fontFamily: Fonts.body,
                        fontSize: 13,
                        color: colors.textPrimary,
                        flex: 1,
                      }}
                    >
                      {option.label}
                    </Text>
                  </View>
                  <Text
                    style={{
                      fontFamily: Fonts.bodySemiBold,
                      fontSize: 12,
                      color: colors.textSecondary,
                      marginLeft: 8,
                    }}
                  >
                    {pct}%
                  </Text>
                </View>
                {/* Progress bar */}
                <View
                  style={{
                    height: 6,
                    backgroundColor: colors.whiteOverlay10,
                    borderRadius: 3,
                    overflow: 'hidden',
                  }}
                >
                  <View
                    style={{
                      width: `${pct}%`,
                      height: 6,
                      backgroundColor: isVoted ? colors.gold : colors.borderStrong,
                      borderRadius: 3,
                    }}
                  />
                </View>
              </View>
            );

            if (isClosed) {
              return <View key={option.id}>{resultContent}</View>;
            }

            // Open poll in results mode: still tappable to change/toggle vote
            return (
              <TouchableOpacity
                key={option.id}
                onPress={() => handleOptionPress(option.id)}
                activeOpacity={0.8}
              >
                {resultContent}
              </TouchableOpacity>
            );
          })}
        </View>
      )}

      {/* ── Footer: vote count + closes info ── */}
      <Text
        style={{
          fontFamily: Fonts.body,
          fontSize: 12,
          color: colors.textTertiary,
          marginTop: 12,
        }}
      >
        {total_votes === 1 ? t('community.one_vote') : t('community.count_votes', { count: total_votes })}
        {formatCloses(poll.closes_at, isClosed, t)}
      </Text>

      <ActionSheet
        visible={optionsVisible}
        onClose={() => setOptionsVisible(false)}
        title={t('community.post_options')}
        actions={
          isOwner
            ? [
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
                  onPress: () =>
                    moderation.openBlock({
                      userId: post.user_id,
                      name: displayName,
                      content: { type: 'post', id: post.id },
                    }),
                },
              ]
        }
      />
      <ActionSheet
        visible={deleteConfirmVisible}
        onClose={() => setDeleteConfirmVisible(false)}
        title={t('community.delete_confirm_body')}
        actions={[
          { label: t('events.delete'), icon: 'trash-outline', destructive: true, onPress: performDelete },
        ]}
      />
      {moderation.element}
    </View>
  );
}
