import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  Pressable,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useAuth } from '../contexts/AuthContext';
import { useBlocks } from '../contexts/BlocksContext';
import { excludeBlocked } from '../lib/moderation';
import { supabase } from '../lib/supabase';
import { getInitials } from '../lib/avatar';
import ScreenHeader from '../components/ui/ScreenHeader';
import { useLanguage } from '../contexts/LanguageContext';
import { EmptyState } from '../components/ui/List';
import PersonRow from '../components/ui/PersonRow';
import { Fonts } from '../constants/fonts';
import { pageWidth } from '../constants/layout';
import { useColors } from '../contexts/ThemeContext';
import LevelBadge from '../components/LevelBadge';

interface LeaderboardRow {
  id: string;
  full_name: string | null;
  username: string | null;
  avatar_url: string | null;
  points: number;
}

function formatCount(n: number): string {
  if (n >= 1000) {
    const formatted = (n / 1000).toFixed(1);
    return formatted.endsWith('.0') ? formatted.slice(0, -2) + 'k' : formatted + 'k';
  }
  return n.toString();
}

// Gold, silver and bronze that stay visible on both themes.
const TROPHY_COLORS = ['#D9A62E', '#9AA0A6', '#C07A3E'];

export default function LeaderboardScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user } = useAuth();
  const colors = useColors();
  const { t } = useLanguage();
  const { blockedIds, blockedKey, loaded: blocksLoaded } = useBlocks();

  const [rows, setRows] = useState<LeaderboardRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const fetchLeaderboard = useCallback(async () => {
    if (!blocksLoaded) return;
    setLoading(true);
    setError(false);
    try {
      const { data, error: fetchError } = await excludeBlocked(
        supabase.from('profiles').select('id, full_name, username, avatar_url, points'),
        'id',
        blockedIds,
      )
        .order('points', { ascending: false })
        .limit(100);

      if (fetchError) {
        console.warn('[Leaderboard] fetch error:', fetchError.message);
        setError(true);
        return;
      }

      setRows(
        (data ?? []).map((row: any) => ({
          id: row.id,
          full_name: row.full_name ?? null,
          username: row.username ?? null,
          avatar_url: row.avatar_url ?? null,
          points: row.points ?? 0,
        })),
      );
    } catch (e) {
      console.warn('[Leaderboard] fetch threw:', e);
      setError(true);
    } finally {
      setLoading(false);
    }
  }, [blocksLoaded, blockedKey]);

  const visibleRows = useMemo(
    () => (blockedIds.size > 0 ? rows.filter((r) => !blockedIds.has(r.id)) : rows),
    [rows, blockedIds],
  );

  useEffect(() => {
    fetchLeaderboard();
  }, [fetchLeaderboard]);

  if (!loading && error) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background }}>
        <ScreenHeader title={t('leaderboard.title')} />
        <EmptyState
          icon="cloud-offline-outline"
          title={t('leaderboard.could_not_load')}
          action={t('events.retry')}
          onAction={fetchLeaderboard}
        />
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScreenHeader title={t('leaderboard.title')} subtitle={t('leaderboard.subtitle')} />

      {loading ? (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <ActivityIndicator color={colors.gold} size="large" />
        </View>
      ) : (
        <FlatList<LeaderboardRow>
          data={visibleRows}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ ...pageWidth, paddingHorizontal: 8, paddingTop: 8, paddingBottom: insets.bottom + 24 }}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={<EmptyState icon="trophy-outline" title={t('leaderboard.empty')} />}
          renderItem={({ item: row, index }) => (
            <PersonRow
              name={row.full_name ?? (row.username ? `@${row.username}` : t('profile.legacy_member_fallback'))}
              avatarUrl={row.avatar_url}
              highlighted={row.id === user?.id}
              onPress={() => router.push(`/profile?id=${row.id}` as any)}
              left={
                <View style={{ width: 30, alignItems: 'center' }}>
                  {index < 3 ? (
                    <Ionicons name="trophy" size={20} color={TROPHY_COLORS[index]} />
                  ) : (
                    <Text style={{ fontFamily: Fonts.bodySemiBold, fontSize: 16, color: colors.textMuted }}>{index + 1}</Text>
                  )}
                </View>
              }
              detail={
                <View style={{ alignSelf: 'flex-start' }}>
                  <LevelBadge points={row.points} size="small" />
                </View>
              }
              right={
                <Text style={{ fontFamily: Fonts.bodySemiBold, fontSize: 16, color: colors.textPrimary }}>
                  {formatCount(row.points)}
                  <Text style={{ fontFamily: Fonts.body, fontSize: 13, color: colors.textMuted }}> {t('leaderboard.points_short')}</Text>
                </Text>
              }
            />
          )}
        />
      )}
    </View>
  );
}
