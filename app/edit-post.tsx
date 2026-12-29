import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Image, KeyboardAvoidingView, Platform, ScrollView, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';
import { fetchPostById } from '../lib/posts';
import { pickAndUploadImage } from '../lib/upload';
import { findFirstYouTubeVideoId } from '../lib/youtube';
import { PostWithAuthor, Topic } from '../types/database';
import ScreenHeader from '../components/ui/ScreenHeader';
import BottomBar from '../components/ui/BottomBar';
import Button from '../components/ui/Button';
import { ChipRow } from '../components/ui/Chips';
import { EmptyState } from '../components/ui/List';
import { Fonts } from '../constants/fonts';
import { pageWidth } from '../constants/layout';
import { useColors } from '../contexts/ThemeContext';
import { useLanguage } from '../contexts/LanguageContext';
import YouTubePreview from '../components/YouTubePreview';

export default function EditPostScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user } = useAuth();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const colors = useColors();
  const { t } = useLanguage();
  const POST_MAX = 10000;
  const POST_WARN = 8000;

  const [post, setPost] = useState<PostWithAuthor | null>(null);
  const [loadingPost, setLoadingPost] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [unauthorized, setUnauthorized] = useState(false);

  // Editable field state — initialized from post on load
  const [content, setContent] = useState('');
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Topic selector — optional; prefilled from the post's current topic_id
  const [topics, setTopics] = useState<Array<Pick<Topic, 'id' | 'name' | 'icon'>>>([]);
  const [selectedTopicId, setSelectedTopicId] = useState<string | null>(null);

  // Fetch topics once on mount — fail silently so a missing selector never blocks saving
  useEffect(() => {
    (async () => {
      try {
        const { data } = await supabase
          .from('topics')
          .select('id, name, icon')
          .order('sort_order');
        if (data) setTopics(data as Array<Pick<Topic, 'id' | 'name' | 'icon'>>);
      } catch {
        // Topic selector is optional — do nothing on fetch failure
      }
    })();
  }, []);

  // ─── Fetch post on mount ─────────────────────────────────────────────────
  useEffect(() => {
    if (!id) {
      setLoadingPost(false);
      return;
    }

    let cancelled = false;

    (async () => {
      setLoadingPost(true);
      setLoadError(null);

      try {
        const { post: fetched, error } = await fetchPostById(id);

        if (cancelled) return;

        if (error) {
          setLoadError(error);
          return;
        }

        if (!fetched) {
          setLoadError('This post is no longer available.');
          return;
        }

        // Defense in depth: block the form if the current user isn't the owner
        if (fetched.user_id !== user?.id) {
          setUnauthorized(true);
          return;
        }

        setPost(fetched);
        setContent(fetched.content);
        setImageUrl(fetched.image_url);
        setSelectedTopicId(fetched.topic_id);
      } catch (e) {
        if (!cancelled) {
          setLoadError('Could not load this post.');
        }
      } finally {
        if (!cancelled) setLoadingPost(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [id, user?.id]);

  // ─── Derived state ────────────────────────────────────────────────────────
  const trimmedContent = content.trim();
  const editVideoId = findFirstYouTubeVideoId(content);
  const canSave =
    trimmedContent.length > 0 &&
    trimmedContent.length <= POST_MAX &&
    !uploadingImage &&
    !submitting;

  // ─── Image picker ─────────────────────────────────────────────────────────
  const handlePickImage = async () => {
    if (!user?.id || uploadingImage) return;
    setUploadingImage(true);
    try {
      const result = await pickAndUploadImage(user.id, 'posts', { aspect: [4, 3] });
      if ('error' in result) {
        Alert.alert(t('composer.could_not_attach_image'), result.error);
      } else if ('url' in result) {
        setImageUrl(result.url);
      }
      // cancelled: no-op
    } finally {
      setUploadingImage(false);
    }
  };

  // ─── Save ─────────────────────────────────────────────────────────────────
  const handleSave = async () => {
    if (!post || !canSave) return;

    setSubmitting(true);
    try {
      const { error } = await supabase
        .from('posts')
        .update({
          content: trimmedContent,
          image_url: imageUrl,
          topic_id: selectedTopicId,
          updated_at: new Date().toISOString(),
        })
        .eq('id', post.id);

      if (error) {
        Alert.alert(t('post.could_not_update'), error.message);
        return;
      }

      // useFocusEffect in community.tsx and post.tsx will pick up fresh data
      router.back();
    } catch (e: unknown) {
      Alert.alert(
        t('post.could_not_update'),
        e instanceof Error ? e.message : t('common.unknown_error'),
      );
    } finally {
      setSubmitting(false);
    }
  };

  // ─── Top bar (shared across all states) ──────────────────────────────────
  const topBar = <ScreenHeader title={t('community.edit_post')} />;

  if (loadingPost || loadError || unauthorized) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background }}>
        {topBar}
        {loadingPost ? (
          <ActivityIndicator color={colors.gold} size="large" style={{ marginTop: 64 }} />
        ) : (
          <EmptyState icon="document-outline" title={unauthorized ? t('post.no_edit_access') : loadError!} />
        )}
      </View>
    );
  }

  // ─── Edit form ───────────────────────────────────────────────────────────
  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      {topBar}
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          style={{ flex: 1 }}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ ...pageWidth, paddingHorizontal: 16, paddingBottom: insets.bottom + 32 }}
        >
          <View
            style={{
              backgroundColor: colors.surface,
              borderWidth: 1,
              borderColor: colors.border,
              borderRadius: 14,
              paddingHorizontal: 16,
              paddingVertical: 12,
            }}
          >
            <TextInput
              value={content}
              onChangeText={setContent}
              placeholder={t('composer.post_placeholder')}
              placeholderTextColor={colors.textTertiary}
              multiline
              maxLength={POST_MAX}
              textAlignVertical="top"
              style={{
                fontFamily: Fonts.body,
                fontSize: 16,
                color: colors.textPrimary,
                minHeight: 120,
              }}
            />
          </View>
          {/* Character counter — hidden until 80% (8000) */}
          {content.length >= POST_WARN && (
            <Text
              style={{
                fontFamily: Fonts.body,
                fontSize: 13,
                color: content.length > POST_MAX ? colors.error : content.length >= POST_MAX - 200 ? colors.gold : colors.textMuted,
                textAlign: 'right',
                marginTop: 4,
              }}
            >
              {t('post.char_counter', { count: content.length.toLocaleString(), max: POST_MAX.toLocaleString() })}
            </Text>
          )}

          {/* Live YouTube preview — shown when content contains a link and no image is attached */}
          {!imageUrl && editVideoId ? (
            <YouTubePreview videoId={editVideoId} size="compact" />
          ) : null}

          {/* Topic selector — horizontal pill row; "No Topic" resets to null */}
          {topics.length > 0 ? (
            <View style={{ marginTop: 16, marginHorizontal: -16 }}>
              <ChipRow<string | null>
                options={[
                  { value: null, label: t('composer.no_topic') },
                  ...topics.map((topic) => ({ value: topic.id as string | null, label: topic.name, icon: topic.icon })),
                ]}
                value={selectedTopicId}
                onChange={setSelectedTopicId}
              />
            </View>
          ) : null}

          <View style={{ marginTop: 20, gap: 10 }}>
            {imageUrl ? (
              <View style={{ borderRadius: 14, overflow: 'hidden', position: 'relative' }}>
                <Image
                  source={{ uri: imageUrl }}
                  style={{ width: '100%', aspectRatio: 4 / 3, borderRadius: 10 }}
                  resizeMode="cover"
                />
                {/* Upload-in-progress overlay */}
                {uploadingImage && (
                  <View
                    style={{
                      position: 'absolute',
                      top: 0,
                      left: 0,
                      right: 0,
                      bottom: 0,
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: colors.overlay,
                      borderRadius: 14,
                    }}
                  >
                    <ActivityIndicator color={colors.gold} size="large" />
                  </View>
                )}
              </View>
            ) : null}
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Button
                compact
                variant="secondary"
                icon="image-outline"
                label={imageUrl ? t('post.change_photo') : t('composer.add_photo')}
                onPress={handlePickImage}
                busy={uploadingImage}
              />
              {imageUrl ? (
                <Button
                  compact
                  variant="danger"
                  icon="trash-outline"
                  label={t('post.remove_photo')}
                  onPress={() => setImageUrl(null)}
                  disabled={uploadingImage}
                />
              ) : null}
            </View>
          </View>
        </ScrollView>
        <BottomBar>
          <Button label={t('settings.save_changes')} onPress={handleSave} disabled={!canSave} busy={submitting} />
        </BottomBar>
      </KeyboardAvoidingView>
    </View>
  );
}
