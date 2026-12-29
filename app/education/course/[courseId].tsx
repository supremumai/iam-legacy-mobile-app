import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Image, Pressable, ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../../contexts/AuthContext';
import { useLanguage } from '../../../contexts/LanguageContext';
import { useAdminInEducation } from '../../../hooks/useAdminInEducation';
import {
  fetchCourseDetail,
  getTrackIcon,
  swapModuleOrder,
  CourseDetailResult,
  EduModule,
} from '../../../lib/education';
import { Fonts } from '../../../constants/fonts';
import { useColors } from '../../../contexts/ThemeContext';
import ModuleRow from '../../../components/education/ModuleRow';
import type { ModuleStatus } from '../../../components/education/ModuleRow';

function difficultyLabel(difficulty: string | null, t: (k: string) => string): string {
  switch (difficulty?.toLowerCase()) {
    case 'beginner': return t('education.difficulty_beginner');
    case 'intermediate': return t('education.difficulty_intermediate');
    case 'advanced': return t('education.difficulty_advanced');
    default: return difficulty ?? '';
  }
}

function getModuleStatus(
  modules: EduModule[],
  index: number,
  progressMap: Record<string, import('../../../lib/education').EduUserProgress>,
  isAdmin?: boolean,
): ModuleStatus {
  const mod = modules[index];
  if (progressMap[mod.id]?.quiz_passed === true) return 'completed';
  if (isAdmin) return 'unlocked';
  if (index === 0) return 'unlocked';
  if (progressMap[modules[index - 1].id]?.quiz_passed === true) return 'unlocked';
  return 'locked';
}

export default function CourseDetailScreen() {
  const { courseId } = useLocalSearchParams<{ courseId: string }>();
  const { user } = useAuth();
  const { t } = useLanguage();
  const router = useRouter();
  const isAdmin = useAdminInEducation();
  const colors = useColors();

  const [result, setResult] = useState<CourseDetailResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const load = useCallback(async () => {
    if (!courseId) return;
    setError(false);
    try {
      const data = await fetchCourseDetail(courseId, user?.id ?? null, { includeUnpublished: isAdmin });
      setResult(data);
      if (!data.course) setError(true);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, [courseId, user?.id, isAdmin]);

  const handleReorder = useCallback(async (i: number, direction: 'up' | 'down') => {
    if (!result) return;
    const mods = result.modules;
    const j = direction === 'up' ? i - 1 : i + 1;
    if (j < 0 || j >= mods.length) return;
    const a = mods[i];
    const b = mods[j];
    await swapModuleOrder(a.id, a.order_index, b.id, b.order_index);
    setLoading(true);
    load();
  }, [result, load]);

  useEffect(() => {
    setLoading(true);
    load();
  }, [load]);

  const handleModulePress = (moduleId: string) => {
    router.push(`/education/module/${moduleId}` as any);
  };

  const handleStartOrContinue = () => {
    if (!result?.modules?.length) return;
    // The next module still to pass; once everything is passed, back to the start.
    const next =
      result.modules.find(
        (_, i) => getModuleStatus(result.modules, i, result.progressMap, isAdmin) === 'unlocked',
      ) ?? result.modules[0];
    handleModulePress(next.id);
  };

  if (loading) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator color={colors.gold} size="large" />
      </View>
    );
  }

  if (error || !result?.course) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background }}>
        <TouchableOpacity
          onPress={() => router.back()}
          activeOpacity={0.7}
          style={{ paddingHorizontal: 20, paddingTop: 56, paddingBottom: 16 }}
        >
          <Ionicons name="arrow-back" size={24} color={colors.gold} />
        </TouchableOpacity>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 32 }}>
          <Text
            style={{
              fontFamily: Fonts.bodySemiBold,
              fontSize: 16,
              color: colors.textPrimary,
              marginBottom: 16,
              textAlign: 'center',
            }}
          >
            {t('education.could_not_load_course')}
          </Text>
          <Pressable
            onPress={() => { setLoading(true); load(); }}
            style={{ backgroundColor: colors.gold, borderRadius: 8, paddingHorizontal: 24, paddingVertical: 10 }}
          >
            <Text style={{ fontFamily: Fonts.bodyBold, fontSize: 14, color: colors.background }}>
              {t('events.retry')}
            </Text>
          </Pressable>
        </View>
      </View>
    );
  }

  const { course, modules, progressMap, enrollment, trackTitle } = result;
  const progressPct = enrollment?.progress_percent ?? 0;
  const hasStarted = progressPct > 0;
  const modulesDone = Object.values(progressMap).filter((p) => p.quiz_passed).length;
  const barWidth = `${Math.min(Math.max(progressPct, 0), 100)}%` as const;
  const trackIcon = getTrackIcon(trackTitle ?? '');

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView showsVerticalScrollIndicator={false}>
        {/* Back button */}
        <TouchableOpacity
          onPress={() => router.back()}
          activeOpacity={0.7}
          style={{ paddingHorizontal: 20, paddingTop: 56, paddingBottom: 8 }}
        >
          <Ionicons name="arrow-back" size={24} color={colors.gold} />
        </TouchableOpacity>

        {/* Thumbnail hero — full-width above the card, ~100 tall */}
        {!!course.thumbnail_url && (
          <View style={{ marginHorizontal: 20, marginBottom: 12, borderRadius: 12, overflow: 'hidden', height: 100 }}>
            <Image
              source={{ uri: course.thumbnail_url }}
              style={{ width: '100%', height: 100 }}
              resizeMode="cover"
            />
            <View
              style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: 36, backgroundColor: 'rgba(0,0,0,0.35)' }}
              pointerEvents="none"
            />
          </View>
        )}

        {/* Hero card */}
        <View
          style={{
            marginHorizontal: 20,
            marginBottom: 24,
            borderRadius: 16,
            borderWidth: 0.5,
            borderColor: colors.border,
            backgroundColor: colors.surface,
            padding: 20,
          }}
        >
          {/* Top row: track icon + difficulty badge / course title */}
          <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 14, marginBottom: 16 }}>
            <View
              style={{
                width: 48,
                height: 48,
                borderRadius: 12,
                backgroundColor: colors.borderSubtle,
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <Ionicons name={trackIcon as any} size={24} color={colors.gold} />
            </View>

            {isAdmin && (
              <TouchableOpacity
                onPress={() => router.push(`/education/admin/course-form?id=${course.id}` as any)}
                activeOpacity={0.7}
                hitSlop={10}
                accessibilityLabel={t('education.admin_edit_course')}
                style={{ position: 'absolute', top: 0, right: 0, zIndex: 1 }}
              >
                <Ionicons name="create-outline" size={20} color={colors.gold} />
              </TouchableOpacity>
            )}

            <View style={{ flex: 1, paddingRight: isAdmin ? 28 : 0 }}>
              {!!course.difficulty && (
                <View
                  style={{
                    alignSelf: 'flex-start',
                    backgroundColor: colors.borderSubtle,
                    borderRadius: 99,
                    paddingHorizontal: 10,
                    paddingVertical: 3,
                    marginBottom: 6,
                  }}
                >
                  <Text style={{ fontFamily: Fonts.bodySemiBold, fontSize: 11, color: colors.gold }}>
                    {difficultyLabel(course.difficulty, t)}
                  </Text>
                </View>
              )}
              <Text
                style={{
                  fontFamily: Fonts.heading,
                  fontSize: 20,
                  color: colors.textPrimary,
                  lineHeight: 26,
                }}
                numberOfLines={3}
              >
                {course.title}
              </Text>
            </View>
          </View>

          {/* Description */}
          {!!course.description && (
            <Text
              style={{
                fontFamily: Fonts.body,
                fontSize: 14,
                color: colors.textMuted,
                lineHeight: 20,
                marginBottom: 16,
              }}
            >
              {course.description}
            </Text>
          )}

          {/* Progress bar */}
          <View
            style={{
              height: 5,
              borderRadius: 3,
              backgroundColor: colors.whiteOverlay10,
              marginBottom: 8,
              overflow: 'hidden',
            }}
          >
            {progressPct > 0 && (
              <View
                style={{
                  height: '100%',
                  width: barWidth,
                  borderRadius: 3,
                  backgroundColor: colors.gold,
                }}
              />
            )}
          </View>

          {/* Progress count */}
          <Text
            style={{
              fontFamily: Fonts.body,
              fontSize: 12,
              color: colors.textTertiary,
              marginBottom: 16,
            }}
          >
            {t('education.course_modules_complete', { done: modulesDone, total: modules.length })}
          </Text>

          {/* Start / Continue button */}
          <TouchableOpacity
            onPress={handleStartOrContinue}
            activeOpacity={0.8}
            style={{
              backgroundColor: colors.gold,
              borderRadius: 10,
              paddingVertical: 14,
              alignItems: 'center',
            }}
          >
            <Text style={{ fontFamily: Fonts.bodyBold, fontSize: 15, color: colors.background }}>
              {hasStarted ? t('education.continue_course') : t('education.start_course')}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Module timeline list */}
        <View style={{ paddingBottom: 48 }}>
          {modules.map((mod, i) => {
            const status = getModuleStatus(modules, i, progressMap, isAdmin);
            return (
              <ModuleRow
                key={mod.id}
                module={mod}
                status={status}
                index={i}
                total={modules.length}
                onPress={() => handleModulePress(mod.id)}
                isDraft={isAdmin && !mod.is_published}
                onEdit={isAdmin ? () => router.push(`/education/admin/module-form?id=${mod.id}` as any) : undefined}
                onMoveUp={isAdmin ? () => handleReorder(i, 'up') : undefined}
                onMoveDown={isAdmin ? () => handleReorder(i, 'down') : undefined}
                isFirstModule={i === 0}
                isLastModule={i === modules.length - 1}
              />
            );
          })}

          {isAdmin && (
            <TouchableOpacity
              onPress={() => router.push(`/education/admin/module-form?course_id=${courseId}` as any)}
              activeOpacity={0.75}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 8,
                paddingHorizontal: 20,
                paddingVertical: 14,
                marginTop: 4,
              }}
            >
              <Ionicons name="add-circle-outline" size={20} color={colors.gold} />
              <Text style={{ fontFamily: Fonts.bodySemiBold, fontSize: 14, color: colors.gold }}>
                {t('education.admin_new_module')}
              </Text>
            </TouchableOpacity>
          )}
        </View>
      </ScrollView>
    </View>
  );
}
