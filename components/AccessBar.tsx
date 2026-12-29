import { useCallback, useState } from 'react';
import { Pressable, View, Text } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';
import { Fonts } from '../constants/fonts';
import { useColors } from '../contexts/ThemeContext';

// Batch 45: Members and Leaderboard moved to Community title row. Only Notifications remains.
const ITEMS = [
  { icon: 'notifications-outline' as const, label: 'Notifications', route: '/notifications' },
] as const;

interface AccessBarProps {
  /** compact=true removes the standalone paddingHorizontal and marginTop so the
   *  component can be embedded inline inside a header row without misalignment. */
  compact?: boolean;
}

export default function AccessBar({ compact = false }: AccessBarProps) {
  const router = useRouter();
  const { user } = useAuth();
  const colors = useColors();
  const [unreadCount, setUnreadCount] = useState(0);

  // On focus, so the badge clears after the notifications screen marks them read.
  useFocusEffect(useCallback(() => {
    if (!user?.id) return;

    (async () => {
      try {
        const { count } = await supabase
          .from('notifications')
          .select('id', { count: 'exact', head: true })
          .eq('recipient_id', user.id)
          .eq('is_read', false);
        setUnreadCount(count ?? 0);
      } catch (e) {
        console.warn('[AccessBar] unread count threw:', e);
        setUnreadCount(0);
      }
    })();
  }, [user?.id]));

  const badgeLabel = unreadCount >= 10 ? '9+' : String(unreadCount);

  return (
    // Flat nav-bar style: icons grouped left with gap, no card chrome per icon.
    // paddingHorizontal/marginTop only applied in standalone (non-compact) mode.
    <View style={{
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: compact ? 0 : 20,
      marginTop: compact ? 0 : 16,
      gap: 4,
    }}>
      {ITEMS.map((item) => {
        const isNotifications = item.label === 'Notifications';
        const showBadge = isNotifications && unreadCount > 0;

        return (
          // position:relative keeps the badge anchored over the icon.
          <View key={item.label} style={{ position: 'relative' }}>
            {/* SAFE Pressable: padding is layout (static style); pressed-opacity in children. */}
            <Pressable
              onPress={() => router.push(item.route as any)}
              hitSlop={10}
              style={{ padding: 8 }}
            >
              {({ pressed }) => (
                <View style={{ opacity: pressed ? 0.6 : 1 }}>
                  <Ionicons name={item.icon} size={24} color={colors.gold} />
                </View>
              )}
            </Pressable>

            {/* Unread badge — Notifications icon only */}
            {showBadge && (
              <View
                style={{
                  position: 'absolute',
                  top: 4,
                  right: 4,
                  minWidth: 16,
                  height: 16,
                  borderRadius: 8,
                  backgroundColor: colors.error,
                  alignItems: 'center',
                  justifyContent: 'center',
                  paddingHorizontal: unreadCount >= 10 ? 4 : 0,
                }}
              >
                <Text
                  style={{
                    fontFamily: Fonts.bodyBold,
                    fontSize: 10,
                    color: colors.textPrimary,
                  }}
                >
                  {badgeLabel}
                </Text>
              </View>
            )}
          </View>
        );
      })}
    </View>
  );
}
