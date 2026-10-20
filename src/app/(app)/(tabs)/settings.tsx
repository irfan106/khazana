import Constants from 'expo-constants';
import { router } from 'expo-router';
import {
  Activity,
  Archive,
  Bell,
  Bomb,
  CalendarClock,
  ChevronRight,
  ClipboardX,
  CreditCard,
  Eye,
  FileText,
  Fingerprint,
  KeyRound,
  ListChecks,
  Lock,
  type LucideIcon,
  Palette,
  ScanFace,
  ShieldCheck,
  Smartphone,
  Timer,
  Trash2,
  Vibrate,
} from 'lucide-react-native';
import { type ReactNode, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { TAB_BAR_CLEARANCE } from '@/components/common';
import { IS_DEV_VARIANT } from '@/constants/config';
import {
  Button,
  Chip,
  Divider,
  GlassSurface,
  PressableScale,
  riseIn,
  Screen,
  Sheet,
  Switch,
  Text,
  TextField,
  type ThemePreference,
  useTheme,
  useToast,
} from '@/design-system';
import { useNotificationPermission } from '@/hooks/useReminders';
import { useVault } from '@/hooks/useVault';
import type { BiometricCapability } from '@/services/auth';
import {
  type AutoLockSeconds,
  useSettingsStore,
  WIPE_AFTER_FAILURES,
} from '@/stores/settingsStore';

const AUTO_LOCK_OPTIONS: { value: AutoLockSeconds; label: string }[] = [
  { value: 0, label: 'Immediately' },
  { value: 30, label: '30 sec' },
  { value: 60, label: '1 min' },
  { value: 300, label: '5 min' },
  { value: 900, label: '15 min' },
];

const CLIPBOARD_OPTIONS = [
  { value: 15, label: '15 sec' },
  { value: 45, label: '45 sec' },
  { value: 90, label: '90 sec' },
];

const LEAD_OPTIONS = [1, 3, 5, 7];

const THEME_OPTIONS: { value: ThemePreference; label: string }[] = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
];

const ERASE_WORD = 'DELETE';

const enter = (index: number) => riseIn(index, { stagger: 60 });

function backupHint(iso: string | null): string {
  if (!iso) return 'No backup yet';
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
  if (days === 0) return 'Last backup today';
  return `Last backup ${days === 1 ? 'yesterday' : `${days} days ago`}`;
}

export default function SettingsScreen() {
  const toast = useToast();
  const vault = useVault();
  const settings = useSettingsStore();
  const notificationPermission = useNotificationPermission();
  const [capability, setCapability] = useState<BiometricCapability | null>(null);
  const [biometricOn, setBiometricOn] = useState(false);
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

  const toggleBiometrics = async (next: boolean) => {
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

  const erase = async () => {
    setErasing(true);
    try {
      await vault.wipe();
      settings.setLastBackupAt(null);
      settings.clearRecentSearches();
    } catch {
      setErasing(false);
      toast.show({ message: "Couldn't erase. Try again.", tone: 'error' });
    }
  };

  return (
    <Screen scroll contentStyle={styles.content} edges={['top']}>
      <Animated.View entering={enter(0)}>
        <Text variant="title">Settings</Text>
      </Animated.View>

      <Section title="Security" index={1}>
        <Row icon={Lock} label="Lock now" onPress={vault.lock} chevron />
        <Divider inset={52} />
        {capability?.available && (
          <>
            <Row
              icon={capability.kind === 'face' ? ScanFace : Fingerprint}
              label={`${method} unlock`}
            >
              <Switch
                value={biometricOn}
                onValueChange={toggleBiometrics}
                accessibilityLabel={`${method} unlock`}
              />
            </Row>
            <Divider inset={52} />
          </>
        )}
        <Row
          icon={KeyRound}
          label="Change PIN"
          onPress={() => router.push('/settings/change-pin')}
          chevron
        />
        <Divider inset={52} />
        <Row icon={Eye} label="Confirm before revealing" hint="Ask for biometrics to show numbers">
          <Switch
            value={settings.revealRequiresAuth}
            onValueChange={settings.setRevealRequiresAuth}
            accessibilityLabel="Confirm before revealing"
          />
        </Row>
        <Divider inset={52} />
        <Row icon={ShieldCheck} label="Block screenshots" hint="Also hides Vaultlet in recent apps">
          <Switch
            value={settings.blockScreenshots}
            onValueChange={settings.setBlockScreenshots}
            accessibilityLabel="Block screenshots"
          />
        </Row>
        <Divider inset={52} />
        <Row icon={Timer} label="Auto-lock" hint="After Vaultlet leaves the screen" />
        <ChipRow>
          {AUTO_LOCK_OPTIONS.map((option) => (
            <Chip
              key={option.value}
              label={option.label}
              selected={settings.autoLockSeconds === option.value}
              onPress={() => settings.setAutoLockSeconds(option.value)}
            />
          ))}
        </ChipRow>
        <Divider inset={52} />
        <Row icon={ClipboardX} label="Clear copied numbers" hint="Clipboard is wiped after" />
        <ChipRow>
          {CLIPBOARD_OPTIONS.map((option) => (
            <Chip
              key={option.value}
              label={option.label}
              selected={settings.clipboardClearSeconds === option.value}
              onPress={() => settings.setClipboardClearSeconds(option.value)}
            />
          ))}
        </ChipRow>
        <Divider inset={52} />
        <Row
          icon={Bomb}
          label={`Erase after ${WIPE_AFTER_FAILURES} wrong PINs`}
          hint="Protects against someone guessing"
        >
          <Switch
            value={settings.wipeAfterFailures}
            onValueChange={settings.setWipeAfterFailures}
            accessibilityLabel={`Erase after ${WIPE_AFTER_FAILURES} wrong PINs`}
          />
        </Row>
      </Section>

      <Section title="Reminders" index={2}>
        <Row icon={Bell} label="Reminders" hint="Local notifications, nothing leaves the phone">
          <Switch
            value={settings.remindersEnabled}
            onValueChange={toggleReminders}
            accessibilityLabel="Reminders"
          />
        </Row>
        {settings.remindersEnabled && (
          <>
            <Divider inset={52} />
            <Row icon={CalendarClock} label="Bill due dates">
              <Switch
                value={settings.billReminders}
                onValueChange={settings.setBillReminders}
                accessibilityLabel="Bill due dates"
              />
            </Row>
            {settings.billReminders && (
              <ChipRow>
                {LEAD_OPTIONS.map((days) => (
                  <Chip
                    key={days}
                    label={`${days} day${days === 1 ? '' : 's'} before`}
                    selected={settings.billLeadDays === days}
                    onPress={() => settings.setBillLeadDays(days)}
                  />
                ))}
              </ChipRow>
            )}
            <Divider inset={52} />
            <Row icon={CreditCard} label="Card expiry" hint="A month before it expires">
              <Switch
                value={settings.cardExpiryReminders}
                onValueChange={settings.setCardExpiryReminders}
                accessibilityLabel="Card expiry"
              />
            </Row>
            <Divider inset={52} />
            <Row icon={FileText} label="Document expiry" hint="90, 30 and 7 days before">
              <Switch
                value={settings.documentExpiryReminders}
                onValueChange={settings.setDocumentExpiryReminders}
                accessibilityLabel="Document expiry"
              />
            </Row>
          </>
        )}
        <Divider inset={52} />
        <Row
          icon={ListChecks}
          label="Upcoming reminders"
          onPress={() => router.push('/reminders')}
          chevron
        />
      </Section>

      <Section title="Backup" index={3}>
        <Row
          icon={Archive}
          label="Backup & restore"
          hint={backupHint(settings.lastBackupAt)}
          hintTone={backupStale ? 'warning' : 'inkMuted'}
          onPress={() => router.push('/settings/backup')}
          chevron
        />
      </Section>

      <Section title="Appearance" index={4}>
        <Row icon={Palette} label="Theme" />
        <ChipRow>
          {THEME_OPTIONS.map((option) => (
            <Chip
              key={option.value}
              label={option.label}
              selected={settings.themePreference === option.value}
              onPress={() => settings.setThemePreference(option.value)}
            />
          ))}
        </ChipRow>
        <Divider inset={52} />
        <Row icon={Vibrate} label="Haptics">
          <Switch
            value={settings.hapticsEnabled}
            onValueChange={settings.setHapticsEnabled}
            accessibilityLabel="Haptics"
          />
        </Row>
      </Section>

      <Section title="Danger zone" index={5}>
        <Row
          icon={Trash2}
          tone="danger"
          label="Erase everything"
          hint="Deletes all cards, documents and keys"
          onPress={() => {
            setEraseText('');
            setEraseOpen(true);
          }}
          chevron
        />
      </Section>

      {IS_DEV_VARIANT && (
        <Section title="Developer" index={6}>
          <Row
            icon={Palette}
            label="Design system"
            onPress={() => router.push('/dev/playground')}
            chevron
          />
          <Divider inset={52} />
          <Row
            icon={Activity}
            label="Diagnostics"
            onPress={() => router.push('/dev/diagnostics')}
            chevron
          />
        </Section>
      )}

      <Animated.View entering={enter(7)} style={styles.about}>
        <Smartphone size={16} color={useTheme().colors.inkSubtle} strokeWidth={1.6} />
        <Text variant="caption" color="inkSubtle" align="center">
          Vaultlet {Constants.expoConfig?.version} · Everything stays on this phone
        </Text>
      </Animated.View>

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

function Section({
  title,
  index,
  children,
}: {
  title: string;
  index: number;
  children: ReactNode;
}) {
  return (
    <Animated.View entering={enter(index)} style={styles.section}>
      <Text variant="overline" color="inkMuted" uppercase style={styles.sectionTitle}>
        {title}
      </Text>
      <GlassSurface style={styles.panel}>{children}</GlassSurface>
    </Animated.View>
  );
}

function ChipRow({ children }: { children: ReactNode }) {
  return <View style={styles.chips}>{children}</View>;
}

function Row({
  icon: Icon,
  label,
  hint,
  hintTone = 'inkMuted',
  tone = 'primary',
  onPress,
  chevron,
  children,
}: {
  icon: LucideIcon;
  label: string;
  hint?: string;
  hintTone?: 'inkMuted' | 'warning';
  tone?: 'primary' | 'danger';
  onPress?: () => void;
  chevron?: boolean;
  children?: ReactNode;
}) {
  const { colors } = useTheme();
  const content = (
    <View style={styles.row}>
      <View
        style={[
          styles.rowIcon,
          { backgroundColor: tone === 'danger' ? colors.dangerSoft : colors.primarySoft },
        ]}
      >
        <Icon
          size={18}
          color={tone === 'danger' ? colors.danger : colors.primary}
          strokeWidth={1.7}
        />
      </View>
      <View style={styles.rowText}>
        <Text color={tone === 'danger' ? 'danger' : 'ink'}>{label}</Text>
        {hint && (
          <Text variant="caption" color={hintTone}>
            {hint}
          </Text>
        )}
      </View>
      {children}
      {chevron && <ChevronRight size={18} color={colors.inkSubtle} strokeWidth={1.7} />}
    </View>
  );

  return onPress ? (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      scaleTo={0.98}
    >
      {content}
    </PressableScale>
  ) : (
    content
  );
}

const styles = StyleSheet.create({
  content: { gap: 22, paddingTop: 16, paddingBottom: TAB_BAR_CLEARANCE },
  section: { gap: 10 },
  sectionTitle: { paddingHorizontal: 4 },
  panel: { paddingHorizontal: 16, paddingVertical: 6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 12 },
  rowIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowText: { flex: 1, gap: 2 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingBottom: 12, paddingLeft: 50 },
  about: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  sheetBody: { gap: 12 },
});
