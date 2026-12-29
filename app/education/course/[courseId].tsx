import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Image, ScrollView, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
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
import BottomBar from '../../../components/ui/BottomBar';
import Button from '../../../components/ui/Button';
import IconButton from '../../../components/ui/IconButton';
import { EmptyState } from '../../../components/ui/List';
import ScreenHeader from '../../../components/ui/ScreenHeader';
import { GUTTER, pageWidth } from '../../../constants/layout';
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

  if (loading || error || !result?.course) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background }}>
        <ScreenHeader />
        {loading ? (
          <ActivityIndicator color={colors.gold} size="large" style={{ marginTop: 64 }} />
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

  const { course, modules, progressMap, enrollment, trackTitle } = result;
  const progressPct = Math.min(Math.max(enrollment?.progress_percent ?? 0, 0), 100);
  const modulesDone = Object.values(progressMap).filter((p) => p.quiz_passed).length;

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScreenHeader
        title={trackTitle ?? undefined}
        right={
          isAdmin ? (
            <IconButton
              icon="create-outline"
              label={t('education.admin_edit_course')}
              onPress={() => router.push(`/education/admin/course-form?id=${course.id}` as any)}
              filled
            />
          ) : null
        }
      />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ ...pageWidth, paddingBottom: 24 }}>
        <View style={{ paddingHorizontal: GUTTER, paddingTop: 4 }}>
          {course.thumbnail_url ? (
            <Image
              source={{ uri: course.thumbnail_url }}
              style={{ width: '100%', aspectRatio: 2.2, borderRadius: 16, marginBottom: 18, backgroundColor: colors.surface }}
              resizeMode="cover"
            />
          ) : null}
          <Text
            accessibilityRole="header"
            style={{ fontFamily: Fonts.heading, fontSize: 26, lineHeight: 34, color: colors.textPrimary }}
          >
            {course.title}
          </Text>
          <Text style={{ fontFamily: Fonts.body, fontSize: 14, color: colors.textMuted, marginTop: 4 }}>
            {[
              course.difficulty ? difficultyLabel(course.difficulty, t) : null,
              t('education.course_modules_complete', { done: modulesDone, total: modules.length }),
            ]
              .filter(Boolean)
              .join(' · ')}
          </Text>
          <View style={{ height: 6, borderRadius: 3, backgroundColor: colors.surfaceAlt, marginTop: 12, overflow: 'hidden' }}>
            <View style={{ height: '100%', width: `${progressPct}%`, backgroundColor: colors.gold }} />
          </View>
          {course.description ? (
            <Text style={{ fontFamily: Fonts.body, fontSize: 16, lineHeight: 24, color: colors.textSecondary, marginTop: 16 }}>
              {course.description}
            </Text>
          ) : null}
        </View>

        <View style={{ marginTop: 20 }}>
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
        </View>
        {isAdmin ? (
          <Button
            label={t('education.admin_new_module')}
            icon="add"
            variant="secondary"
            onPress={() => router.push(`/education/admin/module-form?course_id=${courseId}` as any)}
            style={{ marginHorizontal: GUTTER, marginTop: 8 }}
          />
        ) : null}
      </ScrollView>
      {modules.length > 0 ? (
        <BottomBar>
          <Button
            label={progressPct > 0 ? t('education.continue_course') : t('education.start_course')}
            onPress={handleStartOrContinue}
          />
        </BottomBar>
      ) : null}
    </View>
  );
}
