import Constants from 'expo-constants';
import { router } from 'expo-router';
import {
  Activity,
  Archive,
  Bell,
  Bomb,
  ClipboardX,
  CreditCard,
  Eye,
  FileText,
  Fingerprint,
  KeyRound,
  Lock,
  Palette,
  ScanFace,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Timer,
  Trash2,
  Users,
  Vibrate,
  Wand2,
} from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { TAB_BAR_CLEARANCE } from '@/components/common';
import {
  CardLookSheet,
  OptionSheet,
  RemindersSheet,
  SettingsDivider,
  SettingsRow,
  SettingsSection,
  type SheetOption,
} from '@/components/settings';
import { IS_DEV_VARIANT, PRIVACY_POLICY_URL } from '@/constants/config';
import {
  Button,
  cardThemes,
  type CardThemeId,
  DEFAULT_CARD_THEME,
  riseIn,
  Screen,
  Sheet,
  Switch,
  Text,
  TextField,
  type ThemePreference,
  useTheme,
  useToast,
  Skeleton,
  useAfterFirstFrame,
} from '@/design-system';
import { useCardLookMatches } from '@/hooks/useCards';
import { useActiveProfile } from '@/hooks/useProfiles';
import { useTidySuggestions } from '@/hooks/useTidyUp';
import { useNotificationPermission } from '@/hooks/useReminders';
import { useSecuritySettingGate } from '@/hooks/useStepUp';
import { useVault } from '@/hooks/useVault';
import type { BiometricCapability } from '@/services/auth';
import {
  type AutoLockSeconds,
  useSettingsStore,
  WIPE_AFTER_FAILURES,
} from '@/stores/settingsStore';

const AUTO_LOCK_OPTIONS: SheetOption<AutoLockSeconds>[] = [
  { value: 0, label: 'Immediately' },
  { value: 30, label: '30 sec' },
  { value: 60, label: '1 min' },
  { value: 300, label: '5 min' },
  { value: 900, label: '15 min' },
];

const CLIPBOARD_OPTIONS: SheetOption<number>[] = [
  { value: 15, label: '15 sec' },
  { value: 45, label: '45 sec' },
  { value: 90, label: '90 sec' },
];

const THEME_OPTIONS: SheetOption<ThemePreference>[] = [
  { value: 'system', label: 'System', hint: 'Follows your phone' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
];

const ERASE_WORD = 'DELETE';

type Picker = 'autoLock' | 'clipboard' | 'theme' | 'cardLook' | 'reminders' | null;

const labelOf = <T,>(options: SheetOption<T>[], value: T) =>
  options.find((option) => option.value === value)?.label ?? '';

function backupHint(iso: string | null): string {
  if (!iso) return 'No backup yet · your only way back if you forget your PIN';
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
  if (days === 0) return 'Last backup today';
  return `Last backup ${days === 1 ? 'yesterday' : `${days} days ago`}`;
}

export default function SettingsScreen() {
  const { colors } = useTheme();
  const toast = useToast();
  const lookMatches = useCardLookMatches();
  const { suggestions: tidy } = useTidySuggestions();
  const { profiles } = useActiveProfile();
  const vault = useVault();
  const settings = useSettingsStore();
  const confirmSecurityChange = useSecuritySettingGate();
  const notificationPermission = useNotificationPermission();
  const [capability, setCapability] = useState<BiometricCapability | null>(null);
  const [biometricOn, setBiometricOn] = useState(false);
  const [picker, setPicker] = useState<Picker>(null);
  const [eraseOpen, setEraseOpen] = useState(false);
  const [eraseText, setEraseText] = useState('');
  const [erasing, setErasing] = useState(false);
  const [now] = useState(() => Date.now());

  useEffect(() => {
    void Promise.all([vault.getBiometricCapability(), vault.isBiometricEnabled()]).then(
      ([cap, enabled]) => {
        setCapability(cap);
        setBiometricOn(enabled);
      },
    );
    // Load once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const label = capability?.label ?? 'fingerprint';
  const method = label.charAt(0).toUpperCase() + label.slice(1);
  const backupStale =
    !settings.lastBackupAt || now - new Date(settings.lastBackupAt).getTime() > 30 * 86_400_000;
  const cardLook =
    cardThemes[settings.defaultCardThemeId as CardThemeId] ?? cardThemes[DEFAULT_CARD_THEME];

  const remindersSummary = !settings.remindersEnabled
    ? 'Off'
    : settings.billReminders
      ? `${settings.billLeadDays} day${settings.billLeadDays === 1 ? '' : 's'} before`
      : 'On';

  const toggleBiometrics = async (next: boolean) => {
    // Either way it changes who can open the vault: a fingerprint someone else added
    // to the phone would unlock it too.
    const reason = next ? `Turn on ${method} unlock` : `Turn off ${method} unlock`;
    if (!(await confirmSecurityChange(reason))) return;
    if (!next) {
      await vault.disableBiometrics();
      setBiometricOn(false);
      toast.show({ message: `${method} unlock turned off`, tone: 'info' });
      return;
    }
    try {
      const enabled = await vault.enableBiometrics(`Enable ${method} unlock`);
      setBiometricOn(enabled);
      if (enabled) toast.show({ message: `${method} unlock is on`, tone: 'success' });
    } catch {
      toast.show({ message: 'Not enabled.', tone: 'info' });
    }
  };

  const toggleReminders = async (next: boolean) => {
    settings.setRemindersEnabled(next);
    if (!next) return;
    const state = await notificationPermission.get();
    if (state === 'granted') return;
    const granted = state === 'undetermined' && (await notificationPermission.request());
    if (!granted) {
      toast.show({
        message: 'Allow notifications for Vaultlet in your phone settings',
        tone: 'info',
      });
    }
  };

  /** Turning one of these off weakens the vault, so it needs the vault PIN. */
  const guardedOff =
    (setter: (value: boolean) => void, reason: string) => async (next: boolean) => {
      if (!next && !(await confirmSecurityChange(reason))) return;
      setter(next);
    };

  /** Waiting longer (to lock, to clear the clipboard) weakens the vault too; shorter is free. */
  const guardedRaise =
    <T extends number>(current: T, setter: (value: T) => void, reason: string) =>
    async (next: T) => {
      if (next > current && !(await confirmSecurityChange(reason))) return;
      setter(next);
    };

  const erase = async () => {
    setErasing(true);
    try {
      if (!(await vault.erase())) {
        setErasing(false);
        return;
      }
      settings.setLastBackupAt(null);
      settings.clearRecentSearches();
    } catch {
      setErasing(false);
      toast.show({ message: "Couldn't erase. Try again.", tone: 'error' });
    }
  };

  const closePicker = () => setPicker(null);
  const ready = useAfterFirstFrame();

  return (
    <Screen scroll contentStyle={styles.content} edges={['top']}>
      <Animated.View entering={riseIn(0)}>
        <Text variant="title">Settings</Text>
      </Animated.View>

      <SettingsSection title="Security" index={1}>
        {capability?.available && (
          <>
            <SettingsRow
              icon={capability.kind === 'face' ? ScanFace : Fingerprint}
              label={`${method} unlock`}
            >
              <Switch
                value={biometricOn}
                onValueChange={toggleBiometrics}
                accessibilityLabel={`${method} unlock`}
              />
            </SettingsRow>
            <SettingsDivider />
          </>
        )}
        <SettingsRow
          icon={Timer}
          label="Auto-lock"
          value={labelOf(AUTO_LOCK_OPTIONS, settings.autoLockSeconds)}
          onPress={() => setPicker('autoLock')}
        />
        <SettingsDivider />
        <SettingsRow icon={Eye} label="Confirm before revealing">
          <Switch
            value={settings.revealRequiresAuth}
            onValueChange={guardedOff(
              settings.setRevealRequiresAuth,
              'Stop asking before showing numbers',
            )}
            accessibilityLabel="Confirm before revealing"
          />
        </SettingsRow>
        <SettingsDivider />
        <SettingsRow
          icon={KeyRound}
          label="Change PIN"
          onPress={() => router.push('/settings/change-pin')}
        />
      </SettingsSection>

      {/* Below the fold mounts a frame later, so the tab opens at once. */}
      {ready ? (
        <>
          <SettingsSection title="Privacy" index={2}>
            <SettingsRow icon={ShieldCheck} label="Block screenshots">
              <Switch
                value={settings.blockScreenshots}
                onValueChange={guardedOff(
                  settings.setBlockScreenshots,
                  'Allow screenshots of Vaultlet',
                )}
                accessibilityLabel="Block screenshots"
              />
            </SettingsRow>
            <SettingsDivider />
            <SettingsRow
              icon={ClipboardX}
              label="Clear copied numbers"
              value={labelOf(CLIPBOARD_OPTIONS, settings.clipboardClearSeconds)}
              onPress={() => setPicker('clipboard')}
            />
            <SettingsDivider />
            <SettingsRow icon={Bomb} label={`Erase after ${WIPE_AFTER_FAILURES} wrong PINs`}>
              <Switch
                value={settings.wipeAfterFailures}
                onValueChange={guardedOff(
                  settings.setWipeAfterFailures,
                  'Stop erasing after wrong PINs',
                )}
                accessibilityLabel={`Erase after ${WIPE_AFTER_FAILURES} wrong PINs`}
              />
            </SettingsRow>
            <SettingsDivider />
            <SettingsRow
              icon={FileText}
              label="Privacy policy"
              hint="Opens in your browser"
              onPress={() => void Linking.openURL(PRIVACY_POLICY_URL)}
            />
          </SettingsSection>

          <SettingsSection title="Reminders" index={3}>
            <SettingsRow
              icon={Bell}
              label="Reminders"
              value={remindersSummary}
              onPress={() => setPicker('reminders')}
            />
          </SettingsSection>

          <SettingsSection title="Appearance" index={4}>
            <SettingsRow
              icon={Palette}
              label="Theme"
              value={labelOf(THEME_OPTIONS, settings.themePreference)}
              onPress={() => setPicker('theme')}
            />
            <SettingsDivider />
            <SettingsRow
              icon={CreditCard}
              label="Default card look"
              value={cardLook.name}
              onPress={() => setPicker('cardLook')}
            />
            <SettingsDivider />
            <SettingsRow
              icon={Wand2}
              label="Match card looks"
              hint={
                lookMatches.count > 0
                  ? 'Dress cards like the real ones — by bank and card name.'
                  : 'Every card already has its matching look.'
              }
              value={lookMatches.count > 0 ? `${lookMatches.count} to update` : undefined}
              onPress={
                lookMatches.count > 0
                  ? () =>
                      lookMatches.apply.mutate(undefined, {
                        onSuccess: (updated) =>
                          toast.show({
                            message: `Updated ${updated} card${updated === 1 ? '' : 's'}`,
                            tone: 'success',
                          }),
                      })
                  : undefined
              }
            />
            <SettingsDivider />
            <SettingsRow icon={Vibrate} label="Haptics">
              <Switch
                value={settings.hapticsEnabled}
                onValueChange={settings.setHapticsEnabled}
                accessibilityLabel="Haptics"
              />
            </SettingsRow>
          </SettingsSection>

          <SettingsSection title="Data" index={5}>
            <SettingsRow
              icon={Users}
              label="Family"
              hint={
                profiles.length > 1
                  ? profiles.map((profile) => profile.name).join(', ')
                  : "Keep your family's cards and documents too."
              }
              onPress={() => router.push('/family')}
            />
            <SettingsDivider />
            <SettingsRow
              icon={Sparkles}
              label="Tidy up"
              hint={
                tidy.length > 0
                  ? 'Duplicates, old cards and documents without scans.'
                  : 'Nothing to tidy right now.'
              }
              value={tidy.length > 0 ? String(tidy.length) : undefined}
              onPress={() => router.push('/tidy')}
            />
            <SettingsDivider />
            <SettingsRow
              icon={Archive}
              label="Backup & restore"
              hint={backupHint(settings.lastBackupAt)}
              hintTone={backupStale ? 'warning' : 'inkMuted'}
              onPress={() => router.push('/settings/backup')}
            />
            <SettingsDivider />
            <SettingsRow
              icon={Trash2}
              tone="danger"
              label="Erase everything"
              onPress={() => {
                setEraseText('');
                setEraseOpen(true);
              }}
            />
          </SettingsSection>

          <Animated.View entering={riseIn(6, { stagger: 60 })} style={styles.footer}>
            <Button
              label="Lock Vaultlet now"
              icon={Lock}
              variant="glass"
              fullWidth
              onPress={vault.lock}
            />
            <View style={styles.about}>
              <Smartphone size={16} color={colors.inkSubtle} strokeWidth={1.6} />
              <Text variant="caption" color="inkSubtle" align="center">
                Vaultlet {Constants.expoConfig?.version} · Everything stays on this phone
              </Text>
            </View>
          </Animated.View>

          {IS_DEV_VARIANT && (
            <SettingsSection title="Developer" index={7}>
              <SettingsRow
                icon={Palette}
                label="Design system"
                onPress={() => router.push('/dev/playground')}
              />
              <SettingsDivider />
              <SettingsRow
                icon={Activity}
                label="Diagnostics"
                onPress={() => router.push('/dev/diagnostics')}
              />
              <SettingsDivider />
              <SettingsRow
                icon={CreditCard}
                label="Card looks"
                onPress={() => router.push('/dev/card-looks')}
              />
            </SettingsSection>
          )}
        </>
      ) : (
        <SettingsSkeleton />
      )}

      <OptionSheet
        visible={picker === 'autoLock'}
        title="Auto-lock"
        description="Lock Vaultlet this long after it leaves the screen."
        options={AUTO_LOCK_OPTIONS}
        value={settings.autoLockSeconds}
        onChange={guardedRaise(
          settings.autoLockSeconds,
          settings.setAutoLockSeconds,
          'Lock Vaultlet later',
        )}
        onClose={closePicker}
      />
      <OptionSheet
        visible={picker === 'clipboard'}
        title="Clear copied numbers"
        description="Copied card and ID numbers are wiped from the clipboard after this long."
        options={CLIPBOARD_OPTIONS}
        value={settings.clipboardClearSeconds}
        onChange={guardedRaise(
          settings.clipboardClearSeconds,
          settings.setClipboardClearSeconds,
          'Keep copied numbers longer',
        )}
        onClose={closePicker}
      />
      <OptionSheet
        visible={picker === 'theme'}
        title="Theme"
        options={THEME_OPTIONS}
        value={settings.themePreference}
        onChange={settings.setThemePreference}
        onClose={closePicker}
      />
      <CardLookSheet
        visible={picker === 'cardLook'}
        value={settings.defaultCardThemeId}
        onChange={settings.setDefaultCardThemeId}
        onClose={closePicker}
      />
      <RemindersSheet
        visible={picker === 'reminders'}
        values={settings}
        onToggleReminders={(next) => void toggleReminders(next)}
        onBillReminders={settings.setBillReminders}
        onBillLeadDays={settings.setBillLeadDays}
        onCardExpiry={settings.setCardExpiryReminders}
        onDocumentExpiry={settings.setDocumentExpiryReminders}
        onOpenUpcoming={() => {
          closePicker();
          router.push('/reminders');
        }}
        onClose={closePicker}
      />

      <Sheet visible={eraseOpen} onClose={() => setEraseOpen(false)} title="Erase everything?">
        <View style={styles.sheetBody}>
          <Text color="inkMuted">
            All cards, documents, photos, reminders and your PIN are deleted from this phone. This
            can’t be undone — only a backup file can bring them back.
          </Text>
          <TextField
            label={`Type ${ERASE_WORD} to confirm`}
            value={eraseText}
            onChangeText={setEraseText}
            autoCapitalize="characters"
            autoCorrect={false}
          />
          <Button
            label="Erase everything"
            icon={Trash2}
            variant="danger"
            fullWidth
            loading={erasing}
            disabled={eraseText.trim().toUpperCase() !== ERASE_WORD}
            onPress={erase}
          />
          <Button label="Cancel" variant="ghost" fullWidth onPress={() => setEraseOpen(false)} />
        </View>
      </Sheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  skeleton: { gap: 12 },
  content: { gap: 22, paddingTop: 16, paddingBottom: TAB_BAR_CLEARANCE },
  footer: { gap: 14, alignItems: 'stretch' },
  about: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  sheetBody: { gap: 14 },
});

/** Placeholder rows while the rest of Settings mounts. */
function SettingsSkeleton() {
  return (
    <View style={styles.skeleton}>
      <Skeleton height={14} width={90} radius="sm" />
      <Skeleton height={190} radius="lg" />
      <Skeleton height={14} width={110} radius="sm" />
      <Skeleton height={130} radius="lg" />
    </View>
  );
}
