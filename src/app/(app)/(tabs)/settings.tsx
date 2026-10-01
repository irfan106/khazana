import Constants from 'expo-constants';
import { router } from 'expo-router';
import {
  Activity,
  ChevronRight,
  Fingerprint,
  Lock,
  type LucideIcon,
  Palette,
  ScanFace,
  ShieldCheck,
  Smartphone,
  Timer,
  Vibrate,
} from 'lucide-react-native';
import { type ReactNode, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { TAB_BAR_CLEARANCE } from '@/components/common';
import { IS_DEV_VARIANT } from '@/constants/config';
import {
  Chip,
  Divider,
  GlassSurface,
  PressableScale,
  riseIn,
  Screen,
  Switch,
  Text,
  type ThemePreference,
  useTheme,
  useToast,
} from '@/design-system';
import { useVault } from '@/hooks/useVault';
import type { BiometricCapability } from '@/services/auth';
import { type AutoLockSeconds, useSettingsStore } from '@/stores/settingsStore';

const AUTO_LOCK_OPTIONS: { value: AutoLockSeconds; label: string }[] = [
  { value: 0, label: 'Immediately' },
  { value: 30, label: '30 sec' },
  { value: 60, label: '1 min' },
  { value: 300, label: '5 min' },
  { value: 900, label: '15 min' },
];

const THEME_OPTIONS: { value: ThemePreference; label: string }[] = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
];

const enter = (index: number) => riseIn(index, { stagger: 60 });

export default function SettingsScreen() {
  const toast = useToast();
  const vault = useVault();
  const settings = useSettingsStore();
  const [capability, setCapability] = useState<BiometricCapability | null>(null);
  const [biometricOn, setBiometricOn] = useState(false);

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
        <Row icon={ShieldCheck} label="Block screenshots" hint="Also hides Khazana in recent apps">
          <Switch
            value={settings.blockScreenshots}
            onValueChange={settings.setBlockScreenshots}
            accessibilityLabel="Block screenshots"
          />
        </Row>
        <Divider inset={52} />
        <Row icon={Timer} label="Auto-lock" hint="After Khazana leaves the screen" />
        <View style={styles.chips}>
          {AUTO_LOCK_OPTIONS.map((option) => (
            <Chip
              key={option.value}
              label={option.label}
              selected={settings.autoLockSeconds === option.value}
              onPress={() => settings.setAutoLockSeconds(option.value)}
            />
          ))}
        </View>
      </Section>

      <Section title="Appearance" index={2}>
        <Row icon={Palette} label="Theme" />
        <View style={styles.chips}>
          {THEME_OPTIONS.map((option) => (
            <Chip
              key={option.value}
              label={option.label}
              selected={settings.themePreference === option.value}
              onPress={() => settings.setThemePreference(option.value)}
            />
          ))}
        </View>
        <Divider inset={52} />
        <Row icon={Vibrate} label="Haptics">
          <Switch
            value={settings.hapticsEnabled}
            onValueChange={settings.setHapticsEnabled}
            accessibilityLabel="Haptics"
          />
        </Row>
      </Section>

      {IS_DEV_VARIANT && (
        <Section title="Developer" index={3}>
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

      <Animated.View entering={enter(4)} style={styles.about}>
        <Smartphone size={16} color={useTheme().colors.inkSubtle} strokeWidth={1.6} />
        <Text variant="caption" color="inkSubtle" align="center">
          Khazana {Constants.expoConfig?.version} · Everything stays on this phone
        </Text>
      </Animated.View>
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

function Row({
  icon: Icon,
  label,
  hint,
  onPress,
  chevron,
  children,
}: {
  icon: LucideIcon;
  label: string;
  hint?: string;
  onPress?: () => void;
  chevron?: boolean;
  children?: ReactNode;
}) {
  const { colors } = useTheme();
  const content = (
    <View style={styles.row}>
      <View style={[styles.rowIcon, { backgroundColor: colors.primarySoft }]}>
        <Icon size={18} color={colors.primary} strokeWidth={1.7} />
      </View>
      <View style={styles.rowText}>
        <Text>{label}</Text>
        {hint && (
          <Text variant="caption" color="inkMuted">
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
});
