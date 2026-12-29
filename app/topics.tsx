import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Pressable,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';
import { Topic } from '../types/database';
import ScreenHeader from '../components/ui/ScreenHeader';
import { useLanguage } from '../contexts/LanguageContext';
import { EmptyState } from '../components/ui/List';
import Button from '../components/ui/Button';
import { Fonts } from '../constants/fonts';
import { GUTTER, pageWidth } from '../constants/layout';
import { useColors } from '../contexts/ThemeContext';

function formatCount(n: number): string {
  if (n >= 1000) {
    const formatted = (n / 1000).toFixed(1);
    return formatted.endsWith('.0') ? formatted.slice(0, -2) + 'k' : formatted + 'k';
  }
  return n.toString();
}

export default function TopicsScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user, profile, refreshProfile } = useAuth();
  const colors = useColors();
  const { t } = useLanguage();

  const [topics, setTopics] = useState<Topic[]>([]);
  // Map of topic_id -> member count (all profiles, not just current user)
  const [memberCounts, setMemberCounts] = useState<Map<string, number>>(new Map());
  // Set of topic IDs the current user has joined (optimistically updated)
  const [joinedIds, setJoinedIds] = useState<Set<string>>(new Set());
  // Set of topic IDs currently mid-flight (disable button only for that card)
  const [submittingIds, setSubmittingIds] = useState<Set<string>>(new Set());

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  // Derive initial joined set from auth context (no extra query)
  const initialJoinedRef = useRef(false);
  useEffect(() => {
    if (initialJoinedRef.current) return;
    initialJoinedRef.current = true;
    const ids = new Set<string>((profile?.topics ?? []).map((t) => t.id));
    setJoinedIds(ids);
  }, [profile]);

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError(false);

    let fetchedTopics: Topic[] = [];
    let counts = new Map<string, number>();

    // Both queries run concurrently
    try {
      const [topicsResult, memberResult] = await Promise.all([
        supabase
          .from('topics')
          .select('id, slug, name, description, icon, sort_order')
          .order('sort_order', { ascending: true }),
        supabase.from('profile_topics').select('topic_id'),
      ]);

      if (topicsResult.error) {
        console.warn('[Topics] topics fetch error:', topicsResult.error.message);
      } else {
        fetchedTopics = (topicsResult.data ?? []) as Topic[];
      }

      if (memberResult.error) {
        console.warn('[Topics] member count fetch error:', memberResult.error.message);
      } else {
        // Single pass: reduce all profile_topics rows into a count map
        const rows = memberResult.data ?? [];
        for (const row of rows) {
          const tid = (row as any).topic_id as string;
          counts.set(tid, (counts.get(tid) ?? 0) + 1);
        }
      }
    } catch (e) {
      console.warn('[Topics] fetch threw:', e);
      setError(true);
      setLoading(false);
      return;
    }

    setTopics(fetchedTopics);
    setMemberCounts(counts);

    if (fetchedTopics.length === 0 && !error) {
      // Not an error — genuinely zero topics
    }

    setLoading(false);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleToggle = useCallback(
    async (topic: Topic) => {
      if (!user) return;

      const isJoined = joinedIds.has(topic.id);

      // Mark in-flight
      setSubmittingIds((prev) => {
        const next = new Set(prev);
        next.add(topic.id);
        return next;
      });

      if (isJoined) {
        // Optimistic leave
        setJoinedIds((prev) => {
          const next = new Set(prev);
          next.delete(topic.id);
          return next;
        });
        setMemberCounts((prev) => {
          const next = new Map(prev);
          next.set(topic.id, Math.max(0, (next.get(topic.id) ?? 1) - 1));
          return next;
        });

        const { error: leaveError } = await supabase
          .from('profile_topics')
          .delete()
          .eq('profile_id', user.id)
          .eq('topic_id', topic.id);

        if (leaveError) {
          // Revert
          setJoinedIds((prev) => {
            const next = new Set(prev);
            next.add(topic.id);
            return next;
          });
          setMemberCounts((prev) => {
            const next = new Map(prev);
            next.set(topic.id, (next.get(topic.id) ?? 0) + 1);
            return next;
          });
          Alert.alert(t('topics.could_not_leave'), leaveError.message);
        } else {
          refreshProfile();
        }
      } else {
        // Optimistic join
        setJoinedIds((prev) => {
          const next = new Set(prev);
          next.add(topic.id);
          return next;
        });
        setMemberCounts((prev) => {
          const next = new Map(prev);
          next.set(topic.id, (next.get(topic.id) ?? 0) + 1);
          return next;
        });

        const { error: joinError } = await supabase
          .from('profile_topics')
          .insert({ profile_id: user.id, topic_id: topic.id });

        if (joinError) {
          // Revert
          setJoinedIds((prev) => {
            const next = new Set(prev);
            next.delete(topic.id);
            return next;
          });
          setMemberCounts((prev) => {
            const next = new Map(prev);
            next.set(topic.id, Math.max(0, (next.get(topic.id) ?? 1) - 1));
            return next;
          });
          Alert.alert(t('topics.could_not_join'), joinError.message);
        } else {
          refreshProfile();
        }
      }

      // Clear in-flight
      setSubmittingIds((prev) => {
        const next = new Set(prev);
        next.delete(topic.id);
        return next;
      });
    },
    [user, joinedIds, refreshProfile],
  );

  if (!loading && error) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background }}>
        <ScreenHeader title={t('topics.title')} />
        <EmptyState
          icon="cloud-offline-outline"
          title={t('topics.could_not_load')}
          action={t('events.retry')}
          onAction={fetchData}
        />
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScreenHeader title={t('topics.title')} subtitle={t('topics.subtitle')} />

      {loading ? (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <ActivityIndicator color={colors.gold} size="large" />
        </View>
      ) : (
        <FlatList<Topic>
          data={topics}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ ...pageWidth, paddingHorizontal: GUTTER, paddingTop: 8, paddingBottom: insets.bottom + 24 }}
          showsVerticalScrollIndicator={false}
          ItemSeparatorComponent={() => <View style={{ height: 1, marginLeft: 56, backgroundColor: colors.borderSubtle }} />}
          ListEmptyComponent={<EmptyState icon="pricetags-outline" title={t('topics.empty')} />}
          renderItem={({ item: topic }) => {
            const isJoined = joinedIds.has(topic.id);
            const count = memberCounts.get(topic.id) ?? 0;
            return (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 }}>
                <View
                  style={{
                    width: 44,
                    height: 44,
                    borderRadius: 12,
                    backgroundColor: colors.surfaceAlt,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Ionicons name={(topic.icon ?? 'pricetag-outline') as any} size={20} color={colors.gold} />
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={{ fontFamily: Fonts.bodySemiBold, fontSize: 16, color: colors.textPrimary }}>{topic.name}</Text>
                  {topic.description ? (
                    <Text numberOfLines={2} style={{ fontFamily: Fonts.body, fontSize: 14, lineHeight: 20, color: colors.textSecondary }}>
                      {topic.description}
                    </Text>
                  ) : null}
                  <Text style={{ fontFamily: Fonts.body, fontSize: 13, color: colors.textMuted }}>
                    {count === 1 ? t('topics.one_member') : t('topics.count_members', { count: formatCount(count) })}
                  </Text>
                </View>
                <Button
                  compact
                  label={isJoined ? t('topics.joined') : t('topics.join')}
                  variant={isJoined ? 'secondary' : 'primary'}
                  disabled={submittingIds.has(topic.id)}
                  onPress={() => handleToggle(topic)}
                />
              </View>
            );
          }}
        />
      )}
    </View>
  );
}
