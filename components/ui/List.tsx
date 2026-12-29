import { Children, Fragment, type ReactNode } from 'react';
import { ActivityIndicator, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Fonts } from '../../constants/fonts';
import { GUTTER } from '../../constants/layout';
import { useColors } from '../../contexts/ThemeContext';
import Button from './Button';
import type { IoniconName } from './IconButton';

/** Heading of a block on a page, with an optional link on the right. */
export function SectionTitle({
  title,
  action,
  onAction,
}: {
  title: string;
  action?: string;
  onAction?: () => void;
}) {
  const colors = useColors();
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: GUTTER,
        marginTop: 28,
        marginBottom: 10,
        gap: 12,
      }}
    >
      <Text
        accessibilityRole="header"
        numberOfLines={1}
        style={{ flex: 1, fontFamily: Fonts.bodySemiBold, fontSize: 18, color: colors.textPrimary }}
      >
        {title}
      </Text>
      {action && onAction ? (
        <TouchableOpacity onPress={onAction} activeOpacity={0.6} hitSlop={12} accessibilityRole="button">
          <Text style={{ fontFamily: Fonts.bodySemiBold, fontSize: 14, color: colors.gold }}>{action}</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

/** Rounded card holding rows, separated by hairlines, under an optional small label. */
export function ListGroup({ label, children }: { label?: string; children: ReactNode }) {
  const colors = useColors();
  const rows = Children.toArray(children);
  return (
    <View style={{ paddingHorizontal: GUTTER, marginTop: 20 }}>
      {label ? (
        <Text
          style={{
            fontFamily: Fonts.bodySemiBold,
            fontSize: 14,
            color: colors.textMuted,
            marginBottom: 8,
            marginLeft: 4,
          }}
        >
          {label}
        </Text>
      ) : null}
      <View style={{ backgroundColor: colors.surface, borderRadius: 14, overflow: 'hidden' }}>
        {rows.map((row, i) => (
          <Fragment key={i}>
            {i > 0 ? <View style={{ height: 1, marginLeft: 50, backgroundColor: colors.borderSubtle }} /> : null}
            {row}
          </Fragment>
        ))}
      </View>
    </View>
  );
}

export function ListRow({
  icon,
  label,
  onPress,
  danger = false,
  busy = false,
  right,
}: {
  icon: IoniconName;
  label: string;
  onPress?: () => void;
  danger?: boolean;
  busy?: boolean;
  /** Replaces the chevron, for a switch or a choice. */
  right?: ReactNode;
}) {
  const colors = useColors();
  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={!onPress || busy}
      activeOpacity={0.6}
      accessibilityRole={onPress ? 'button' : undefined}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        minHeight: 52,
        paddingHorizontal: 14,
        paddingVertical: 8,
        gap: 14,
      }}
    >
      {busy ? (
        <ActivityIndicator size="small" color={colors.textSecondary} style={{ width: 22 }} />
      ) : (
        <Ionicons name={icon} size={22} color={danger ? colors.error : colors.textSecondary} />
      )}
      <Text style={{ flex: 1, fontFamily: Fonts.body, fontSize: 16, color: danger ? colors.error : colors.textPrimary }}>
        {label}
      </Text>
      {right ?? (onPress ? <Ionicons name="chevron-forward" size={18} color={colors.textFaint} /> : null)}
    </TouchableOpacity>
  );
}

/** Centred message for an empty or failed list. */
export function EmptyState({
  icon,
  title,
  body,
  action,
  onAction,
}: {
  icon: IoniconName;
  title: string;
  body?: string;
  action?: string;
  onAction?: () => void;
}) {
  const colors = useColors();
  return (
    <View style={{ alignItems: 'center', paddingHorizontal: 32, paddingVertical: 56, gap: 6 }}>
      <Ionicons name={icon} size={32} color={colors.textMuted} style={{ marginBottom: 6 }} />
      <Text style={{ fontFamily: Fonts.bodySemiBold, fontSize: 17, color: colors.textPrimary, textAlign: 'center' }}>
        {title}
      </Text>
      {body ? (
        <Text
          style={{ fontFamily: Fonts.body, fontSize: 15, lineHeight: 22, color: colors.textMuted, textAlign: 'center' }}
        >
          {body}
        </Text>
      ) : null}
      {action && onAction ? <Button label={action} onPress={onAction} compact style={{ marginTop: 12 }} /> : null}
    </View>
  );
}
