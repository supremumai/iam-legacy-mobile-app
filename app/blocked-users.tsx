import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useBlocks } from '../contexts/BlocksContext';
import { useLanguage } from '../contexts/LanguageContext';
import { useColors } from '../contexts/ThemeContext';
import ScreenHeader from '../components/ui/ScreenHeader';
import Button from '../components/ui/Button';
import { EmptyState } from '../components/ui/List';
import PersonRow from '../components/ui/PersonRow';
import { Fonts } from '../constants/fonts';
import { pageWidth } from '../constants/layout';
import { supabase } from '../lib/supabase';

interface BlockedProfile {
  id: string;
  full_name: string | null;
  username: string | null;
  avatar_url: string | null;
}

export default function BlockedUsersScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const colors = useColors();
  const { t } = useLanguage();
  const { blockedIds, blockedKey, loaded, unblock } = useBlocks();

  const [profiles, setProfiles] = useState<BlockedProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [workingId, setWorkingId] = useState<string | null>(null);

  useEffect(() => {
    if (!loaded) return;
    if (blockedIds.size === 0) {
      setProfiles([]);
      setLoading(false);
      return;
    }
    let cancelled = false;
    (async () => {
      const { data, error: fetchError } = await supabase
        .from('profiles')
        .select('id, full_name, username, avatar_url')
        .in('id', [...blockedIds]);
      if (cancelled) return;
      if (fetchError) setError(true);
      else {
        setError(false);
        setProfiles((data ?? []) as BlockedProfile[]);
      }
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [loaded, blockedKey]);

  // Rows vanish the moment the context drops the id, before any refetch.
  const rows = profiles.filter((p) => blockedIds.has(p.id));

  const handleUnblock = async (id: string) => {
    setWorkingId(id);
    const ok = await unblock(id);
    setWorkingId(null);
    if (!ok) Alert.alert(t('common.error_title'), t('moderation.unblock_error'));
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScreenHeader title={t('moderation.blocked_users')} />

      {loading || !loaded ? (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <ActivityIndicator color={colors.gold} size="large" />
        </View>
      ) : error ? (
        <EmptyState icon="cloud-offline-outline" title={t('moderation.blocked_load_error')} />
      ) : (
        <FlatList<BlockedProfile>
          data={rows}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ ...pageWidth, paddingHorizontal: 8, paddingBottom: insets.bottom + 24, flexGrow: 1 }}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={
            <EmptyState icon="ban-outline" title={t('moderation.blocked_empty')} body={t('moderation.blocked_empty_sub')} />
          }
          renderItem={({ item }) => (
            <PersonRow
              name={item.full_name ?? t('profile.legacy_member_fallback')}
              avatarUrl={item.avatar_url}
              detail={item.username ? `@${item.username}` : undefined}
              right={
                <Button
                  compact
                  variant="secondary"
                  label={t('moderation.unblock_user')}
                  onPress={() => handleUnblock(item.id)}
                  busy={workingId === item.id}
                />
              }
            />
          )}
        />
      )}
    </View>
  );
}
