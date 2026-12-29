/** Themed bottom sheet for option menus and confirmations. */
import { Modal, Platform, Pressable, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Fonts } from '../constants/fonts';
import { useColors } from '../contexts/ThemeContext';
import { useLanguage } from '../contexts/LanguageContext';

export interface ActionSheetAction {
  label: string;
  icon?: React.ComponentProps<typeof Ionicons>['name'];
  destructive?: boolean;
  onPress: () => void;
}

interface Props {
  visible: boolean;
  onClose: () => void;
  actions: ActionSheetAction[];
  title?: string;
}

// iOS ignores a new modal while the previous one is still sliding away, and many
// actions open one (report, block, confirm), so they wait for the close animation.
const ACTION_DELAY = Platform.OS === 'ios' ? 400 : 50;

export default function ActionSheet({ visible, onClose, actions, title }: Props) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { t } = useLanguage();

  const row = (key: string, label: string, onPress: () => void, color: string, icon?: ActionSheetAction['icon']) => (
    <TouchableOpacity
      key={key}
      onPress={onPress}
      activeOpacity={0.6}
      accessibilityRole="button"
      style={{ flexDirection: 'row', alignItems: 'center', minHeight: 54, paddingHorizontal: 20, gap: 16 }}
    >
      {icon ? <Ionicons name={icon} size={22} color={color} /> : null}
      <Text style={{ flex: 1, fontFamily: Fonts.bodySemiBold, fontSize: 16, color }}>{label}</Text>
    </TouchableOpacity>
  );

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={{ flex: 1, backgroundColor: colors.overlay }} onPress={onClose} accessibilityLabel={t('common.cancel')} />
      <View style={{ backgroundColor: colors.overlay }}>
        <View
          style={{
            width: '100%',
            maxWidth: 560,
            alignSelf: 'center',
            backgroundColor: colors.surface,
            borderTopLeftRadius: 22,
            borderTopRightRadius: 22,
            paddingBottom: insets.bottom + 10,
          }}
        >
          <View
            style={{
              width: 36,
              height: 4,
              borderRadius: 2,
              alignSelf: 'center',
              marginTop: 10,
              marginBottom: 8,
              backgroundColor: colors.whiteOverlay20,
            }}
          />
          {title ? (
            <Text
              style={{
                fontFamily: Fonts.body,
                fontSize: 14,
                lineHeight: 20,
                color: colors.textMuted,
                paddingHorizontal: 20,
                paddingVertical: 8,
              }}
            >
              {title}
            </Text>
          ) : null}
          {actions.map((action, i) =>
            row(
              String(i),
              action.label,
              () => {
                onClose();
                setTimeout(action.onPress, ACTION_DELAY);
              },
              action.destructive ? colors.error : colors.textPrimary,
              action.icon,
            ),
          )}
          <View style={{ height: 1, backgroundColor: colors.borderSubtle, marginHorizontal: 20, marginVertical: 4 }} />
          {row('cancel', t('common.cancel'), onClose, colors.textMuted, 'close')}
        </View>
      </View>
    </Modal>
  );
}
