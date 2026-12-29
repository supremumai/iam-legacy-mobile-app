import type { ReactNode } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { GUTTER, pageWidth } from '../../constants/layout';

/** Holds the main action of a screen, always visible below the scrolling content. */
export default function BottomBar({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={{ ...pageWidth, paddingHorizontal: GUTTER, paddingTop: 10, paddingBottom: insets.bottom + 12, gap: 10 }}>
      {children}
    </View>
  );
}
