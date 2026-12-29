import { Image, ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { usePathname, useRouter } from 'expo-router';
import type { DrawerContentComponentProps } from '@react-navigation/drawer';
import { useAuth } from '../contexts/AuthContext';
import { useIsAdmin } from '../hooks/useIsAdmin';
import { useLanguage } from '../contexts/LanguageContext';
import { useColors, useTheme } from '../contexts/ThemeContext';
import { Fonts } from '../constants/fonts';
import Avatar from './ui/Avatar';
import IconButton, { type IoniconName } from './ui/IconButton';

interface NavItem {
  path: string;
  label: string;
  icon: IoniconName;
  activeIcon?: IoniconName;
}

function NavRow({ item, active = false, onPress }: { item: NavItem; active?: boolean; onPress: () => void }) {
  const colors = useColors();
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.6}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        height: 46,
        paddingHorizontal: 12,
        gap: 14,
        borderRadius: 12,
        backgroundColor: active ? colors.surfaceAlt : 'transparent',
      }}
    >
      <Ionicons
        name={active && item.activeIcon ? item.activeIcon : item.icon}
        size={21}
        color={active ? colors.gold : colors.textSecondary}
      />
      <Text
        numberOfLines={1}
        style={{
          flex: 1,
          fontFamily: active ? Fonts.bodySemiBold : Fonts.body,
          fontSize: 16,
          color: colors.textPrimary,
        }}
      >
        {item.label}
      </Text>
    </TouchableOpacity>
  );
}

function GroupLabel({ children }: { children: string }) {
  const colors = useColors();
  return (
    <Text
      style={{
        fontFamily: Fonts.bodySemiBold,
        fontSize: 13,
        color: colors.textTertiary,
        paddingHorizontal: 12,
        marginTop: 22,
        marginBottom: 4,
      }}
    >
      {children}
    </Text>
  );
}

/** Sidebar: the main sections, then the other pages, with the account pinned at the bottom. */
export default function DrawerContent({ navigation }: DrawerContentComponentProps) {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const pathname = usePathname();
  const { profile } = useAuth();
  const isAdmin = useIsAdmin();
  const { t } = useLanguage();
  const colors = useColors();
  const { theme } = useTheme();

  const main: NavItem[] = [
    { path: '/', label: t('drawer.home'), icon: 'home-outline', activeIcon: 'home' },
    { path: '/community', label: t('community.title'), icon: 'chatbubbles-outline', activeIcon: 'chatbubbles' },
    { path: '/events', label: t('events.title'), icon: 'calendar-outline', activeIcon: 'calendar' },
    { path: '/education', label: t('education.title'), icon: 'book-outline', activeIcon: 'book' },
  ];
  const explore: NavItem[] = [
    { path: '/members', label: t('members.title'), icon: 'people-outline' },
    { path: '/leaderboard', label: t('leaderboard.title'), icon: 'trophy-outline' },
    { path: '/topics', label: t('drawer.topics'), icon: 'pricetags-outline' },
    { path: '/saved', label: t('saved.title'), icon: 'bookmark-outline' },
  ];
  const admin: NavItem[] = [
    { path: '/create-event', label: t('drawer.create_event'), icon: 'add-circle-outline' },
    { path: '/admin/reports', label: t('moderation.reports_title'), icon: 'flag-outline' },
  ];

  const open = (path: string) => {
    navigation.closeDrawer();
    router.push(path as any);
  };
  // Main sections switch in place, so they never pile up behind the back button.
  const switchTo = (path: string) => {
    navigation.closeDrawer();
    router.navigate((path === '/' ? '/(drawer)/(tabs)/' : `/(drawer)/(tabs)${path}`) as any);
  };

  const name = profile?.full_name ?? profile?.username ?? t('profile.legacy_member_fallback');

  return (
    <View style={{ flex: 1, backgroundColor: colors.background, paddingTop: insets.top }}>
      <View style={{ height: 72, justifyContent: 'center', paddingLeft: 12 }}>
        <Image
          source={
            theme === 'dark' ? require('../assets/legacy-logo.png') : require('../assets/legacy-logo-dark.png')
          }
          accessibilityLabel="I Am Legacy"
          style={{ width: 96, height: 44 }}
          resizeMode="contain"
        />
      </View>

      <ScrollView
        style={{ flex: 1 }}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 10, paddingBottom: 20 }}
      >
        {main.map((item) => (
          <NavRow key={item.path} item={item} active={pathname === item.path} onPress={() => switchTo(item.path)} />
        ))}

        <GroupLabel>{t('drawer.explore_section')}</GroupLabel>
        {explore.map((item) => (
          <NavRow key={item.path} item={item} onPress={() => open(item.path)} />
        ))}

        {isAdmin ? (
          <>
            <GroupLabel>{t('settings.section_admin')}</GroupLabel>
            {admin.map((item) => (
              <NavRow key={item.path} item={item} onPress={() => open(item.path)} />
            ))}
          </>
        ) : null}
      </ScrollView>

      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          paddingLeft: 16,
          paddingRight: 8,
          paddingTop: 10,
          paddingBottom: insets.bottom + 10,
          borderTopWidth: 1,
          borderTopColor: colors.borderSubtle,
        }}
      >
        <TouchableOpacity
          onPress={() => open('/profile')}
          activeOpacity={0.6}
          accessibilityRole="button"
          accessibilityLabel={t('drawer.profile')}
          style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44 }}
        >
          <Avatar uri={profile?.avatar_url} name={name} size={38} />
          <Text
            numberOfLines={1}
            style={{ flex: 1, fontFamily: Fonts.bodySemiBold, fontSize: 16, color: colors.textPrimary }}
          >
            {name}
          </Text>
        </TouchableOpacity>
        <IconButton icon="settings-outline" label={t('drawer.settings')} onPress={() => open('/settings')} />
      </View>
    </View>
  );
}
