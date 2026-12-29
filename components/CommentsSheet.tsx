import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PostWithAuthor } from '../types/database';
import { Fonts } from '../constants/fonts';
import { useColors } from '../contexts/ThemeContext';
import { useLanguage } from '../contexts/LanguageContext';
import IconButton from './ui/IconButton';
import CommentThread from './CommentThread';

interface CommentsSheetProps {
  visible: boolean;
  post: PostWithAuthor | null;
  onClose: () => void;
  onCommentCountChange: (postId: string, delta: number) => void;
}

export default function CommentsSheet({
  visible,
  post,
  onClose,
  onCommentCountChange,
}: CommentsSheetProps) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { t } = useLanguage();
  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      {/* Backdrop */}
      <TouchableOpacity
        activeOpacity={1}
        onPress={onClose}
        style={{ flex: 1, backgroundColor: colors.overlay }}
      >
        {/* Sheet — stopPropagation so taps inside don't close */}
        <TouchableOpacity
          activeOpacity={1}
          onPress={() => {}}
          style={{
            position: 'absolute',
            bottom: 0,
            left: 0,
            right: 0,
            height: '82%',
            maxWidth: 720,
            marginHorizontal: 'auto',
            paddingBottom: insets.bottom,
            backgroundColor: colors.background,
            borderTopLeftRadius: 24,
            borderTopRightRadius: 24,
            overflow: 'hidden',
          }}
        >
          {/* Grab handle */}
          <View style={{ alignItems: 'center', paddingTop: 10, paddingBottom: 4 }}>
            <View
              style={{
                width: 40,
                height: 4,
                borderRadius: 2,
                backgroundColor: colors.whiteOverlay20,
              }}
            />
          </View>

          <View style={{ flexDirection: 'row', alignItems: 'center', paddingLeft: 16, paddingRight: 8 }}>
            <Text accessibilityRole="header" style={{ flex: 1, fontFamily: Fonts.bodySemiBold, fontSize: 18, color: colors.textPrimary }}>
              {t('comment.title')}
            </Text>
            <IconButton icon="close" label={t('composer.close')} onPress={onClose} />
          </View>

          <KeyboardAvoidingView
            style={{ flex: 1 }}
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          >
            {post ? (
              <CommentThread
                key={post.id}
                postId={post.id}
                onCommentCountChange={onCommentCountChange}
                onRequestClose={onClose}
              />
            ) : null}
          </KeyboardAvoidingView>
        </TouchableOpacity>
      </TouchableOpacity>
    </Modal>
  );
}
