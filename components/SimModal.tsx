import { Modal, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useColors } from '../contexts/ThemeContext';
import { useLanguage } from '../contexts/LanguageContext';
import { Fonts } from '../constants/fonts';

interface SimModalProps {
  visible: boolean;
  title?: string;
  message: string;
  onClose: () => void;
}

export function SimModal({ visible, title, message, onClose }: SimModalProps) {
  const colors = useColors();
  const { t } = useLanguage();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: colors.overlay, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 32 }}>
        <View style={{ backgroundColor: colors.surface, borderRadius: 16, padding: 28, width: '100%', maxWidth: 440 }}>
          {title ? (
            <Text style={{ fontFamily: Fonts.bodySemiBold, fontSize: 18, color: colors.textPrimary, marginBottom: 10, textAlign: 'center' }}>
              {title}
            </Text>
          ) : (
            <Ionicons name="alert-circle-outline" size={32} color={colors.error} style={{ alignSelf: 'center', marginBottom: 10 }} />
          )}
          <Text style={{ fontFamily: Fonts.body, fontSize: 15, color: colors.textSecondary, lineHeight: 24, textAlign: 'center', marginBottom: 24 }}>
            {message}
          </Text>
          <TouchableOpacity onPress={onClose} activeOpacity={0.75} style={{ backgroundColor: colors.gold, borderRadius: 14, paddingVertical: 12, alignItems: 'center' }}>
            <Text style={{ fontFamily: Fonts.bodyBold, fontSize: 16, color: colors.background }}>{t('common.ok')}</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}
