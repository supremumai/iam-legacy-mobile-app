import type { ReactNode } from 'react';
import { Text, TouchableOpacity, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DrawerActions, useNavigation } from '@react-navigation/native';
import { useRouter } from 'expo-router';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { useColors } from '../contexts/ThemeContext';
import { useUnreadCount } from '../hooks/useUnreadCount';
import { Fonts } from '../constants/fonts';
import { HEADER_HEIGHT, WIDE_BREAKPOINT } from '../constants/layout';
import Avatar from './ui/Avatar';
import IconButton from './ui/IconButton';

/** Top bar of the four main sections. Without a title it shows the brand name. */
export default function GlobalHeader({ title, action }: { title?: string; action?: ReactNode }) {
  const insets = useSafeAreaInsets();
  const { profile } = useAuth();
  const navigation = useNavigation();
  const router = useRouter();
  const colors = useColors();
  const { t } = useLanguage();
  const unread = useUnreadCount();
  const sidebarOpen = useWindowDimensions().width >= WIDE_BREAKPOINT;

  return (
    <View style={{ paddingTop: insets.top, backgroundColor: colors.background }}>
      <View
        style={{
          height: HEADER_HEIGHT,
          flexDirection: 'row',
          alignItems: 'center',
          paddingLeft: sidebarOpen ? 16 : 10,
          paddingRight: 12,
        }}
      >
        {sidebarOpen ? null : (
          <IconButton
            icon="menu"
            label={t('drawer.menu')}
            onPress={() => navigation.dispatch(DrawerActions.openDrawer())}
            filled
          />
        )}
        <Text
          numberOfLines={1}
          accessibilityRole="header"
          style={
            title
              ? { flex: 1, marginLeft: 10, fontFamily: Fonts.bodySemiBold, fontSize: 20, color: colors.textPrimary }
              : { flex: 1, marginLeft: 10, fontFamily: Fonts.heading, fontSize: 17, letterSpacing: 0.6, color: colors.gold }
          }
        >
          {title ?? 'I AM LEGACY'}
        </Text>
        {action}
        <IconButton
          icon="notifications-outline"
          label={t('notifications.title')}
          onPress={() => router.push('/notifications' as any)}
          badge={unread}
        />
        <TouchableOpacity
          onPress={() => router.push('/profile' as any)}
          activeOpacity={0.7}
          accessibilityRole="button"
          accessibilityLabel={t('drawer.profile')}
          style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}
        >
          <Avatar uri={profile?.avatar_url} name={profile?.full_name ?? profile?.username} size={34} />
        </TouchableOpacity>
      </View>
    </View>
  );
}
