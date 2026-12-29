import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  Pressable,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useAuth } from '../contexts/AuthContext';
import { useBlocks } from '../contexts/BlocksContext';
import { excludeBlocked } from '../lib/moderation';
import { useLanguage } from '../contexts/LanguageContext';
import { useIsAdmin } from '../hooks/useIsAdmin';
import { supabase } from '../lib/supabase';
import { getInitials } from '../lib/avatar';
import { MemberListItem } from '../types/database';
import ScreenHeader from '../components/ui/ScreenHeader';
import { EmptyState } from '../components/ui/List';
import PersonRow from '../components/ui/PersonRow';
import SearchField from '../components/ui/SearchField';
import { Fonts } from '../constants/fonts';
import { GUTTER, pageWidth } from '../constants/layout';
import { useColors } from '../contexts/ThemeContext';

export default function MembersScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user } = useAuth();
  const isAdmin = useIsAdmin();
  const { t } = useLanguage();
  const colors = useColors();
  const { blockedIds, blockedKey, loaded: blocksLoaded } = useBlocks();

  const [members, setMembers] = useState<MemberListItem[]>([]);
  // Separate map for optimistic admin-status updates, keyed by profile id.
  const [adminMap, setAdminMap] = useState<Map<string, boolean>>(new Map());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [searchText, setSearchText] = useState('');

  const fetchMembers = useCallback(async () => {
    if (!blocksLoaded) return;
    setLoading(true);
    setError(false);
    try {
      const { data, error: fetchError } = await excludeBlocked(
        supabase
          .from('profiles')
          .select('id, full_name, username, role, location, avatar_url, is_admin'),
        'id',
        blockedIds,
      )
        .order('created_at', { ascending: true })
        .limit(200);

      if (fetchError) {
        console.warn('[Members] fetch error:', fetchError.message);
        setError(true);
        return;
      }

      const normalized: MemberListItem[] = (data ?? []).map((row: any) => ({
        id: row.id,
        full_name: row.full_name ?? null,
        username: row.username ?? null,
        role: row.role ?? null,
        location: row.location ?? null,
        avatar_url: row.avatar_url ?? null,
        is_admin: row.is_admin ?? false,
      }));

      setMembers(normalized);

      // Seed the optimistic map from the freshly fetched data.
      const map = new Map<string, boolean>();
      normalized.forEach((m) => map.set(m.id, m.is_admin));
      setAdminMap(map);
    } catch (e) {
      console.warn('[Members] fetch threw:', e);
      setError(true);
    } finally {
      setLoading(false);
    }
  }, [blocksLoaded, blockedKey]);

  useEffect(() => {
    fetchMembers();
  }, [fetchMembers]);

  // ── Admin toggle ─────────────────────────────────────────────────────────────

  /**
   * Applies the actual DB update with optimistic state and rollback.
   * Called after any required confirmation dialog has been acknowledged.
   */
  const performToggle = async (member: MemberListItem, newValue: boolean) => {
    const prevValue = adminMap.get(member.id) ?? member.is_admin;

    // Optimistic update
    setAdminMap((prev) => new Map(prev).set(member.id, newValue));

    try {
      const { data: updatedRows, error: updateError } = await supabase
        .from('profiles')
        .update({ is_admin: newValue } as any)
        .eq('id', member.id)
        .select('id');

      if (updateError) throw updateError;

      // RLS can silently return 0 rows (no error) when the policy WHERE filters
      // out the target row — treat that as a permission failure, not success.
      if (!updatedRows || updatedRows.length === 0) {
        throw new Error('Only admins can change admin status');
      }
    } catch (e: unknown) {
      // Rollback
      setAdminMap((prev) => new Map(prev).set(member.id, prevValue));

      const msg = e instanceof Error ? e.message : String(e);
      let alertMsg = t('members.error_generic');
      if (msg.includes('Cannot remove the last remaining admin')) {
        alertMsg = t('members.error_last_admin');
      } else if (msg.includes('Only admins can change admin status')) {
        alertMsg = t('members.error_no_permission');
      }
      Alert.alert(t('members.error_title'), alertMsg);
    }
  };

  /**
   * Entry point for the Switch's onValueChange.
   * Demotion (admin → member) requires confirmation; promotion is immediate.
   */
  const handleToggleAdmin = (member: MemberListItem, newValue: boolean) => {
    if (!newValue) {
      // admin → member: confirm first
      const name = member.full_name ?? t('members.this_member_fallback');
      Alert.alert(
        t('members.remove_admin_title'),
        t('members.remove_admin_confirm', { name }),
        [
          { text: t('common.cancel'), style: 'cancel' },
          {
            text: t('members.remove'),
            style: 'destructive',
            onPress: () => {
              performToggle(member, newValue);
            },
          },
        ],
      );
    } else {
      // member → admin: no confirmation needed
      performToggle(member, newValue);
    }
  };

  // ── Client-side search ───────────────────────────────────────────────────────
  // Blocked members vanish instantly (client-side); the fetch also excludes them server-side.
  const visibleMembers = useMemo(
    () => (blockedIds.size > 0 ? members.filter((m) => !blockedIds.has(m.id)) : members),
    [members, blockedIds],
  );

  const filtered = searchText.trim()
    ? visibleMembers.filter((m) => {
        const q = searchText.toLowerCase();
        return m.full_name?.toLowerCase().includes(q) ?? false;
      })
    : visibleMembers;

  const subtitleText = loading
    ? t('members.loading')
    : visibleMembers.length === 1
    ? t('members.one_person')
    : t('members.count_people', { count: visibleMembers.length });

  if (!loading && error) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background }}>
        <ScreenHeader title={t('members.title')} />
        <EmptyState
          icon="cloud-offline-outline"
          title={t('members.could_not_load')}
          action={t('events.retry')}
          onAction={fetchMembers}
        />
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScreenHeader title={t('members.title')} subtitle={subtitleText} />

      <View style={{ ...pageWidth, paddingHorizontal: GUTTER, paddingVertical: 8 }}>
        <SearchField value={searchText} onChange={setSearchText} placeholder={t('members.search_placeholder')} />
      </View>

      {loading ? (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <ActivityIndicator color={colors.gold} size="large" />
        </View>
      ) : (
        <FlatList<MemberListItem>
          data={filtered}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ ...pageWidth, paddingHorizontal: 8, paddingBottom: insets.bottom + 24 }}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          ListEmptyComponent={
            visibleMembers.length === 0 ? (
              <EmptyState icon="people-outline" title={t('members.no_members_yet')} />
            ) : (
              <EmptyState
                icon="search-outline"
                title={t('members.no_members_found')}
                body={t('members.try_different_search')}
              />
            )
          }
          renderItem={({ item: member }) => {
            // The admin switch shows only to admins, and never on their own row.
            const showToggle = isAdmin && member.id !== user?.id;
            const toggleValue = adminMap.get(member.id) ?? member.is_admin;
            return (
              <PersonRow
                name={member.full_name ?? t('profile.legacy_member_fallback')}
                avatarUrl={member.avatar_url}
                detail={[member.role, member.location].filter(Boolean).join(' · ') || undefined}
                onPress={() => router.push(`/profile?id=${member.id}` as any)}
                right={
                  showToggle ? (
                    <View style={{ alignItems: 'center', gap: 2 }}>
                      <Text style={{ fontFamily: Fonts.body, fontSize: 12, color: colors.textMuted }}>
                        {t('members.admin_switch')}
                      </Text>
                      <Switch
                        accessibilityLabel={t('members.admin_switch')}
                        value={toggleValue}
                        onValueChange={(newValue) => handleToggleAdmin(member, newValue)}
                        trackColor={{ false: colors.whiteOverlay10, true: colors.borderStrong }}
                        thumbColor={toggleValue ? colors.gold : colors.textSecondary}
                        ios_backgroundColor={colors.whiteOverlay10}
                      />
                    </View>
                  ) : undefined
                }
              />
            );
          }}
        />
      )}
    </View>
  );
}
