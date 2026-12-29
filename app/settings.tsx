import { useState } from 'react';
import {
  Alert,
  Modal,
  ScrollView,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useAuth } from '../contexts/AuthContext';
import { useColors, useTheme } from '../contexts/ThemeContext';
import { useLanguage } from '../contexts/LanguageContext';
import { useIsAdmin } from '../hooks/useIsAdmin';
import { useEducationPreview } from '../contexts/EducationPreviewContext';
import { Fonts } from '../constants/fonts';
import { pageWidth } from '../constants/layout';
import { Segmented } from '../components/ui/Chips';
import { ListGroup, ListRow } from '../components/ui/List';
import ScreenHeader from '../components/ui/ScreenHeader';
import { deleteMyAccount } from '../lib/account';

/** Small two-way choice at the end of a row. */
function Choice<T extends string>(props: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  const colors = useColors();
  return (
    <View style={{ width: 150, backgroundColor: colors.background, borderRadius: 12 }}>
      <Segmented {...props} />
    </View>
  );
}

// ─── Screen ────────────────────────────────────────────────────────────────

export default function SettingsScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user, signOut } = useAuth();
  const colors = useColors();
  const { t, locale, setLocale } = useLanguage();
  const { theme, setTheme } = useTheme();
  const isAdmin = useIsAdmin();
  const { previewAsMember, togglePreview } = useEducationPreview();

  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState<string | null>(null);

  const handleDeleteAccount = async () => {
    if (!user) return;
    setDeleting(true);
    try {
      await deleteMyAccount(user.id);
      await signOut();
    } catch (e) {
      console.warn('[Settings] account deletion failed:', e);
      setDeleting(false);
      setShowDeleteModal(false);
      Alert.alert(t('common.error_title'), t('settings.delete_error'));
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScreenHeader title={t('settings.title')} />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ ...pageWidth, paddingBottom: insets.bottom + 40 }}
      >
        <ListGroup label={t('settings.section_app')}>
          <ListRow
            icon="language-outline"
            label={t('settings.language')}
            right={
              <Choice
                options={[
                  { value: 'en', label: 'EN' },
                  { value: 'es', label: 'ES' },
                ]}
                value={locale}
                onChange={setLocale}
              />
            }
          />
          <ListRow
            icon={theme === 'dark' ? 'moon-outline' : 'sunny-outline'}
            label={t('settings.theme')}
            right={
              <Choice
                options={[
                  { value: 'dark', label: t('settings.theme_dark') },
                  { value: 'light', label: t('settings.theme_light') },
                ]}
                value={theme}
                onChange={setTheme}
              />
            }
          />
        </ListGroup>

        <ListGroup label={t('settings.section_account')}>
          <ListRow icon="person-outline" label={t('settings.edit_profile')} onPress={() => router.push('/edit-profile')} />
          <ListRow icon="lock-closed-outline" label={t('settings.change_password')} onPress={() => router.push('/reset-password' as any)} />
          <ListRow icon="ban-outline" label={t('moderation.blocked_users')} onPress={() => router.push('/blocked-users' as any)} />
        </ListGroup>

        {isAdmin ? (
          <ListGroup label={t('settings.section_admin')}>
            <ListRow icon="flag-outline" label={t('moderation.reports_title')} onPress={() => router.push('/admin/reports' as any)} />
            <ListRow icon="cloud-download-outline" label={t('settings.update_status_row')} onPress={() => router.push('/admin/update-status' as any)} />
            <ListRow
              icon="eye-outline"
              label={previewAsMember ? t('education.preview_mode_on') : t('education.preview_view_as_member')}
              right={
                <Switch
                  value={previewAsMember}
                  onValueChange={togglePreview}
                  trackColor={{ false: colors.whiteOverlay20, true: colors.gold }}
                  thumbColor="#FFFFFF"
                />
              }
            />
          </ListGroup>
        ) : null}

        <ListGroup label={t('settings.section_support')}>
          <ListRow icon="person-add-outline" label={t('drawer.invite_friends')} onPress={() => router.push('/invite' as any)} />
          <ListRow icon="help-circle-outline" label={t('drawer.help_support')} onPress={() => router.push('/support' as any)} />
          <ListRow icon="information-circle-outline" label={t('drawer.about')} onPress={() => router.push('/about' as any)} />
          <ListRow icon="shield-checkmark-outline" label={t('drawer.privacy_policy')} onPress={() => router.push('/privacy' as any)} />
          <ListRow icon="document-text-outline" label={t('drawer.terms_of_use')} onPress={() => router.push('/terms' as any)} />
        </ListGroup>

        <ListGroup>
          <ListRow
            icon="log-out-outline"
            label={t('settings.sign_out')}
            busy={signingOut}
            onPress={async () => {
              setSigningOut(true);
              setSignOutError(null);
              try {
                await signOut();
              } catch (e: any) {
                setSignOutError(e?.message ?? t('common.error_title'));
              } finally {
                setSigningOut(false);
              }
            }}
          />
          <ListRow icon="trash-outline" label={t('settings.delete_account')} danger onPress={() => setShowDeleteModal(true)} />
        </ListGroup>
        {signOutError ? (
          <Text style={{ fontFamily: Fonts.body, fontSize: 14, color: colors.error, paddingHorizontal: 20, marginTop: 8 }}>
            {signOutError}
          </Text>
        ) : null}
      </ScrollView>

      {/* ── Delete Account Modal ────────────────────────────────── */}
      <Modal
        visible={showDeleteModal}
        transparent
        animationType="fade"
        onRequestClose={() => !deleting && setShowDeleteModal(false)}
      >
        <View
          style={{
            flex: 1,
            backgroundColor: 'rgba(0,0,0,0.7)',
            alignItems: 'center',
            justifyContent: 'center',
            paddingHorizontal: 32,
          }}
        >
          <View
            style={{
              backgroundColor: colors.surface,
              borderRadius: 16,
              padding: 28,
              width: '100%',
              borderWidth: 1,
              borderColor: 'rgba(239,68,68,0.4)',
            }}
          >
            <Ionicons name="warning-outline" size={36} color={colors.error} style={{ alignSelf: 'center', marginBottom: 12 }} />
            <Text
              style={{
                fontFamily: Fonts.heading,
                fontSize: 20,
                color: colors.textPrimary,
                textAlign: 'center',
                marginBottom: 10,
              }}
            >
              {t('settings.delete_modal_title')}
            </Text>
            <Text
              style={{
                fontFamily: Fonts.body,
                fontSize: 15,
                color: colors.textMuted,
                textAlign: 'center',
                lineHeight: 23,
                marginBottom: 24,
              }}
            >
              {t('settings.delete_modal_body')}
            </Text>
            <TouchableOpacity
              onPress={handleDeleteAccount}
              disabled={deleting}
              activeOpacity={0.75}
              style={{
                backgroundColor: colors.error,
                borderRadius: 10,
                paddingVertical: 13,
                alignItems: 'center',
                marginBottom: 12,
                opacity: deleting ? 0.6 : 1,
              }}
            >
              <Text style={{ fontFamily: Fonts.bodySemiBold, fontSize: 16, color: '#fff' }}>
                {deleting ? t('settings.deleting') : t('settings.delete_confirm')}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => setShowDeleteModal(false)}
              disabled={deleting}
              activeOpacity={0.7}
              style={{
                borderRadius: 10,
                paddingVertical: 13,
                alignItems: 'center',
                borderWidth: 1,
                borderColor: colors.border,
              }}
            >
              <Text style={{ fontFamily: Fonts.bodySemiBold, fontSize: 16, color: colors.textSecondary }}>
                {t('common.cancel')}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}
