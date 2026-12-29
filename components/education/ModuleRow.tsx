import { useState } from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import ActionSheet, { type ActionSheetAction } from '../ActionSheet';
import IconButton from '../ui/IconButton';
import { Fonts } from '../../constants/fonts';
import { useColors } from '../../contexts/ThemeContext';
import { useLanguage } from '../../contexts/LanguageContext';
import type { EduModule } from '../../lib/education';

export type ModuleStatus = 'completed' | 'unlocked' | 'locked';

const CIRCLE = 28;

function formatDuration(seconds: number | null): string {
  if (!seconds) return '';
  if (seconds < 60) return `${seconds} sec`;
  return `${Math.round(seconds / 60)} min`;
}

interface ModuleRowProps {
  module: EduModule;
  status: ModuleStatus;
  index: number;
  total: number;
  onPress: () => void;
  onEdit?: () => void;
  onMoveUp?: () => void;
  onMoveDown?: () => void;
  isDraft?: boolean;
  isFirstModule?: boolean;
  isLastModule?: boolean;
}

export default function ModuleRow({ module, status, index, total, onPress, onEdit, onMoveUp, onMoveDown, isDraft, isFirstModule, isLastModule }: ModuleRowProps) {
  const colors = useColors();
  const { t } = useLanguage();
  const [optionsVisible, setOptionsVisible] = useState(false);
  const LINE_COLOR = colors.border;
  const isFirst = index === 0;
  const isLast = index === total - 1;
  const isCompleted = status === 'completed';
  const isLocked = status === 'locked';
  const duration = formatDuration(module.video_duration_seconds);

  const iconName = isCompleted ? 'checkmark' : isLocked ? 'lock-closed' : 'play';
  const iconColor = isCompleted ? colors.background : isLocked ? colors.textFaint : colors.gold;

  const circleStyle = {
    width: CIRCLE,
    height: CIRCLE,
    borderRadius: CIRCLE / 2,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    backgroundColor: isCompleted ? colors.gold : 'transparent',
    borderWidth: isCompleted ? 0 : 1.5,
    borderColor: isCompleted
      ? undefined
      : isLocked
        ? colors.textFaint
        : colors.gold,
  };

  const adminActions: ActionSheetAction[] = [];
  if (onEdit) adminActions.push({ label: t('education.admin_edit_module'), icon: 'create-outline', onPress: onEdit });
  if (onMoveUp && !isFirstModule) adminActions.push({ label: t('education.admin_move_up'), icon: 'arrow-up', onPress: onMoveUp });
  if (onMoveDown && !isLastModule) adminActions.push({ label: t('education.admin_move_down'), icon: 'arrow-down', onPress: onMoveDown });

  const rowContent = (
    <View style={{ flexDirection: 'row', paddingHorizontal: 16 }}>
      {/* Timeline gutter */}
      <View style={{ width: 36, alignItems: 'center' }}>
        {/* Top connector */}
        <View
          style={{
            width: 1.5,
            height: 8,
            backgroundColor: isFirst ? 'transparent' : LINE_COLOR,
          }}
        />
        {/* Status circle */}
        <View style={circleStyle}>
          <Ionicons name={iconName as any} size={14} color={iconColor} />
        </View>
        {/* Bottom connector — flex:1 to stretch to row height */}
        <View
          style={{
            width: 1.5,
            flex: 1,
            minHeight: 14,
            backgroundColor: isLast ? 'transparent' : LINE_COLOR,
          }}
        />
      </View>

      {/* Content */}
      <View
        style={{
          flex: 1,
          paddingLeft: 12,
          paddingTop: 10,
          paddingBottom: 20,
          opacity: isLocked ? 0.65 : 1,
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'flex-start' }}>
          <View style={{ flex: 1 }}>
            <Text
              style={{
                fontFamily: Fonts.bodySemiBold,
                fontSize: 16,
                color: colors.textPrimary,
                marginBottom: duration ? 3 : 0,
              }}
              numberOfLines={2}
            >
              {module.title}
            </Text>
            {!!duration && (
              <Text
                style={{
                  fontFamily: Fonts.body,
                  fontSize: 13,
                  color: colors.textTertiary,
                }}
              >
                {duration}
              </Text>
            )}
            {isDraft && (
              <View style={{ alignSelf: 'flex-start', borderWidth: 1, borderColor: colors.gold, borderRadius: 99, paddingHorizontal: 7, paddingVertical: 2, marginTop: 4 }}>
                <Text style={{ fontFamily: Fonts.bodySemiBold, fontSize: 12, color: colors.gold, letterSpacing: 0.5 }}>
                  {t('education.admin_draft_badge')}
                </Text>
              </View>
            )}
          </View>
          {adminActions.length > 0 ? (
            <View style={{ marginTop: -10, marginRight: -10 }}>
              <IconButton
                icon="ellipsis-horizontal"
                label={t('education.admin_module_options')}
                onPress={() => setOptionsVisible(true)}
                color={colors.textMuted}
              />
            </View>
          ) : null}
        </View>
      </View>
    </View>
  );

  return (
    <>
      <TouchableOpacity onPress={onPress} disabled={isLocked} activeOpacity={0.7} accessibilityRole="button">
        {rowContent}
      </TouchableOpacity>
      {adminActions.length > 0 ? (
        <ActionSheet
          visible={optionsVisible}
          onClose={() => setOptionsVisible(false)}
          title={module.title}
          actions={adminActions}
        />
      ) : null}
    </>
  );
}
