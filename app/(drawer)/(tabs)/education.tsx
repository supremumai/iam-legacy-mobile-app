import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Image, ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../../contexts/AuthContext';
import { useLanguage } from '../../../contexts/LanguageContext';
import { useIsAdmin } from '../../../hooks/useIsAdmin';
import { useEducationPreview } from '../../../contexts/EducationPreviewContext';
import {
  fetchTracks,
  fetchContinueLearning,
  EduTrack,
  ContinueLearningResult,
} from '../../../lib/education';
import { fetchDeals, fetchCompletedPlays, SimDeal } from '../../../lib/simulator';
import { Fonts } from '../../../constants/fonts';
import { useColors } from '../../../contexts/ThemeContext';
import { GUTTER, pageWidth } from '../../../constants/layout';
import Button from '../../../components/ui/Button';
import { Segmented } from '../../../components/ui/Chips';
import IconButton from '../../../components/ui/IconButton';
import { EmptyState, SectionTitle } from '../../../components/ui/List';
import GlobalHeader from '../../../components/GlobalHeader';
import TrackCard from '../../../components/education/TrackCard';
import ContinueLearningCard from '../../../components/education/ContinueLearningCard';

export default function EducationScreen() {
  const { t } = useLanguage();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const isAdmin = useIsAdmin();
  const { previewAsMember } = useEducationPreview();
  const colors = useColors();

  const { view } = useLocalSearchParams<{ view?: string }>();
  const [activeTab, setActiveTab] = useState<'courses' | 'simulator'>(view === 'simulator' ? 'simulator' : 'courses');
  const [tracks, setTracks] = useState<EduTrack[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [continueLearning, setContinueLearning] = useState<ContinueLearningResult | null>(null);
  const [deals, setDeals] = useState<SimDeal[]>([]);
  const [hasCompletedPlay, setHasCompletedPlay] = useState(false);

  // Coming back from a finished deal opens the simulator list again.
  useEffect(() => {
    if (view === 'simulator') setActiveTab('simulator');
  }, [view]);

  const showAdminContent = isAdmin && !previewAsMember;

  const load = useCallback(async () => {
    setError(false);
    try {
      const data = await fetchTracks(user?.id, { includeUnpublished: showAdminContent });
      setTracks(data);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, [user?.id, showAdminContent]);

  useEffect(() => {
    setLoading(true);
    load();
  }, [load]);

  // On focus, so it moves on after a lesson or quiz.
  useFocusEffect(
    useCallback(() => {
      fetchContinueLearning(user?.id ?? null).then(setContinueLearning);
    }, [user?.id]),
  );

  useEffect(() => {
    fetchDeals({ includeUnpublished: showAdminContent })
      .then(setDeals)
      .catch((e) => console.warn('[Education] fetchDeals failed:', e?.message ?? e));
  }, [showAdminContent]);

  useEffect(() => {
    if (!user?.id) return;
    fetchCompletedPlays(user.id)
      .then((plays) => setHasCompletedPlay(plays.length > 0))
      .catch(() => {});
  }, [user?.id]);

  const handleTrackPress = (track: EduTrack) => {
    if (track.courses.length === 1) {
      router.push(`/education/course/${track.courses[0].id}` as any);
    } else {
      // Multiple courses per track — future: show course list.
      // For now navigate to the first course as a fallback.
      if (track.courses[0]) {
        router.push(`/education/course/${track.courses[0].id}` as any);
      }
    }
  };

  const isCourses = activeTab === 'courses';
  const header = (
    <GlobalHeader
      title={t('education.title')}
      action={
        showAdminContent ? (
          <IconButton
            icon="add"
            size={26}
            color={colors.gold}
            label={isCourses ? t('education.admin_new_track') : t('simulator.admin_new_deal')}
            onPress={() => router.push((isCourses ? '/education/admin/track-form' : '/simulator/admin/deal-form') as any)}
          />
        ) : null
      }
    />
  );

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      {header}
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ ...pageWidth, paddingBottom: insets.bottom + 32 }}>
        <View style={{ paddingHorizontal: GUTTER, paddingTop: 6 }}>
          <Segmented
            options={[
              { value: 'courses', label: t('education.tab_courses') },
              { value: 'simulator', label: t('education.tab_simulator') },
            ]}
            value={activeTab}
            onChange={setActiveTab}
          />
        </View>

        {isCourses ? (
          <>
            {continueLearning ? (
              <>
                <SectionTitle title={t('education.continue_learning')} />
                <ContinueLearningCard item={continueLearning} />
              </>
            ) : null}

            <SectionTitle title={t('education.lms_subtitle')} />
            {loading ? (
              <ActivityIndicator color={colors.gold} size="large" style={{ marginVertical: 48 }} />
            ) : error ? (
              <EmptyState
                icon="cloud-offline-outline"
                title={t('education.could_not_load')}
                action={t('events.retry')}
                onAction={() => {
                  setLoading(true);
                  load();
                }}
              />
            ) : tracks.length === 0 ? (
              <EmptyState icon="book-outline" title={t('education.no_tracks_yet')} />
            ) : (
              tracks.map((track) => (
                <TrackCard
                  key={track.id}
                  track={track}
                  onPress={() => handleTrackPress(track)}
                  isDraft={showAdminContent && !track.is_published}
                  onEdit={showAdminContent ? () => router.push(`/education/admin/track-form?id=${track.id}` as any) : undefined}
                />
              ))
            )}
          </>
        ) : (
          <>
            <Text
              style={{
                fontFamily: Fonts.body,
                fontSize: 15,
                lineHeight: 22,
                color: colors.textMuted,
                paddingHorizontal: GUTTER,
                marginTop: 16,
                marginBottom: 14,
              }}
            >
              {t('simulator.section_subtitle')}
            </Text>

            {hasCompletedPlay ? (
              <TouchableOpacity
                onPress={() => router.push('/simulator/portfolio' as any)}
                activeOpacity={0.75}
                accessibilityRole="button"
                style={{
                  marginHorizontal: GUTTER,
                  marginBottom: 12,
                  padding: 14,
                  gap: 14,
                  borderRadius: 16,
                  backgroundColor: colors.surface,
                  flexDirection: 'row',
                  alignItems: 'center',
                }}
              >
                <View
                  style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: colors.surfaceAlt, alignItems: 'center', justifyContent: 'center' }}
                >
                  <Ionicons name="briefcase-outline" size={23} color={colors.gold} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontFamily: Fonts.bodySemiBold, fontSize: 16, color: colors.textPrimary }}>
                    {t('simulator.portfolio_title')}
                  </Text>
                  <Text numberOfLines={1} style={{ fontFamily: Fonts.body, fontSize: 14, lineHeight: 20, color: colors.textMuted }}>
                    {t('simulator.portfolio_stat_played')} · {t('simulator.portfolio_stat_accuracy')}
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={colors.textFaint} />
              </TouchableOpacity>
            ) : null}

            {deals.map((deal) => (
              <View
                key={deal.id}
                style={{ marginHorizontal: GUTTER, marginBottom: 12, borderRadius: 16, overflow: 'hidden', backgroundColor: colors.surface }}
              >
                <TouchableOpacity onPress={() => router.push(`/simulator/${deal.id}` as any)} activeOpacity={0.8} accessibilityRole="button">
                  {deal.image_url ? (
                    <Image source={{ uri: deal.image_url }} style={{ width: '100%', aspectRatio: 2.2 }} resizeMode="cover" />
                  ) : (
                    <View style={{ width: '100%', height: 96, backgroundColor: colors.surfaceAlt, alignItems: 'center', justifyContent: 'center' }}>
                      <Ionicons name="business-outline" size={34} color={colors.gold} />
                    </View>
                  )}
                  <View style={{ paddingHorizontal: 14, paddingTop: 12 }}>
                    <Text numberOfLines={2} style={{ fontFamily: Fonts.bodySemiBold, fontSize: 17, lineHeight: 23, color: colors.textPrimary }}>
                      {deal.title}
                    </Text>
                    <Text numberOfLines={1} style={{ fontFamily: Fonts.body, fontSize: 14, lineHeight: 20, color: colors.textMuted }}>
                      {deal.address}
                    </Text>
                  </View>
                </TouchableOpacity>
                <View style={{ flexDirection: 'row', alignItems: 'center', paddingLeft: 14, paddingRight: 14, paddingTop: 6, paddingBottom: 12, gap: 10 }}>
                  <Text style={{ fontFamily: Fonts.bodyBold, fontSize: 17, color: colors.gold }}>${deal.price.toLocaleString()}</Text>
                  {showAdminContent && !deal.is_published ? (
                    <Text style={{ fontFamily: Fonts.bodySemiBold, fontSize: 13, color: colors.warning }}>{t('simulator.draft_badge')}</Text>
                  ) : null}
                  <View style={{ flex: 1 }} />
                  {showAdminContent ? (
                    <IconButton
                      icon="pencil-outline"
                      size={19}
                      color={colors.textMuted}
                      label={t('simulator.admin_form_title_edit')}
                      onPress={() => router.push(`/simulator/admin/deal-form?id=${deal.id}` as any)}
                    />
                  ) : null}
                  <Button compact label={t('simulator.play_button')} onPress={() => router.push(`/simulator/${deal.id}` as any)} />
                </View>
              </View>
            ))}

            {deals.length === 0 ? (
              <EmptyState
                icon="business-outline"
                title={showAdminContent ? t('simulator.no_deals_yet') : t('simulator.no_deals_member')}
              />
            ) : null}
          </>
        )}
      </ScrollView>
    </View>
  );
}
