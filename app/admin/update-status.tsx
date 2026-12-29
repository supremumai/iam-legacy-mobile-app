import { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import * as Updates from 'expo-updates';
import { useColors } from '../../contexts/ThemeContext';
import { useLanguage } from '../../contexts/LanguageContext';
import ScreenHeader from '../../components/ui/ScreenHeader';
import Button from '../../components/ui/Button';
import { Fonts } from '../../constants/fonts';
import { pageWidth } from '../../constants/layout';

type CheckResult =
  | { isAvailable: true; manifest: any }
  | { isAvailable: false }
  | null;

function InfoRow({ label, value, colors }: { label: string; value: string; colors: any }) {
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'flex-start',
        paddingVertical: 10,
        borderBottomWidth: 1,
        borderBottomColor: colors.borderSubtle,
        gap: 10,
      }}
    >
      <Text style={{ fontFamily: Fonts.bodySemiBold, fontSize: 14, color: colors.textMuted, width: 130 }}>
        {label}
      </Text>
      <Text style={{ fontFamily: Fonts.body, fontSize: 14, color: colors.textPrimary, flex: 1 }} selectable>
        {value}
      </Text>
    </View>
  );
}

export default function UpdateStatusScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const colors = useColors();
  const { t } = useLanguage();

  const [checking, setChecking] = useState(false);
  const [checkResult, setCheckResult] = useState<CheckResult>(null);
  const [checkError, setCheckError] = useState<string | null>(null);
  const [logs, setLogs] = useState<Updates.UpdatesLogEntry[] | null>(null);
  const [logsError, setLogsError] = useState<string | null>(null);
  const [loadingLogs, setLoadingLogs] = useState(false);

  const handleCheck = async () => {
    setChecking(true);
    setCheckError(null);
    setCheckResult(null);
    try {
      const result = await Updates.checkForUpdateAsync();
      setCheckResult(result);
    } catch (e: any) {
      setCheckError(e?.message ?? String(e));
    } finally {
      setChecking(false);
    }
  };

  const handleLoadLogs = async () => {
    setLoadingLogs(true);
    setLogsError(null);
    try {
      const entries = await Updates.readLogEntriesAsync(50);
      setLogs(entries);
    } catch (e: any) {
      setLogsError(e?.message ?? String(e));
    } finally {
      setLoadingLogs(false);
    }
  };

  const formatDate = (ms: number) => new Date(ms).toISOString();

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScreenHeader title={t('settings.update_status_title')} />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ ...pageWidth, padding: 16, paddingBottom: insets.bottom + 40 }}
      >
        {/* Current update info */}
        <Text style={{ fontFamily: Fonts.bodySemiBold, fontSize: 18, color: colors.textPrimary, marginBottom: 8 }}>
          {t('settings.update_status_current')}
        </Text>
        <View style={{ backgroundColor: colors.surface, borderRadius: 14, paddingHorizontal: 14, marginBottom: 24 }}>
          <InfoRow label={t('settings.update_status_update_id')} value={Updates.updateId ?? t('settings.update_status_none')} colors={colors} />
          <InfoRow label={t('settings.update_status_created_at')} value={Updates.createdAt ? Updates.createdAt.toISOString() : t('settings.update_status_none')} colors={colors} />
          <InfoRow label={t('settings.update_status_channel')} value={Updates.channel ?? t('settings.update_status_none')} colors={colors} />
          <InfoRow label={t('settings.update_status_runtime_version')} value={Updates.runtimeVersion ?? t('settings.update_status_none')} colors={colors} />
          <InfoRow label={t('settings.update_status_embedded')} value={Updates.isEmbeddedLaunch ? t('common.yes') : t('common.no')} colors={colors} />
        </View>

        {/* Check for update */}
        <Text style={{ fontFamily: Fonts.bodySemiBold, fontSize: 18, color: colors.textPrimary, marginBottom: 8 }}>
          {t('settings.update_status_check')}
        </Text>
        <View style={{ marginBottom: 24 }}>
          <Button label={t('settings.update_status_check_button')} onPress={handleCheck} busy={checking} style={{ marginBottom: 12 }} />

          {checkError ? (
            <Text style={{ fontFamily: Fonts.body, fontSize: 14, color: colors.error }}>{checkError}</Text>
          ) : checkResult ? (
            <View style={{ backgroundColor: colors.surface, borderRadius: 14, paddingHorizontal: 14 }}>
              <InfoRow
                label={t('settings.update_status_available')}
                value={checkResult.isAvailable ? t('common.yes') : t('common.no')}
                colors={colors}
              />
              {checkResult.isAvailable && checkResult.manifest ? (
                <InfoRow
                  label={t('settings.update_status_manifest')}
                  value={JSON.stringify(checkResult.manifest, null, 2)}
                  colors={colors}
                />
              ) : null}
            </View>
          ) : null}
        </View>

        {/* Logs */}
        <Text style={{ fontFamily: Fonts.bodySemiBold, fontSize: 18, color: colors.textPrimary, marginBottom: 8 }}>
          {t('settings.update_status_logs')}
        </Text>
        <Button label={t('settings.update_status_load_logs')} variant="secondary" onPress={handleLoadLogs} busy={loadingLogs} style={{ marginBottom: 12 }} />

        {logsError ? (
          <Text style={{ fontFamily: Fonts.body, fontSize: 14, color: colors.error, marginBottom: 12 }}>{logsError}</Text>
        ) : logs ? (
          logs.length === 0 ? (
            <Text style={{ fontFamily: Fonts.body, fontSize: 14, color: colors.textFaint, marginBottom: 12 }}>
              {t('settings.update_status_logs_empty')}
            </Text>
          ) : (
            logs.map((entry, i) => (
              <View
                key={i}
                style={{
                  backgroundColor: colors.surface,
                  borderRadius: 10,
                  padding: 10,
                  marginBottom: 8,
                  borderWidth: 1,
                  borderColor: colors.borderSubtle,
                }}
              >
                <Text style={{ fontFamily: Fonts.bodySemiBold, fontSize: 12, color: colors.textMuted, marginBottom: 2 }}>
                  {formatDate(entry.timestamp)} · {entry.level}
                </Text>
                <Text style={{ fontFamily: Fonts.body, fontSize: 13, color: colors.textPrimary }} selectable>
                  {entry.message}
                </Text>
                {entry.code ? (
                  <Text style={{ fontFamily: Fonts.body, fontSize: 12, color: colors.textFaint, marginTop: 2 }}>
                    code: {entry.code}
                  </Text>
                ) : null}
              </View>
            ))
          )
        ) : null}
      </ScrollView>
    </View>
  );
}
