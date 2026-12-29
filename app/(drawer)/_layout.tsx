import { Drawer } from 'expo-router/drawer';
import { useWindowDimensions } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import DrawerContent from '../../components/DrawerContent';
import { WIDE_BREAKPOINT } from '../../constants/layout';
import { useColors } from '../../contexts/ThemeContext';

export default function DrawerLayout() {
  const colors = useColors();
  const { width } = useWindowDimensions();
  const wide = width >= WIDE_BREAKPOINT;
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <Drawer
        drawerContent={(props) => <DrawerContent {...props} />}
        screenOptions={{
          headerShown: false,
          swipeEdgeWidth: 60,
          drawerType: wide ? 'permanent' : 'front',
          swipeEnabled: !wide,
          overlayColor: 'rgba(0,0,0,0.6)',
          drawerStyle: {
            backgroundColor: colors.background,
            width: wide ? 280 : Math.min(320, width * 0.84),
            borderRightWidth: 1,
            borderRightColor: colors.borderSubtle,
            borderTopRightRadius: 0,
            borderBottomRightRadius: 0,
          },
        }}
      >
        <Drawer.Screen name="(tabs)" options={{ headerShown: false }} />
      </Drawer>
    </GestureHandlerRootView>
  );
}
