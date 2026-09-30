import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import {
  ArrowLeft,
  Bell,
  Copy,
  CreditCard,
  Eye,
  EyeOff,
  FileText,
  Gauge,
  Nfc,
  Plus,
  Settings,
  Share2,
  Snowflake,
  Star,
} from 'lucide-react-native';
import { type ReactNode, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import {
  Button,
  cardThemeList,
  Chip,
  Divider,
  GlassSurface,
  IconButton,
  ProgressBar,
  Screen,
  Sheet,
  Skeleton,
  Switch,
  Text,
  TextField,
  type ThemePreference,
  useTheme,
  useToast,
} from '@/design-system';
import { useSettingsStore } from '@/stores/settingsStore';

/** Dev-only: every design-system primitive, in the active theme. */
export default function PlaygroundScreen() {
  const { colors, radius } = useTheme();
  const toast = useToast();
  const themePreference = useSettingsStore((state) => state.themePreference);
  const setThemePreference = useSettingsStore((state) => state.setThemePreference);
  const hapticsEnabled = useSettingsStore((state) => state.hapticsEnabled);
  const setHapticsEnabled = useSettingsStore((state) => state.setHapticsEnabled);
  const blockScreenshots = useSettingsStore((state) => state.blockScreenshots);
  const setBlockScreenshots = useSettingsStore((state) => state.setBlockScreenshots);

  const [cardName, setCardName] = useState('');
  const [cardNumber, setCardNumber] = useState('');
  const [cvv, setCvv] = useState('');
  const [cvvVisible, setCvvVisible] = useState(false);
  const [cardNumberError, setCardNumberError] = useState<string>();
  const [filter, setFilter] = useState('All');
  const [frozen, setFrozen] = useState(false);
  const [autoLock, setAutoLock] = useState(true);
  const [loading, setLoading] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);

  let sectionIndex = 0;
  const section = (title: string, children: ReactNode) => (
    <Animated.View
      key={title}
      entering={FadeInDown.delay(60 * sectionIndex++)
        .springify()
        .damping(20)}
      style={styles.section}
    >
      <Text variant="overline" color="inkMuted" uppercase>
        {title}
      </Text>
      {children}
    </Animated.View>
  );

  return (
    <Screen scroll contentStyle={styles.content}>
      <View style={styles.header}>
        <IconButton icon={ArrowLeft} accessibilityLabel="Back" onPress={() => router.back()} />
        <Text variant="title">Design system</Text>
        <IconButton icon={Bell} accessibilityLabel="Notifications" badge />
      </View>

      {section(
        'Theme',
        <>
          <View style={styles.row}>
            {(['system', 'light', 'dark'] as ThemePreference[]).map((option) => (
              <Chip
                key={option}
                label={option[0]!.toUpperCase() + option.slice(1)}
                selected={themePreference === option}
                onPress={() => setThemePreference(option)}
              />
            ))}
          </View>
          <SettingRow label="Haptics">
            <Switch
              value={hapticsEnabled}
              onValueChange={setHapticsEnabled}
              accessibilityLabel="Haptics"
            />
          </SettingRow>
          <SettingRow label="Block screenshots">
            <Switch
              value={blockScreenshots}
              onValueChange={setBlockScreenshots}
              accessibilityLabel="Block screenshots"
            />
          </SettingRow>
        </>,
      )}

      {section(
        'Typography',
        <View style={styles.stackSm}>
          <Text variant="display">Your Card{'\n'}Your Control</Text>
          <Text variant="title">Cards</Text>
          <Text variant="headline">Card information</Text>
          <Text variant="figure" tabular>
            ₹56,751.23
          </Text>
          <Text>Manage your credit cards and documents securely, all offline.</Text>
          <Text variant="label" color="inkMuted">
            Transaction limit
          </Text>
          <Text variant="caption" color="inkSubtle">
            Last updated 2 min ago
          </Text>
        </View>,
      )}

      {section(
        'Colors',
        <View style={styles.swatches}>
          {(
            [
              'primary',
              'ink',
              'inkMuted',
              'success',
              'warning',
              'danger',
              'surfaceStrong',
              'canvasDeep',
            ] as const
          ).map((key) => (
            <View key={key} style={styles.swatchItem}>
              <View
                style={[
                  styles.swatch,
                  {
                    backgroundColor: colors[key],
                    borderColor: colors.hairline,
                    borderRadius: radius.sm,
                  },
                ]}
              />
              <Text variant="caption" color="inkMuted" numberOfLines={1}>
                {key}
              </Text>
            </View>
          ))}
        </View>,
      )}

      {section(
        'Glass surface',
        <GlassSurface style={styles.balanceCard} elevation="lifted">
          <View style={styles.stackXs}>
            <Text variant="label" color="inkMuted">
              Available balance
            </Text>
            <Text variant="figure" tabular>
              ₹56,751.23
            </Text>
          </View>
          <LinearGradient
            colors={cardThemeList[0]!.colors}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={[styles.miniCard, { borderRadius: radius.sm }]}
          />
        </GlassSurface>,
      )}

      {section(
        'Buttons',
        <View style={styles.stackSm}>
          <View style={styles.row}>
            <Button label="Skip" variant="glass" style={styles.flex} />
            <Button label="Get Started" style={styles.flex} />
          </View>
          <Button
            label="Share card details"
            variant="glass"
            icon={Share2}
            fullWidth
            onPress={() => toast.show({ message: 'Share sheet would open', tone: 'info' })}
          />
          <View style={styles.row}>
            <Button
              label={loading ? 'Saving' : 'Save'}
              loading={loading}
              onPress={() => {
                setLoading(true);
                setTimeout(() => setLoading(false), 1500);
              }}
              style={styles.flex}
            />
            <Button label="Delete" variant="danger" style={styles.flex} />
          </View>
          <View style={styles.row}>
            <Button label="Small" size="sm" variant="glass" />
            <Button label="Ghost link" size="sm" variant="ghost" />
            <Button label="Disabled" size="sm" disabled />
          </View>
        </View>,
      )}

      {section(
        'Card actions',
        <View style={styles.actionRow}>
          {[
            { icon: Nfc, label: 'NFC Off' },
            { icon: Gauge, label: 'Card Limit' },
            {
              icon: Snowflake,
              label: frozen ? 'Unfreeze' : 'Freeze Card',
              onPress: () => setFrozen((f) => !f),
            },
            { icon: Settings, label: 'Setting' },
          ].map((action) => (
            <View key={action.label} style={styles.action}>
              <IconButton
                icon={action.icon}
                accessibilityLabel={action.label}
                size={60}
                variant={action.label === 'Unfreeze' ? 'primary' : 'glass'}
                onPress={action.onPress}
              />
              <Text variant="caption" color="inkMuted">
                {action.label}
              </Text>
            </View>
          ))}
        </View>,
      )}

      {section(
        'Progress',
        <GlassSurface style={styles.panel}>
          <View style={styles.spaceBetween}>
            <Text variant="label" color="inkMuted">
              Transaction limit
            </Text>
            <Text variant="label" tabular>
              ₹6,400 / ₹10,000
            </Text>
          </View>
          <ProgressBar value={0.64} accessibilityLabel="Transaction limit used" />
          <ProgressBar value={0.32} striped={false} tone="success" height={8} delay={150} />
          <ProgressBar value={0.88} striped={false} tone="danger" height={8} delay={300} />
        </GlassSurface>,
      )}

      {section(
        'Inputs',
        <View style={styles.stackMd}>
          <TextField
            label="Card name"
            value={cardName}
            onChangeText={setCardName}
            autoCapitalize="words"
            returnKeyType="next"
          />
          <TextField
            label="Card number"
            value={cardNumber}
            onChangeText={(value) => {
              setCardNumber(value);
              setCardNumberError(undefined);
            }}
            format={groupDigits}
            keyboardType="number-pad"
            maxLength={19}
            error={cardNumberError}
            helper="Try validating with fewer than 16 digits"
            accessory={<CreditCard size={20} color={colors.inkMuted} strokeWidth={1.7} />}
          />
          <TextField
            label="CVV"
            value={cvv}
            onChangeText={setCvv}
            keyboardType="number-pad"
            maxLength={4}
            secureTextEntry={!cvvVisible}
            accessory={
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={cvvVisible ? 'Hide CVV' : 'Show CVV'}
                hitSlop={10}
                onPress={() => setCvvVisible((visible) => !visible)}
              >
                {cvvVisible ? (
                  <EyeOff size={20} color={colors.inkMuted} strokeWidth={1.7} />
                ) : (
                  <Eye size={20} color={colors.inkMuted} strokeWidth={1.7} />
                )}
              </Pressable>
            }
          />
          <Button
            label="Validate card number"
            variant="glass"
            onPress={() =>
              setCardNumberError(
                cardNumber.replace(/\s/g, '').length < 16
                  ? 'Card number must be 16 digits.'
                  : undefined,
              )
            }
          />
        </View>,
      )}

      {section(
        'Chips',
        <View style={styles.rowWrap}>
          {[
            { label: 'All' },
            { label: 'Cards', icon: CreditCard },
            { label: 'Documents', icon: FileText },
            { label: 'Favourites', icon: Star },
          ].map((chip) => (
            <Chip
              key={chip.label}
              label={chip.label}
              icon={chip.icon}
              selected={filter === chip.label}
              onPress={() => setFilter(chip.label)}
            />
          ))}
        </View>,
      )}

      {section(
        'Switches',
        <GlassSurface style={styles.panel}>
          <SettingRow label="Auto-lock">
            <Switch value={autoLock} onValueChange={setAutoLock} accessibilityLabel="Auto-lock" />
          </SettingRow>
          <Divider />
          <SettingRow label="Freeze card">
            <Switch value={frozen} onValueChange={setFrozen} accessibilityLabel="Freeze card" />
          </SettingRow>
        </GlassSurface>,
      )}

      {section(
        'Skeleton',
        <View style={styles.skeletonRow}>
          <Skeleton width={56} height={56} radius="md" />
          <View style={[styles.flex, styles.stackSm]}>
            <Skeleton height={14} width="70%" />
            <Skeleton height={12} width="45%" />
          </View>
        </View>,
      )}

      {section(
        'Card themes',
        <View style={styles.themeGrid}>
          {cardThemeList.map((theme) => (
            <View key={theme.id} style={styles.themeItem}>
              <LinearGradient
                colors={theme.colors}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={[styles.themeCard, { borderRadius: radius.sm }]}
              >
                <Text variant="caption" style={{ color: theme.foreground }}>
                  VISA
                </Text>
              </LinearGradient>
              <Text variant="caption" color="inkMuted">
                {theme.name}
              </Text>
            </View>
          ))}
        </View>,
      )}

      {section(
        'Feedback',
        <View style={styles.stackSm}>
          <View style={styles.row}>
            <Button
              label="Copy"
              size="sm"
              variant="glass"
              icon={Copy}
              onPress={() =>
                toast.show({
                  message: 'Card number copied · clears soon',
                  tone: 'success',
                  icon: Copy,
                  countdown: true,
                  duration: 5000,
                })
              }
            />
            <Button
              label="Error"
              size="sm"
              variant="glass"
              onPress={() => toast.show({ message: 'Wrong PIN. Try again.', tone: 'error' })}
            />
            <Button label="Open sheet" size="sm" icon={Plus} onPress={() => setSheetOpen(true)} />
          </View>
        </View>,
      )}

      <Sheet visible={sheetOpen} onClose={() => setSheetOpen(false)} title="Add new">
        <View style={styles.stackSm}>
          <Button
            label="Add card"
            icon={CreditCard}
            fullWidth
            onPress={() => setSheetOpen(false)}
          />
          <Button
            label="Add document"
            icon={FileText}
            variant="glass"
            fullWidth
            onPress={() => setSheetOpen(false)}
          />
          <Text variant="caption" color="inkMuted" align="center">
            Drag down or tap outside to close
          </Text>
        </View>
      </Sheet>
    </Screen>
  );
}

function SettingRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={styles.spaceBetween}>
      <Text>{label}</Text>
      {children}
    </View>
  );
}

function groupDigits(raw: string): string {
  return raw
    .replace(/\D/g, '')
    .slice(0, 16)
    .replace(/(\d{4})(?=\d)/g, '$1 ');
}

const styles = StyleSheet.create({
  content: { paddingBottom: 48, gap: 28 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 8,
  },
  section: { gap: 12 },
  flex: { flex: 1 },
  row: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  rowWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  spaceBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  stackXs: { gap: 4 },
  stackSm: { gap: 10 },
  stackMd: { gap: 14 },
  swatches: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  swatchItem: { width: 72, gap: 4 },
  swatch: { height: 44, borderWidth: StyleSheet.hairlineWidth },
  balanceCard: {
    padding: 20,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  miniCard: { width: 96, height: 60 },
  panel: { padding: 18, gap: 14 },
  actionRow: { flexDirection: 'row', justifyContent: 'space-between' },
  action: { alignItems: 'center', gap: 8 },
  skeletonRow: { flexDirection: 'row', gap: 14, alignItems: 'center' },
  themeGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  themeItem: { gap: 6, width: '22%' },
  themeCard: { aspectRatio: 1.586, padding: 8, justifyContent: 'flex-end', alignItems: 'flex-end' },
});
