import { useEffect, useState } from 'react';
import {
  Alert,
  Image,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';
import { pickAndUploadImage } from '../lib/upload';
import { findFirstYouTubeVideoId } from '../lib/youtube';
import { Fonts } from '../constants/fonts';
import { GUTTER } from '../constants/layout';
import Avatar from './ui/Avatar';
import Button from './ui/Button';
import { ChipRow, Segmented } from './ui/Chips';
import IconButton from './ui/IconButton';
import { useColors } from '../contexts/ThemeContext';
import YouTubePreview from './YouTubePreview';
import { useLanguage } from '../contexts/LanguageContext';
import MentionInput, { extractMentions } from './MentionInput';

interface PostComposerProps {
  onPostCreated: () => void;
  /** Opens the composer whenever this changes to a new value. */
  openKey?: string;
}

// Module-level counter for stable local option keys — never reset so
// keys are globally unique across renders and re-mounts.
let _seq = 0;
const genId = () => `o${++_seq}`;

interface OptionDraft {
  id: string;
  label: string;
}

export default function PostComposer({ onPostCreated, openKey }: PostComposerProps) {
  const { user, profile } = useAuth();
  const { t } = useLanguage();
  const colors = useColors();

  const [open, setOpen] = useState(!!openKey);
  useEffect(() => {
    if (openKey) setOpen(true);
  }, [openKey]);

  // ── Shared state ──────────────────────────────────────────────────────────
  const [composerMode, setComposerMode] = useState<'post' | 'poll'>('post');
  const [topics, setTopics] = useState<Array<{ id: string; name: string; icon: string | null }>>([]);
  const [selectedTopicId, setSelectedTopicId] = useState<string | null>(null);

  // ── Post state ────────────────────────────────────────────────────────────
  const [content, setContent] = useState('');
  const [pickedImageUrl, setPickedImageUrl] = useState<string | null>(null);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // ── Poll state ────────────────────────────────────────────────────────────
  const [pollQuestion, setPollQuestion] = useState('');
  const [pollOptions, setPollOptions] = useState<OptionDraft[]>([
    { id: genId(), label: '' },
    { id: genId(), label: '' },
  ]);
  const [allowMultiple, setAllowMultiple] = useState(false);
  const [submittingPoll, setSubmittingPoll] = useState(false);

  // Fetch topics once on mount — fail silently so a missing selector never blocks posting
  useEffect(() => {
    (async () => {
      try {
        const { data } = await supabase
          .from('topics')
          .select('id, name, icon')
          .order('sort_order');
        if (data) setTopics(data as Array<{ id: string; name: string; icon: string | null }>);
      } catch {
        // Topic selector is optional — do nothing on fetch failure
      }
    })();
  }, []);

  // ── Post derived state ────────────────────────────────────────────────────
  const trimmed = content.trim();
  const POST_MAX = 10000;
  const POST_WARN = 8000;
  const isPostDisabled = trimmed.length === 0 || content.length > POST_MAX || submitting;
  const composerVideoId = findFirstYouTubeVideoId(content);

  // ── Poll derived state ────────────────────────────────────────────────────
  // Both instances of a duplicated label are flagged.
  const optionDuplicateIds = (() => {
    const seen = new Map<string, string>(); // normalized label → first option id
    const dupes = new Set<string>();
    for (const o of pollOptions) {
      const norm = o.label.trim().toLowerCase();
      if (!norm) continue;
      if (seen.has(norm)) {
        dupes.add(o.id);
        dupes.add(seen.get(norm)!);
      } else {
        seen.set(norm, o.id);
      }
    }
    return dupes;
  })();

  const questionTrimmed = pollQuestion.trim();
  const filledOptions = pollOptions.filter((o) => o.label.trim().length > 0);
  const isPollValid =
    questionTrimmed.length > 0 &&
    questionTrimmed.length <= 200 &&
    filledOptions.length >= 2 &&
    optionDuplicateIds.size === 0 &&
    pollOptions.every((o) => o.label.length <= 80);

  // ── Post handler ──────────────────────────────────────────────────────────
  const handlePost = async () => {
    if (!user) return;
    if (trimmed.length === 0 || trimmed.length > POST_MAX) return;

    setSubmitting(true);
    try {
      const { data: postData, error } = await supabase
        .from('posts')
        .insert({ user_id: user.id, content: trimmed, image_url: pickedImageUrl, topic_id: selectedTopicId })
        .select('id')
        .single();

      if (error) {
        Alert.alert(t('composer.could_not_post'), error.message);
        return;
      }

      // Fire mention notifications — fire-and-forget, never block the UX
      const mentions = extractMentions(trimmed);
      const postId = (postData as any)?.id as string | undefined;
      if (postId && mentions.length > 0) {
        const uniqueIds = [...new Set(mentions.map((m) => m.userId))].filter((id) => id !== user.id);
        if (uniqueIds.length > 0) {
          supabase.from('notifications').insert(
            uniqueIds.map((recipientId) => ({
              recipient_id: recipientId,
              actor_id: user.id,
              type: 'mention',
              post_id: postId,
            })),
          ).then(({ error: nErr }) => {
            if (nErr) console.warn('[PostComposer] mention notification error:', nErr.message);
          });
        }
      }

      setContent('');
      setPickedImageUrl(null);
      setSelectedTopicId(null);
      setOpen(false);
      onPostCreated();
    } catch (e: unknown) {
      Alert.alert(t('composer.could_not_post'), e instanceof Error ? e.message : t('common.unknown_error'));
    } finally {
      setSubmitting(false);
    }
  };

  // ── Poll handlers ─────────────────────────────────────────────────────────
  const handleAddOption = () => {
    if (pollOptions.length >= 6) return;
    setPollOptions((prev) => [...prev, { id: genId(), label: '' }]);
  };

  const handleRemoveOption = (id: string) => {
    if (pollOptions.length <= 2) return;
    setPollOptions((prev) => prev.filter((o) => o.id !== id));
  };

  const handleOptionChange = (id: string, label: string) => {
    setPollOptions((prev) => prev.map((o) => (o.id === id ? { ...o, label } : o)));
  };

  const resetPollForm = () => {
    setPollQuestion('');
    setPollOptions([{ id: genId(), label: '' }, { id: genId(), label: '' }]);
    setAllowMultiple(false);
    setSelectedTopicId(null);
    setComposerMode('post');
  };

  const handlePollPost = async () => {
    if (!user || !isPollValid) return;
    setSubmittingPoll(true);

    const question = questionTrimmed;
    // Filter empty options and assign sort_order by visual index (0..N-1, no gaps)
    const validOptions = pollOptions
      .filter((o) => o.label.trim().length > 0)
      .map((o, idx) => ({ label: o.label.trim(), sort_order: idx }));

    let postId: string | null = null;

    try {
      // Step 1: Insert post with post_type='poll'
      const { data: postData, error: postError } = await supabase
        .from('posts')
        .insert({
          user_id: user.id,
          content: question,
          post_type: 'poll',
          topic_id: selectedTopicId,
        } as any)
        .select('id')
        .single();

      if (postError || !postData) throw postError ?? new Error('No post data returned');
      postId = (postData as any).id as string;

      // Step 2: Insert poll — if this fails, delete the post and stop
      const { data: pollData, error: pollError } = await supabase
        .from('polls')
        .insert({ post_id: postId, question, allow_multiple: allowMultiple })
        .select('id')
        .single();

      if (pollError || !pollData) throw pollError ?? new Error('No poll data returned');
      const pollId = (pollData as any).id as string;

      // Step 3: Bulk insert all options in one insert (not N inserts)
      const { error: optionsError } = await supabase
        .from('poll_options')
        .insert(
          validOptions.map((o) => ({ poll_id: pollId, label: o.label, sort_order: o.sort_order })),
        );

      if (optionsError) throw optionsError;

      // Success: reset form and trigger feed refetch (same pattern as text posts)
      resetPollForm();
      setOpen(false);
      onPostCreated();
    } catch (e) {
      // Rollback: deleting the post cascades to polls → poll_options automatically
      if (postId) {
        try { await supabase.from('posts').delete().eq('id', postId); } catch { /* best-effort */ }
      }
      Alert.alert(
        t('composer.could_not_publish_poll'),
        e instanceof Error ? e.message : t('common.unknown_error'),
      );
    } finally {
      setSubmittingPoll(false);
    }
  };

  const topicSelector =
    topics.length > 0 ? (
      <View style={{ marginHorizontal: -14, marginTop: 12 }}>
        <ChipRow<string | null>
          inset={14}
          options={[
            { value: null, label: t('composer.no_topic') },
            ...topics.map((topic) => ({ value: topic.id, label: topic.name, icon: topic.icon })),
          ]}
          value={selectedTopicId}
          onChange={setSelectedTopicId}
        />
      </View>
    ) : null;

  const handleAttach = async () => {
    if (!user) return;
    setUploadingImage(true);
    const result = await pickAndUploadImage(user.id, 'posts', { aspect: [4, 3] });
    setUploadingImage(false);
    if ('error' in result) {
      Alert.alert(t('composer.could_not_attach_image'), result.error);
    } else if ('url' in result) {
      setPickedImageUrl(result.url);
    }
    // cancelled: no-op
  };

  // ── Closed: one line, so the feed starts near the top ─────────────────────
  if (!open) {
    return (
      <TouchableOpacity
        onPress={() => setOpen(true)}
        activeOpacity={0.7}
        accessibilityRole="button"
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: 12,
          marginHorizontal: GUTTER,
          minHeight: 54,
          paddingLeft: 10,
          paddingRight: 8,
          borderRadius: 27,
          backgroundColor: colors.surface,
        }}
      >
        <Avatar uri={profile?.avatar_url} name={profile?.full_name} size={36} />
        <Text numberOfLines={1} style={{ flex: 1, fontFamily: Fonts.body, fontSize: 16, color: colors.textMuted }}>
          {trimmed || t('composer.prompt')}
        </Text>
        <View
          style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: colors.gold, alignItems: 'center', justifyContent: 'center' }}
        >
          <Ionicons name="add" size={24} color={colors.background} />
        </View>
      </TouchableOpacity>
    );
  }

  const fieldStyle = {
    fontSize: 16,
    fontFamily: Fonts.body,
    color: colors.textPrimary,
    backgroundColor: colors.surfaceAlt,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
  } as const;

  return (
    <View
      style={{
        backgroundColor: colors.surface,
        borderRadius: 20,
        padding: 14,
        marginHorizontal: GUTTER,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 12 }}>
        <View style={{ flex: 1, backgroundColor: colors.background, borderRadius: 12 }}>
          <Segmented
            options={[
              { value: 'post', label: t('composer.tab_post') },
              { value: 'poll', label: t('composer.tab_poll') },
            ]}
            value={composerMode}
            onChange={setComposerMode}
          />
        </View>
        <View style={{ marginRight: -8 }}>
          <IconButton icon="close" label={t('composer.close')} color={colors.textMuted} onPress={() => setOpen(false)} />
        </View>
      </View>

      {composerMode === 'post' ? (
        <>
          <MentionInput
            style={{
              fontSize: 17,
              lineHeight: 24,
              fontFamily: Fonts.body,
              color: colors.textPrimary,
              minHeight: 96,
              paddingHorizontal: 4,
              textAlignVertical: 'top',
            }}
            multiline
            autoFocus
            maxLength={POST_MAX}
            value={content}
            onChangeText={setContent}
            placeholder={t('composer.post_placeholder')}
            placeholderTextColor={colors.textPlaceholder}
          />

          {pickedImageUrl ? (
            <View style={{ marginTop: 12, borderRadius: 14, overflow: 'hidden' }}>
              <Image source={{ uri: pickedImageUrl }} style={{ width: '100%', aspectRatio: 4 / 3 }} resizeMode="cover" />
              <View style={{ position: 'absolute', top: 6, right: 6, borderRadius: 22, backgroundColor: colors.overlay }}>
                <IconButton icon="close" label={t('composer.close')} color="#FFFFFF" onPress={() => setPickedImageUrl(null)} />
              </View>
            </View>
          ) : null}

          {/* Live YouTube preview — only when no image attached; image takes priority */}
          {!pickedImageUrl && composerVideoId ? <YouTubePreview videoId={composerVideoId} size="compact" /> : null}

          {topicSelector}

          <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 10, marginLeft: -6 }}>
            <IconButton
              icon="image-outline"
              label={t('composer.add_photo')}
              color={colors.gold}
              busy={uploadingImage}
              onPress={handleAttach}
            />
            <Text
              style={{ flex: 1, fontFamily: Fonts.body, fontSize: 13, color: content.length > POST_MAX - 200 ? colors.error : colors.textMuted }}
            >
              {content.length >= POST_WARN
                ? t('post.char_counter', { count: content.length.toLocaleString(), max: POST_MAX.toLocaleString() })
                : ''}
            </Text>
            <Button
              compact
              label={t('composer.submit_post')}
              onPress={handlePost}
              disabled={isPostDisabled || uploadingImage}
              busy={submitting}
            />
          </View>
        </>
      ) : (
        <>
          <TextInput
            multiline
            maxLength={200}
            value={pollQuestion}
            onChangeText={setPollQuestion}
            placeholder={t('composer.poll_question_placeholder')}
            placeholderTextColor={colors.textPlaceholder}
            style={{ ...fieldStyle, minHeight: 64, textAlignVertical: 'top' }}
          />
          {pollQuestion.length > 160 ? (
            <Text style={{ fontFamily: Fonts.body, fontSize: 13, color: colors.textMuted, textAlign: 'right', marginTop: 4 }}>
              {pollQuestion.length}/200
            </Text>
          ) : null}

          {pollOptions.map((opt, idx) => {
            const isDup = optionDuplicateIds.has(opt.id) && opt.label.trim().length > 0;
            return (
              <View key={opt.id} style={{ marginTop: 8 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <TextInput
                    maxLength={80}
                    value={opt.label}
                    onChangeText={(v) => handleOptionChange(opt.id, v)}
                    placeholder={t('composer.option_placeholder', { number: idx + 1 })}
                    placeholderTextColor={colors.textPlaceholder}
                    style={{ ...fieldStyle, flex: 1, borderWidth: 1, borderColor: isDup ? colors.error : 'transparent' }}
                  />
                  {pollOptions.length > 2 ? (
                    <IconButton
                      icon="close-circle"
                      label={t('events.delete')}
                      color={colors.textMuted}
                      onPress={() => handleRemoveOption(opt.id)}
                    />
                  ) : null}
                </View>
                {isDup ? (
                  <Text style={{ fontFamily: Fonts.body, fontSize: 13, color: colors.error, marginTop: 4 }}>
                    {t('composer.option_duplicate_error')}
                  </Text>
                ) : null}
              </View>
            );
          })}

          {pollOptions.length < 6 ? (
            <TouchableOpacity
              onPress={handleAddOption}
              activeOpacity={0.7}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'flex-start', height: 44 }}
            >
              <Ionicons name="add" size={20} color={colors.gold} />
              <Text style={{ fontFamily: Fonts.bodySemiBold, fontSize: 15, color: colors.gold }}>{t('composer.add_option')}</Text>
            </TouchableOpacity>
          ) : null}

          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 44 }}>
            <Text style={{ flex: 1, fontFamily: Fonts.body, fontSize: 15, color: colors.textPrimary }}>
              {t('composer.allow_multiple')}
            </Text>
            <Switch
              value={allowMultiple}
              onValueChange={setAllowMultiple}
              thumbColor="#FFFFFF"
              trackColor={{ false: colors.whiteOverlay20, true: colors.gold }}
            />
          </View>

          {topicSelector}

          <Button
            compact
            label={t('composer.submit_poll')}
            onPress={handlePollPost}
            disabled={!isPollValid}
            busy={submittingPoll}
            style={{ alignSelf: 'flex-end', marginTop: 12 }}
          />
        </>
      )}
    </View>
  );
}
