import { Alert, Image, Linking, Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { youTubeThumbnailUrl, youTubeWatchUrl } from '../lib/youtube';
import { Fonts } from '../constants/fonts';
import { useLanguage } from '../contexts/LanguageContext';
import { useColors } from '../contexts/ThemeContext';

interface YouTubePreviewProps {
  videoId: string;
  size?: 'full' | 'compact';
}

export default function YouTubePreview({ videoId, size = 'full' }: YouTubePreviewProps) {
  const colors = useColors();
  const { t } = useLanguage();
  const handlePress = async () => {
    try {
      await Linking.openURL(youTubeWatchUrl(videoId));
    } catch {
      Alert.alert(t('saved.could_not_open_video'));
    }
  };

  const iconSize = size === 'full' ? 44 : 32;

  return (
    // SAFE pattern: static style object carries all layout/appearance; pressed
    // opacity feedback is applied on an inner View via the children render-prop.
    <Pressable
      onPress={handlePress}
      style={{
        marginTop: size === 'full' ? 12 : 8,
        borderRadius: 12,
        overflow: 'hidden',
        borderWidth: 1,
        borderColor: colors.border,
      }}
    >
      {({ pressed }) => (
        <View style={{ opacity: pressed ? 0.85 : 1 }}>
          {/* Thumbnail */}
          <Image
            source={{ uri: youTubeThumbnailUrl(videoId) }}
            style={
              size === 'full'
                ? { width: '100%', aspectRatio: 16 / 9 }
                : { width: '100%', height: 140 }
            }
            resizeMode="cover"
          />

          {/* Play-circle overlay — centered over the thumbnail */}
          <View
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Ionicons name="play-circle" size={iconSize} color={colors.playIconColor} />
          </View>

          {/* YouTube label chip — top-left corner */}
          <View
            style={{
              position: 'absolute',
              top: 8,
              left: 8,
              backgroundColor: colors.overlay,
              paddingHorizontal: 6,
              paddingVertical: 2,
              borderRadius: 4,
            }}
          >
            <Text style={{ fontFamily: Fonts.body, fontSize: 12, color: colors.textPrimary }}>
              YouTube
            </Text>
          </View>
        </View>
      )}
    </Pressable>
  );
}
