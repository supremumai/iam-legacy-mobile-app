import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, Text, TextInput, TouchableOpacity, View } from 'react-native';
import ActionSheet from '../../../components/ActionSheet';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useAuth } from '../../../contexts/AuthContext';
import { useLanguage } from '../../../contexts/LanguageContext';
import { useAdminInEducation } from '../../../hooks/useAdminInEducation';
import {
  fetchModuleDetail,
  fetchQuizQuestions,
  setModuleVideoUrl,
  updateQuizQuestion,
  upsertVideoWatched,
  addQuizQuestion,
  deleteQuizQuestion,
  ModuleDetailResult,
} from '../../../lib/education';
import { uploadModuleVideo } from '../../../lib/upload';
import BottomBar from '../../../components/ui/BottomBar';
import Button from '../../../components/ui/Button';
import { EmptyState } from '../../../components/ui/List';
import ScreenHeader from '../../../components/ui/ScreenHeader';
import { GUTTER, pageWidth } from '../../../constants/layout';
import { Fonts } from '../../../constants/fonts';
import { useColors } from '../../../contexts/ThemeContext';

const DIRECT_VIDEO_EXTS = ['.mp4', '.mov', '.m4v', '.webm'];

type QuizOptionKey = 'A' | 'B' | 'C' | 'D';
const QUIZ_OPTIONS: QuizOptionKey[] = ['A', 'B', 'C', 'D'];
const QUIZ_OPT_KEYS = [
  { key: 'option_a' as const, label: 'A' },
  { key: 'option_b' as const, label: 'B' },
  { key: 'option_c' as const, label: 'C' },
  { key: 'option_d' as const, label: 'D' },
] as const;

interface QuizQEdit {
  id: string;
  question: string;
  option_a: string;
  option_b: string;
  option_c: string;
  option_d: string;
  correct_option: QuizOptionKey;
  saving: boolean;
  error: string | null;
}

function isDirectVideoUrl(url: string): boolean {
  if (!url.startsWith('http://') && !url.startsWith('https://')) return false;
  const lower = url.toLowerCase().split('?')[0].split('#')[0];
  return DIRECT_VIDEO_EXTS.some((ext) => lower.endsWith(ext));
}

export default function ModuleVideoScreen() {
  const { moduleId } = useLocalSearchParams<{ moduleId: string }>();
  const { user } = useAuth();
  const { t } = useLanguage();
  const router = useRouter();
  const isAdmin = useAdminInEducation();
  const colors = useColors();
  const GOLD = colors.gold;
  const BG = colors.background;
  const RED = colors.error;

  const [result, setResult] = useState<ModuleDetailResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [localWatched, setLocalWatched] = useState(false);
  const upsertDone = useRef(false);

  // Admin panel state — video
  const [adminUploading, setAdminUploading] = useState(false);
  const [adminUrlInput, setAdminUrlInput] = useState('');
  const [adminUrlError, setAdminUrlError] = useState<string | null>(null);
  const [adminUrlSaving, setAdminUrlSaving] = useState(false);

  // Admin panel state — quiz questions
  const [quizEdits, setQuizEdits] = useState<QuizQEdit[]>([]);
  const [addingQuestion, setAddingQuestion] = useState(false);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!moduleId) return;
    setError(false);
    try {
      const data = await fetchModuleDetail(moduleId, user?.id ?? null);
      setResult(data);
      if (!data.module) setError(true);
      if (isAdmin) {
        const qs = await fetchQuizQuestions(moduleId);
        setQuizEdits(qs.map((q) => ({
          id: q.id,
          question: q.question,
          option_a: q.option_a,
          option_b: q.option_b,
          option_c: q.option_c,
          option_d: q.option_d,
          correct_option: q.correct_option.toUpperCase() as QuizOptionKey,
          saving: false,
          error: null,
        })));
      }
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, [moduleId, user?.id, isAdmin]);

  useEffect(() => {
    setLoading(true);
    load();
  }, [load]);

  const hasVideo = !!result?.module?.video_url;
  const dbDuration = result?.module?.video_duration_seconds ?? 0;
  const prevWatched = result?.progress?.video_watched ?? false;
  const quizPassed = result?.progress?.quiz_passed ?? false;
  const videoWatched = prevWatched || localWatched;
  const canTakeQuiz = hasVideo && videoWatched;

  // useVideoPlayer must be called unconditionally (hook rules).
  // Passing null when no video_url keeps the player idle; VideoView is not rendered in that case.
  // timeUpdateEventInterval defaults to 0 (no events) — set to 1 s to enable tracking.
  const player = useVideoPlayer(result?.module?.video_url ?? null, (p) => {
    p.loop = false;
    p.timeUpdateEventInterval = 1;
  });

  useEffect(() => {
    // Skip tracking if no video, no user, already marked watched (DB or local), or upsert done.
    if (!hasVideo || !user?.id || prevWatched || upsertDone.current) return;

    const sub = player.addListener('timeUpdate', ({ currentTime }) => {
      if (upsertDone.current) return;
      // Prefer live player.duration; fall back to DB duration from module metadata.
      const dur = player.duration > 0 ? player.duration : dbDuration;
      if (dur <= 0) return;
      if (currentTime >= dur * 0.9) {
        upsertDone.current = true;
        setLocalWatched(true);
        if (user?.id) {
          upsertVideoWatched(moduleId!, user.id);
        }
      }
    });

    return () => sub.remove();
  }, [hasVideo, user?.id, prevWatched, player, dbDuration, moduleId]);

  // ── Admin handlers ─────────────────────────────────────────────────────────

  async function handlePickVideo() {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert(
        t('education.admin_permission_required'),
        t('education.admin_permission_body'),
      );
      return;
    }

    const picked = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['videos'] as any,
    });
    if (picked.canceled) return;

    const asset = picked.assets[0];
    setAdminUploading(true);
    try {
      const outcome = await uploadModuleVideo(
        moduleId!,
        asset.uri,
        asset.mimeType ?? 'video/mp4',
      );
      if ('error' in outcome) {
        if (outcome.error === 'too_large') {
          Alert.alert(
            t('education.admin_video_too_large_title'),
            t('education.admin_video_too_large_body'),
          );
        } else {
          Alert.alert(t('education.admin_upload_failed'), outcome.error);
        }
      } else {
        setLoading(true);
        load();
      }
    } finally {
      setAdminUploading(false);
    }
  }

  async function handleSaveUrl() {
    const url = adminUrlInput.trim();
    if (!isDirectVideoUrl(url)) {
      setAdminUrlError(t('education.admin_url_invalid'));
      return;
    }
    setAdminUrlError(null);
    setAdminUrlSaving(true);
    try {
      const err = await setModuleVideoUrl(moduleId!, url);
      if (err) {
        setAdminUrlError(err.error);
      } else {
        setAdminUrlInput('');
        setLoading(true);
        load();
      }
    } finally {
      setAdminUrlSaving(false);
    }
  }

  function handleRemoveVideo() {
    Alert.alert(
      t('education.admin_remove_title'),
      t('education.admin_remove_body'),
      [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('education.admin_remove_confirm'),
          style: 'destructive',
          onPress: async () => {
            const err = await setModuleVideoUrl(moduleId!, null);
            if (err) {
              Alert.alert(t('common.error_title'), err.error);
            } else {
              setLoading(true);
              load();
            }
          },
        },
      ],
    );
  }

  function updateQuizEdit(idx: number, patch: Partial<QuizQEdit>) {
    setQuizEdits((prev) => prev.map((q, i) => (i === idx ? { ...q, ...patch } : q)));
  }

  async function handleSaveQuestion(idx: number) {
    const edit = quizEdits[idx];
    if (
      !edit.question.trim() ||
      !edit.option_a.trim() ||
      !edit.option_b.trim() ||
      !edit.option_c.trim() ||
      !edit.option_d.trim()
    ) {
      updateQuizEdit(idx, { error: t('education.admin_question_empty') });
      return;
    }
    updateQuizEdit(idx, { saving: true, error: null });
    let errMsg: string | null = null;
    try {
      errMsg = await updateQuizQuestion(edit.id, {
        question: edit.question.trim(),
        option_a: edit.option_a.trim(),
        option_b: edit.option_b.trim(),
        option_c: edit.option_c.trim(),
        option_d: edit.option_d.trim(),
        correct_option: edit.correct_option,
      });
    } catch (e: any) {
      errMsg = e?.message ?? t('education.admin_question_save_error');
    } finally {
      updateQuizEdit(idx, { saving: false, error: errMsg });
    }
  }

  async function handleAddQuestion() {
    if (!moduleId) return;
    setAddingQuestion(true);
    const result = await addQuizQuestion(moduleId);
    setAddingQuestion(false);
    if ('error' in result) {
      Alert.alert(t('common.error_title'), result.error);
      return;
    }
    setQuizEdits((prev) => [
      ...prev,
      {
        id: result.id,
        question: '',
        option_a: '',
        option_b: '',
        option_c: '',
        option_d: '',
        correct_option: 'A',
        saving: false,
        error: null,
      },
    ]);
  }

  async function handleDeleteQuestion(qId: string) {
    const err = await deleteQuizQuestion(qId);
    if (err) {
      Alert.alert(t('common.error_title'), err);
      return;
    }
    setQuizEdits((prev) => prev.filter((q) => q.id !== qId));
    setDeleteConfirmId(null);
  }

  const handleQuizPress = () => {
    router.push(`/education/module/${moduleId}/quiz` as any);
  };

  if (loading || error || !result?.module) {
    return (
      <View style={{ flex: 1, backgroundColor: BG }}>
        <ScreenHeader />
        {loading ? (
          <ActivityIndicator color={GOLD} size="large" style={{ marginTop: 64 }} />
        ) : (
          <EmptyState
            icon="school-outline"
            title={t('education.could_not_load_course')}
            action={t('events.retry')}
            onAction={() => { setLoading(true); load(); }}
          />
        )}
      </View>
    );
  }

  const { module } = result;
  const totalModules = result.totalModules ?? 0;
  const moduleNumber = module.order_index + 1;
  const quizHint = !hasVideo
    ? t('education.video_not_available')
    : !canTakeQuiz
      ? t('education.watch_to_unlock')
      : null;

  return (
    <View style={{ flex: 1, backgroundColor: BG }}>
      <ScreenHeader
        title={
          totalModules > 0
            ? t('education.module_badge', { n: moduleNumber, total: totalModules })
            : t('education.module_n', { n: moduleNumber })
        }
      />
      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ ...pageWidth, paddingBottom: 24 }}
      >
        {hasVideo ? (
          <VideoView
            player={player}
            style={{ width: '100%', aspectRatio: 16 / 9, backgroundColor: '#000' }}
            nativeControls
            allowsFullscreen
            contentFit="contain"
          />
        ) : (
          <View
            style={{
              marginHorizontal: GUTTER,
              aspectRatio: 16 / 9,
              borderRadius: 16,
              backgroundColor: colors.surface,
              alignItems: 'center',
              justifyContent: 'center',
              gap: 10,
            }}
          >
            <Ionicons name="videocam-outline" size={36} color={colors.textMuted} />
            <Text style={{ fontFamily: Fonts.bodySemiBold, fontSize: 16, color: colors.textMuted }}>
              {t('education.video_coming_soon')}
            </Text>
          </View>
        )}

        <View style={{ paddingHorizontal: GUTTER, paddingTop: 18 }}>
          <Text
            accessibilityRole="header"
            style={{ fontFamily: Fonts.heading, fontSize: 26, lineHeight: 34, color: colors.textPrimary }}
          >
            {module.title}
          </Text>
          {module.summary ? (
            <Text style={{ fontFamily: Fonts.body, fontSize: 16, lineHeight: 25, color: colors.textSecondary, marginTop: 8 }}>
              {module.summary}
            </Text>
          ) : null}
          {module.key_terms && module.key_terms.length > 0 ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 16 }}>
              {module.key_terms.map((term) => (
                <View
                  key={term}
                  style={{ backgroundColor: colors.surfaceAlt, borderRadius: 99, paddingHorizontal: 12, paddingVertical: 6 }}
                >
                  <Text style={{ fontFamily: Fonts.bodySemiBold, fontSize: 14, color: colors.textSecondary }}>{term}</Text>
                </View>
              ))}
            </View>
          ) : null}
        </View>

        {/* ── ADMIN SECTION — video panel + quiz panel, grouped at bottom ── */}
        {isAdmin && (
          <View
            style={{
              marginHorizontal: 16,
              marginTop: 28,
              borderTopWidth: 1,
              borderTopColor: colors.border,
              paddingTop: 16,
              paddingBottom: 48,
            }}
          >
            {/* ADMIN header */}
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 16 }}>
              <Text style={{ fontFamily: Fonts.bodySemiBold, fontSize: 18, color: colors.textPrimary }}>
                {t('education.admin_panel')}
              </Text>
            </View>

            {/* Video management sub-panel */}
            {!hasVideo ? (
              <>
                <TouchableOpacity
                  onPress={adminUploading ? undefined : handlePickVideo}
                  activeOpacity={adminUploading ? 1 : 0.8}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 8,
                    backgroundColor: colors.surfacePanel,
                    borderWidth: 1,
                    borderColor: colors.borderStrong,
                    borderRadius: 10,
                    paddingVertical: 12,
                    marginBottom: 12,
                    opacity: adminUploading ? 0.6 : 1,
                  }}
                >
                  {adminUploading ? (
                    <>
                      <ActivityIndicator size="small" color={GOLD} />
                      <Text style={{ fontFamily: Fonts.bodySemiBold, fontSize: 15, color: GOLD }}>
                        {t('education.admin_uploading')}
                      </Text>
                    </>
                  ) : (
                    <>
                      <Ionicons name="cloud-upload-outline" size={18} color={GOLD} />
                      <Text style={{ fontFamily: Fonts.bodySemiBold, fontSize: 15, color: GOLD }}>
                        {t('education.admin_upload_video')}
                      </Text>
                    </>
                  )}
                </TouchableOpacity>

                <Text style={{ fontFamily: Fonts.body, fontSize: 13, color: colors.textFaint, textAlign: 'center', marginBottom: 12 }}>
                  {t('education.admin_or')}
                </Text>

                <TextInput
                  value={adminUrlInput}
                  onChangeText={(text) => { setAdminUrlInput(text); setAdminUrlError(null); }}
                  placeholder={t('education.admin_url_placeholder')}
                  placeholderTextColor={colors.textPlaceholder}
                  autoCapitalize="none"
                  autoCorrect={false}
                  keyboardType="url"
                  style={{
                    backgroundColor: colors.surfacePanel,
                    borderWidth: 1,
                    borderColor: adminUrlError ? RED : colors.border,
                    borderRadius: 10,
                    paddingHorizontal: 14,
                    paddingVertical: 10,
                    fontFamily: Fonts.body,
                    fontSize: 15,
                    color: colors.textPrimary,
                    marginBottom: adminUrlError ? 6 : 8,
                  }}
                />

                {!!adminUrlError && (
                  <Text style={{ fontFamily: Fonts.body, fontSize: 13, color: RED, marginBottom: 8 }}>
                    {adminUrlError}
                  </Text>
                )}

                <TouchableOpacity
                  onPress={adminUrlSaving ? undefined : handleSaveUrl}
                  activeOpacity={adminUrlSaving ? 1 : 0.8}
                  style={{
                    backgroundColor: colors.borderSubtle,
                    borderWidth: 1,
                    borderColor: colors.borderStrong,
                    borderRadius: 10,
                    paddingVertical: 10,
                    alignItems: 'center',
                    opacity: adminUrlSaving ? 0.6 : 1,
                  }}
                >
                  <Text style={{ fontFamily: Fonts.bodyBold, fontSize: 15, color: GOLD }}>
                    {adminUrlSaving ? t('education.admin_saving') : t('education.admin_save_url')}
                  </Text>
                </TouchableOpacity>
              </>
            ) : (
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <TouchableOpacity
                  onPress={adminUploading ? undefined : handlePickVideo}
                  activeOpacity={adminUploading ? 1 : 0.8}
                  style={{
                    flex: 1,
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 6,
                    backgroundColor: colors.surfacePanel,
                    borderWidth: 1,
                    borderColor: colors.borderStrong,
                    borderRadius: 10,
                    paddingVertical: 11,
                    opacity: adminUploading ? 0.6 : 1,
                  }}
                >
                  {adminUploading ? (
                    <ActivityIndicator size="small" color={GOLD} />
                  ) : (
                    <Ionicons name="repeat-outline" size={15} color={GOLD} />
                  )}
                  <Text style={{ fontFamily: Fonts.bodySemiBold, fontSize: 14, color: GOLD }}>
                    {adminUploading ? t('education.admin_uploading') : t('education.admin_replace_video')}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={handleRemoveVideo}
                  activeOpacity={0.8}
                  style={{
                    flex: 1,
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 6,
                    backgroundColor: colors.errorSurface,
                    borderWidth: 1,
                    borderColor: colors.errorBorder,
                    borderRadius: 10,
                    paddingVertical: 11,
                  }}
                >
                  <Ionicons name="trash-outline" size={15} color={RED} />
                  <Text style={{ fontFamily: Fonts.bodySemiBold, fontSize: 14, color: RED }}>
                    {t('education.admin_remove_video')}
                  </Text>
                </TouchableOpacity>
              </View>
            )}

            {/* Quiz questions sub-panel */}
            <View style={{ marginTop: 20 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, marginBottom: 16 }}>
                <Text style={{ fontFamily: Fonts.bodySemiBold, fontSize: 16, color: colors.textPrimary, flex: 1 }}>
                  {t('education.admin_quiz_questions')}
                </Text>
                <TouchableOpacity
                  onPress={addingQuestion ? undefined : handleAddQuestion}
                  activeOpacity={0.75}
                  style={{ flexDirection: 'row', alignItems: 'center', gap: 4, opacity: addingQuestion ? 0.6 : 1 }}
                >
                  {addingQuestion ? (
                    <ActivityIndicator size="small" color={GOLD} />
                  ) : (
                    <Ionicons name="add-circle-outline" size={18} color={GOLD} />
                  )}
                  <Text style={{ fontFamily: Fonts.bodySemiBold, fontSize: 13, color: GOLD }}>
                    {t('education.admin_add_question')}
                  </Text>
                </TouchableOpacity>
              </View>

              {quizEdits.length === 0 ? (
                <Text style={{ fontFamily: Fonts.body, fontSize: 15, color: colors.textFaint, textAlign: 'center', paddingVertical: 12 }}>
                  {t('education.admin_no_questions')}
                </Text>
              ) : (
                quizEdits.map((edit, idx) => (
                  <View
                    key={edit.id}
                    style={{
                      backgroundColor: colors.surfaceAlt,
                      borderWidth: 1,
                      borderColor: colors.borderSubtle,
                      borderRadius: 12,
                      padding: 14,
                      marginBottom: 12,
                    }}
                  >
                    <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 8 }}>
                      <Text style={{ fontFamily: Fonts.bodySemiBold, fontSize: 14, color: colors.textMuted, flex: 1 }}>
                        {t('education.admin_question')} {idx + 1}
                      </Text>
                      <TouchableOpacity
                        onPress={() => setDeleteConfirmId(edit.id)}
                        hitSlop={8}
                        activeOpacity={0.5}
                      >
                        <Ionicons name="trash-outline" size={16} color={RED} />
                      </TouchableOpacity>
                    </View>

                    <TextInput
                      value={edit.question}
                      onChangeText={(v) => updateQuizEdit(idx, { question: v, error: null })}
                      multiline
                      placeholder={t('education.admin_question')}
                      placeholderTextColor={colors.textPlaceholder}
                      style={{
                        backgroundColor: BG,
                        borderWidth: 1,
                        borderColor: colors.border,
                        borderRadius: 10,
                        paddingHorizontal: 12,
                        paddingVertical: 8,
                        fontFamily: Fonts.body,
                        fontSize: 15,
                        color: colors.textPrimary,
                        marginBottom: 10,
                        minHeight: 60,
                        textAlignVertical: 'top',
                      }}
                    />

                    {QUIZ_OPT_KEYS.map(({ key, label }) => (
                      <View key={key} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                        <Text style={{ fontFamily: Fonts.bodyBold, fontSize: 14, color: colors.textMuted, width: 20, textAlign: 'center' }}>
                          {label}
                        </Text>
                        <TextInput
                          value={edit[key]}
                          onChangeText={(v) => updateQuizEdit(idx, { [key]: v, error: null } as Partial<QuizQEdit>)}
                          placeholder={`${t('education.admin_option')} ${label}`}
                          placeholderTextColor={colors.textPlaceholder}
                          style={{
                            flex: 1,
                            backgroundColor: BG,
                            borderWidth: 1,
                            borderColor: colors.border,
                            borderRadius: 10,
                            paddingHorizontal: 12,
                            paddingVertical: 8,
                            fontFamily: Fonts.body,
                            fontSize: 15,
                            color: colors.textPrimary,
                          }}
                        />
                      </View>
                    ))}

                    <Text style={{ fontFamily: Fonts.bodySemiBold, fontSize: 12, color: colors.textTertiary, marginBottom: 8, marginTop: 2 }}>
                      {t('education.admin_correct_answer')}
                    </Text>
                    <View style={{ flexDirection: 'row', gap: 8, marginBottom: 10 }}>
                      {QUIZ_OPTIONS.map((opt) => (
                        <TouchableOpacity
                          key={opt}
                          onPress={() => updateQuizEdit(idx, { correct_option: opt, error: null })}
                          activeOpacity={0.75}
                          style={{
                            backgroundColor: edit.correct_option === opt ? colors.border : BG,
                            borderWidth: 1.5,
                            borderColor: edit.correct_option === opt ? GOLD : colors.border,
                            borderRadius: 10,
                            paddingVertical: 8,
                            paddingHorizontal: 14,
                          }}
                        >
                          <Text style={{ fontFamily: Fonts.bodyBold, fontSize: 15, color: edit.correct_option === opt ? GOLD : colors.textTertiary }}>
                            {opt}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </View>

                    {!!edit.error && (
                      <Text style={{ fontFamily: Fonts.body, fontSize: 13, color: RED, marginBottom: 8 }}>
                        {edit.error}
                      </Text>
                    )}

                    <TouchableOpacity
                      onPress={edit.saving ? undefined : () => handleSaveQuestion(idx)}
                      activeOpacity={edit.saving ? 1 : 0.8}
                      style={{
                        backgroundColor: colors.borderSubtle,
                        borderWidth: 1,
                        borderColor: colors.borderStrong,
                        borderRadius: 10,
                        paddingVertical: 10,
                        alignItems: 'center',
                        opacity: edit.saving ? 0.6 : 1,
                      }}
                    >
                      {edit.saving ? (
                        <ActivityIndicator size="small" color={GOLD} />
                      ) : (
                        <Text style={{ fontFamily: Fonts.bodyBold, fontSize: 15, color: GOLD }}>
                          {t('education.admin_save_question')}
                        </Text>
                      )}
                    </TouchableOpacity>
                  </View>
                ))
              )}
            </View>
          </View>
        )}

      </ScrollView>

      <BottomBar>
        {quizHint ? (
          <Text style={{ fontFamily: Fonts.body, fontSize: 14, color: colors.textMuted, textAlign: 'center' }}>{quizHint}</Text>
        ) : null}
        <Button
          label={quizPassed ? t('education.review_quiz') : t('education.take_quiz')}
          onPress={handleQuizPress}
          disabled={!canTakeQuiz}
        />
      </BottomBar>

      <ActionSheet
        visible={!!deleteConfirmId}
        onClose={() => setDeleteConfirmId(null)}
        title={t('education.admin_delete_question_confirm')}
        actions={[
          {
            label: t('education.admin_delete_question'),
            icon: 'trash-outline',
            destructive: true,
            onPress: () => deleteConfirmId && handleDeleteQuestion(deleteConfirmId),
          },
        ]}
      />
    </View>
  );
}
