import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, RefreshControl, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useAuth } from '../../../contexts/AuthContext';
import { supabase } from '../../../lib/supabase';
import { fetchSavedIds, toggleSave } from '../../../lib/saves';
import { deleteEventImageIfOwned } from '../../../lib/upload';
import { EventItem } from '../../../types/database';
import { useColors } from '../../../contexts/ThemeContext';
import { pageWidth } from '../../../constants/layout';
import { ChipRow } from '../../../components/ui/Chips';
import { EmptyState, SectionTitle } from '../../../components/ui/List';
import IconButton from '../../../components/ui/IconButton';
import GlobalHeader from '../../../components/GlobalHeader';
import EventCard from '../../../components/EventCard';
import { useLanguage } from '../../../contexts/LanguageContext';

type FilterType = 'All' | 'This Week' | 'Online' | 'In-Person';
const FILTERS: FilterType[] = ['All', 'This Week', 'Online', 'In-Person'];

function getFilterLabel(filter: FilterType, t: (key: string) => string): string {
  switch (filter) {
    case 'All': return t('events.filter_all');
    case 'This Week': return t('events.filter_this_week');
    case 'Online': return t('home.online');
    case 'In-Person': return t('events.in_person');
  }
}

function splitEvents(all: EventItem[]): { upcoming: EventItem[]; past: EventItem[] } {
  const now = new Date();
  const upcoming = all
    .filter((e) => !e.event_date || new Date(e.event_date) >= now)
    .sort((a, b) => {
      if (!a.event_date) return 1;
      if (!b.event_date) return -1;
      return new Date(a.event_date).getTime() - new Date(b.event_date).getTime();
    });
  const past = all
    .filter((e) => e.event_date && new Date(e.event_date) < now)
    .sort(
      (a, b) => new Date(b.event_date!).getTime() - new Date(a.event_date!).getTime(),
    );
  return { upcoming, past };
}

function applyFilter(upcoming: EventItem[], filter: FilterType): EventItem[] {
  if (filter === 'All') return upcoming;
  if (filter === 'Online') return upcoming.filter((e) => e.is_online === true);
  if (filter === 'In-Person') return upcoming.filter((e) => e.is_online === false);
  if (filter === 'This Week') {
    const weekFromNow = new Date();
    weekFromNow.setDate(weekFromNow.getDate() + 7);
    return upcoming.filter(
      (e) => e.event_date && new Date(e.event_date) <= weekFromNow,
    );
  }
  return upcoming;
}

export default function EventsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user, profile } = useAuth();
  const { t } = useLanguage();
  const colors = useColors();
  const isAdmin = profile?.is_admin === true;

  const [allEvents, setAllEvents] = useState<EventItem[]>([]);
  const [savedEventIds, setSavedEventIds] = useState<Set<string>>(new Set());
  const [activeFilter, setActiveFilter] = useState<FilterType>('All');

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(false);

  const fetchData = useCallback(async () => {
    setError(false);
    try {
      const { data, error: fetchError } = await supabase
        .from('events')
        .select('*')
        .order('event_date', { ascending: true });

      if (fetchError) {
        console.warn('[Events] fetch error:', fetchError.message);
        setError(true);
        return;
      }

      const events = (data ?? []) as EventItem[];
      setAllEvents(events);

      // Bulk fetch saves — no N+1
      if (user?.id && events.length > 0) {
        try {
          const allIds = events.map((e) => e.id);
          const savedSet = await fetchSavedIds('event', allIds, user.id);
          setSavedEventIds(savedSet);
        } catch (e) {
          console.warn('[Events] saves fetch threw:', e);
          setSavedEventIds(new Set());
        }
      } else {
        setSavedEventIds(new Set());
      }
    } catch (e) {
      console.warn('[Events] fetchData threw:', e);
      setError(true);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user?.id]);

  useEffect(() => {
    setLoading(true);
    fetchData();
  }, [fetchData]);

  const handleRefresh = () => {
    setRefreshing(true);
    fetchData();
  };

  // ── Delete event (optimistic remove + rollback) — Batch 49 ──────────────
  const handleDeleteEvent = async (event: EventItem) => {
    // Optimistic remove
    setAllEvents((prev) => prev.filter((e) => e.id !== event.id));
    try {
      const { error } = await supabase.from('events').delete().eq('id', event.id);
      if (error) throw error;
      // Only once the event is gone, so a failed delete keeps its image.
      void deleteEventImageIfOwned(event.image_url);
    } catch (e: unknown) {
      // Rollback — restore event; splitEvents re-sorts by date so position is correct
      setAllEvents((prev) => [...prev, event]);
      Alert.alert(
        t('events.could_not_delete'),
        e instanceof Error ? e.message : t('common.unknown_error'),
      );
    }
  };

  // ── Save toggle (optimistic + rollback) — Batch 46b ─────────────────────
  const handleToggleSaveEvent = async (event: EventItem) => {
    if (!user?.id) return;
    const isCurrentlySaved = savedEventIds.has(event.id);

    setSavedEventIds((prev) => {
      const next = new Set(prev);
      isCurrentlySaved ? next.delete(event.id) : next.add(event.id);
      return next;
    });

    try {
      await toggleSave('event', event.id, user.id, isCurrentlySaved);
    } catch (e: unknown) {
      setSavedEventIds((prev) => {
        const next = new Set(prev);
        isCurrentlySaved ? next.add(event.id) : next.delete(event.id);
        return next;
      });
      Alert.alert(t('events.could_not_save'), e instanceof Error ? e.message : t('common.unknown_error'));
    }
  };

  // ── Derived lists ─────────────────────────────────────────────────────────
  const { upcoming, past } = splitEvents(allEvents);
  const filteredUpcoming = applyFilter(upcoming, activeFilter);

  const header = (
    <GlobalHeader
      title={t('events.title')}
      action={
        isAdmin ? (
          <IconButton icon="add" size={26} color={colors.gold} label={t('drawer.create_event')} onPress={() => router.push('/create-event' as any)} />
        ) : null
      }
    />
  );

  if (!loading && error) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background }}>
        {header}
        <EmptyState
          icon="cloud-offline-outline"
          title={t('events.could_not_load')}
          action={t('events.retry')}
          onAction={() => {
            setLoading(true);
            fetchData();
          }}
        />
      </View>
    );
  }

  const card = (event: EventItem, isPast: boolean) => (
    <EventCard
      key={event.id}
      event={event}
      isPast={isPast}
      isSaved={savedEventIds.has(event.id)}
      onToggleSave={handleToggleSaveEvent}
      onDelete={handleDeleteEvent}
      onPress={(e) => router.push(`/event/${e.id}` as any)}
    />
  );

  const listEmpty = loading ? (
    <ActivityIndicator color={colors.gold} size="large" style={{ marginVertical: 56 }} />
  ) : activeFilter !== 'All' && upcoming.length > 0 ? (
    <EmptyState icon="filter-outline" title={t('events.no_match_filter')} body={t('events.try_different_filter')} />
  ) : (
    <EmptyState icon="calendar-outline" title={t('events.no_events_yet')} body={t('events.check_back_soon')} />
  );

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      {header}
      <FlatList<EventItem>
        data={filteredUpcoming}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => card(item, false)}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={colors.gold} colors={[colors.gold]} />
        }
        ListHeaderComponent={
          <View style={{ paddingTop: 6, paddingBottom: 14 }}>
            <ChipRow<FilterType>
              options={FILTERS.map((f) => ({ value: f, label: getFilterLabel(f, t) }))}
              value={activeFilter}
              onChange={setActiveFilter}
            />
          </View>
        }
        ListFooterComponent={
          past.length > 0 ? (
            <View>
              <SectionTitle title={t('events.past_section')} />
              {past.map((event) => card(event, true))}
            </View>
          ) : null
        }
        ListEmptyComponent={listEmpty}
        contentContainerStyle={{ ...pageWidth, paddingBottom: insets.bottom + 32 }}
        showsVerticalScrollIndicator={false}
      />
    </View>
  );
}
