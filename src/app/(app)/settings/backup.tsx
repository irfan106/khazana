import { router } from 'expo-router';
import {
  ArchiveRestore,
  ChevronLeft,
  CloudOff,
  FileLock2,
  FolderDown,
  KeyRound,
  type LucideIcon,
  Share2,
  ShieldAlert,
} from 'lucide-react-native';
import { type ReactNode, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  Button,
  fadeIn,
  GlassSurface,
  IconButton,
  ProgressBar,
  riseIn,
  Screen,
  SCREEN_GUTTER,
  Text,
  TextField,
  useTheme,
  useToast,
} from '@/design-system';
import {
  type BackupBundle,
  type BackupDestination,
  backupErrorReason,
  MIN_PASSPHRASE_LENGTH,
  useBackup,
} from '@/hooks/useBackup';
import { useSettingsStore } from '@/stores/settingsStore';
import { formatLongDate } from '@/utils/dates';
import { MIN_BACKUP_STRENGTH, passphraseStrength, STRENGTH_LABELS } from '@/utils/passphrase';

const NUDGE_DAYS = 30;

const plural = (count: number, noun: string) => `${count} ${noun}${count === 1 ? '' : 's'}`;

const ERROR_MESSAGES: Record<string, string> = {
  'not-a-backup': "That file isn't a Vaultlet backup.",
  'unsupported-version': 'This backup was made by a newer version of Vaultlet.',
  'wrong-passphrase': 'Wrong passphrase, or the file is damaged.',
  'invalid-contents': 'This backup is damaged and can’t be restored.',
  'files-pending': 'Restored. Some files will finish loading the next time you unlock.',
};

function lastBackupLabel(iso: string | null): { text: string; stale: boolean } {
  if (!iso) return { text: 'No backup yet', stale: true };
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
  const when = days === 0 ? 'today' : days === 1 ? 'yesterday' : `${days} days ago`;
  return { text: `Last backup ${when}`, stale: days >= NUDGE_DAYS };
}

type ExportStep = 'idle' | 'form' | 'working';
type ImportStep =
  | { step: 'idle' }
  | { step: 'passphrase'; bytes: Uint8Array }
  | { step: 'preview'; bundle: BackupBundle }
  | { step: 'working' };

export default function BackupScreen() {
  const insets = useSafeAreaInsets();
  const { colors, haptics } = useTheme();
  const toast = useToast();
  const backup = useBackup();
  const lastBackupAt = useSettingsStore((state) => state.lastBackupAt);
  const last = lastBackupLabel(lastBackupAt);

  const [exportStep, setExportStep] = useState<ExportStep>('idle');
  const [passphrase, setPassphrase] = useState('');
  const [confirm, setConfirm] = useState('');
  const [importState, setImportState] = useState<ImportStep>({ step: 'idle' });
  const [importPassphrase, setImportPassphrase] = useState('');
  const [importError, setImportError] = useState<string | null>(null);
  const [unlocking, setUnlocking] = useState(false);
  const [confirmReplace, setConfirmReplace] = useState(false);

  const strength = passphraseStrength(passphrase, MIN_PASSPHRASE_LENGTH, backup.ownerNames);
  const mismatch = confirm.length > 0 && confirm !== passphrase;
  const strongEnough = strength >= MIN_BACKUP_STRENGTH;
  // The meter only advises: any passphrase of the minimum length is accepted.
  const longEnough = passphrase.length >= MIN_PASSPHRASE_LENGTH;
  const canExport = longEnough && confirm === passphrase;

  const runExport = async (destination: BackupDestination) => {
    setExportStep('working');
    try {
      const { counts, saved } = await backup.exportBackupFile(passphrase, destination);
      if (!saved) {
        setExportStep('form');
        return;
      }
      toast.show({
        message: `Backup ${destination === 'folder' ? 'saved' : 'ready'} · ${plural(counts.cards, 'card')}, ${plural(counts.documents, 'document')}`,
        tone: 'success',
      });
      setPassphrase('');
      setConfirm('');
      setExportStep('idle');
    } catch {
      toast.show({ message: "Couldn't create the backup. Try again.", tone: 'error' });
      setExportStep('form');
    }
  };

  const pickFile = async () => {
    setImportError(null);
    try {
      const bytes = await backup.pickFile();
      if (bytes) setImportState({ step: 'passphrase', bytes });
    } catch (error) {
      setImportError(ERROR_MESSAGES[backupErrorReason(error) ?? ''] ?? "Couldn't read that file.");
    }
  };

  const unlockFile = async () => {
    if (importState.step !== 'passphrase') return;
    setUnlocking(true);
    setImportError(null);
    try {
      const bundle = await backup.open(importState.bytes, importPassphrase);
      haptics.notify('success');
      setImportPassphrase('');
      setImportState({ step: 'preview', bundle });
    } catch (error) {
      haptics.notify('error');
      setImportError(ERROR_MESSAGES[backupErrorReason(error) ?? ''] ?? 'Something went wrong.');
    } finally {
      setUnlocking(false);
    }
  };

  const restore = async (mode: 'merge' | 'replace') => {
    if (importState.step !== 'preview') return;
    if (mode === 'replace' && !confirmReplace) {
      haptics.notify('warning');
      setConfirmReplace(true);
      return;
    }
    const { bundle } = importState;
    setImportState({ step: 'working' });
    try {
      const added = await backup.restore(bundle, mode);
      if (!added) {
        // Cancelled the PIN prompt: back to the choice, nothing changed.
        setImportState({ step: 'preview', bundle });
        return;
      }
      toast.show({
        message:
          mode === 'replace'
            ? 'Vault restored from backup'
            : `Added ${plural(added.cards, 'card')} and ${plural(added.documents, 'document')}`,
        tone: 'success',
      });
      setImportState({ step: 'idle' });
      setConfirmReplace(false);
    } catch (error) {
      if (backupErrorReason(error) === 'files-pending') {
        // The records are in; only moving some files in is left for the next unlock.
        toast.show({ message: ERROR_MESSAGES['files-pending']!, tone: 'info' });
        setImportState({ step: 'idle' });
        setConfirmReplace(false);
        return;
      }
      toast.show({ message: "Couldn't restore. Nothing was changed.", tone: 'error' });
      setImportState({ step: 'preview', bundle });
    }
  };

  const cancelImport = () => {
    setImportState({ step: 'idle' });
    setImportPassphrase('');
    setImportError(null);
    setConfirmReplace(false);
  };

  return (
    <Screen padded={false} contentStyle={styles.screen}>
      <View style={styles.header}>
        <IconButton icon={ChevronLeft} accessibilityLabel="Back" onPress={() => router.back()} />
        <Text variant="headline">Backup & restore</Text>
        <View style={styles.spacer} />
      </View>

      <KeyboardAwareScrollView
        bottomOffset={24}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}
      >
        <Animated.View entering={riseIn(0)}>
          <GlassSurface style={styles.status}>
            <View
              style={[
                styles.statusIcon,
                { backgroundColor: last.stale ? colors.warningSoft : colors.successSoft },
              ]}
            >
              <CloudOff
                size={20}
                color={last.stale ? colors.warning : colors.success}
                strokeWidth={1.7}
              />
            </View>
            <View style={styles.flex}>
              <Text variant="label">{last.text}</Text>
              <Text variant="caption" color="inkMuted">
                Vaultlet never uploads anything. A backup file is your only copy if this phone is
                lost.
              </Text>
            </View>
          </GlassSurface>
        </Animated.View>

        {/* Export */}
        <Section index={1} icon={FileLock2} title="Create a backup">
          <Text variant="caption" color="inkMuted">
            Everything — cards, documents and their photos — in one file, locked with a passphrase.
            Save it to Files, Drive or a computer.
          </Text>
          {exportStep === 'idle' ? (
            <Button label="Create backup" onPress={() => setExportStep('form')} fullWidth />
          ) : (
            <Animated.View entering={fadeIn()} style={styles.form}>
              <TextField
                label="Passphrase"
                value={passphrase}
                onChangeText={setPassphrase}
                secureTextEntry
                autoCapitalize="none"
                autoCorrect={false}
                helper={
                  passphrase.length > 0 && !longEnough
                    ? `At least ${MIN_PASSPHRASE_LENGTH} characters.`
                    : passphrase.length > 0 && !strongEnough
                      ? 'Easy to guess — anyone who gets this file could crack it. Stronger: 12+ characters with A–Z, a–z, 0–9 and a symbol, or four random words.'
                      : 'Four or more random words work well.'
                }
              />
              {passphrase.length > 0 && (
                <View style={styles.strength}>
                  <View style={styles.flex}>
                    <ProgressBar
                      value={strength / 4}
                      tone={strength >= 3 ? 'success' : strength >= 2 ? 'primary' : 'danger'}
                      accessibilityLabel="Passphrase strength"
                    />
                  </View>
                  <Text variant="caption" color="inkMuted" style={styles.strengthLabel}>
                    {STRENGTH_LABELS[strength]}
                  </Text>
                </View>
              )}
              <TextField
                label="Repeat passphrase"
                value={confirm}
                onChangeText={setConfirm}
                secureTextEntry
                autoCapitalize="none"
                autoCorrect={false}
                error={mismatch ? "Passphrases don't match." : undefined}
              />
              <View style={[styles.warning, { backgroundColor: colors.warningSoft }]}>
                <ShieldAlert size={18} color={colors.warning} strokeWidth={1.7} />
                <Text variant="caption" style={[styles.flex, { color: colors.warning }]}>
                  If you forget this passphrase the backup can’t be opened — not even by us.
                </Text>
              </View>
              {Platform.OS === 'android' ? (
                <>
                  <Button
                    label={exportStep === 'working' ? 'Encrypting…' : 'Save to a folder'}
                    icon={FolderDown}
                    loading={exportStep === 'working'}
                    disabled={!canExport}
                    onPress={() => runExport('folder')}
                    fullWidth
                  />
                  <Button
                    label="Share instead"
                    icon={Share2}
                    variant="glass"
                    disabled={!canExport || exportStep === 'working'}
                    onPress={() => runExport('share')}
                    fullWidth
                  />
                </>
              ) : (
                <Button
                  label={exportStep === 'working' ? 'Encrypting…' : 'Encrypt & save'}
                  loading={exportStep === 'working'}
                  disabled={!canExport}
                  onPress={() => runExport('share')}
                  fullWidth
                />
              )}
              <Button
                label="Cancel"
                variant="ghost"
                onPress={() => {
                  setExportStep('idle');
                  setPassphrase('');
                  setConfirm('');
                }}
                fullWidth
              />
            </Animated.View>
          )}
        </Section>

        {/* Import */}
        <Section index={2} icon={ArchiveRestore} title="Restore from a backup">
          {importState.step === 'idle' && (
            <>
              <Text variant="caption" color="inkMuted">
                Pick a .vaultlet file. You’ll see what’s inside before anything changes.
              </Text>
              <Button label="Choose backup file" variant="glass" onPress={pickFile} fullWidth />
            </>
          )}

          {importState.step === 'passphrase' && (
            <Animated.View entering={fadeIn()} style={styles.form}>
              <TextField
                label="Backup passphrase"
                value={importPassphrase}
                onChangeText={setImportPassphrase}
                secureTextEntry
                autoCapitalize="none"
                autoCorrect={false}
                accessory={<KeyRound size={18} color={colors.inkMuted} strokeWidth={1.7} />}
              />
              <Button
                label={unlocking ? 'Unlocking…' : 'Unlock backup'}
                loading={unlocking}
                disabled={importPassphrase.length === 0}
                onPress={unlockFile}
                fullWidth
              />
              <Button label="Cancel" variant="ghost" onPress={cancelImport} fullWidth />
            </Animated.View>
          )}

          {importState.step === 'preview' && (
            <Animated.View entering={fadeIn()} style={styles.form}>
              <View style={[styles.preview, { backgroundColor: colors.surfaceSunken }]}>
                <Text variant="caption" color="inkMuted">
                  Made {formatLongDate(importState.bundle.exportedAt.slice(0, 10))}
                </Text>
                <Text variant="headline">
                  {plural(backup.count(importState.bundle).cards, 'card')} ·{' '}
                  {plural(backup.count(importState.bundle).documents, 'document')}
                </Text>
                <Text variant="caption" color="inkMuted">
                  {backup.count(importState.bundle).files === 1
                    ? '1 photo or file'
                    : `${backup.count(importState.bundle).files} photos and files`}
                </Text>
              </View>
              <Button label="Add to my vault" onPress={() => restore('merge')} fullWidth />
              <Text variant="caption" color="inkMuted" align="center">
                Keeps everything you have; skips items already here.
              </Text>
              <Button
                label={confirmReplace ? 'Tap again to replace everything' : 'Replace my vault'}
                variant={confirmReplace ? 'danger' : 'glass'}
                onPress={() => restore('replace')}
                fullWidth
              />
              <Button label="Cancel" variant="ghost" onPress={cancelImport} fullWidth />
            </Animated.View>
          )}

          {importState.step === 'working' && (
            <Button label="Restoring…" loading disabled fullWidth />
          )}

          {importError && (
            <Animated.View entering={fadeIn()}>
              <Text variant="caption" color="danger">
                {importError}
              </Text>
            </Animated.View>
          )}
        </Section>
      </KeyboardAwareScrollView>
    </Screen>
  );
}

function Section({
  index,
  icon: Icon,
  title,
  children,
}: {
  index: number;
  icon: LucideIcon;
  title: string;
  children: ReactNode;
}) {
  const { colors } = useTheme();
  return (
    <Animated.View entering={riseIn(index)}>
      <GlassSurface style={styles.section}>
        <View style={styles.sectionHead}>
          <View style={[styles.statusIcon, { backgroundColor: colors.primarySoft }]}>
            <Icon size={20} color={colors.primary} strokeWidth={1.7} />
          </View>
          <Text variant="headline">{title}</Text>
        </View>
        {children}
      </GlassSurface>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  screen: { gap: 4 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SCREEN_GUTTER,
    paddingVertical: 8,
  },
  spacer: { width: 48 },
  content: { paddingHorizontal: SCREEN_GUTTER, gap: 16, paddingTop: 4 },
  status: { flexDirection: 'row', gap: 14, padding: 16, alignItems: 'center' },
  statusIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flex: { flex: 1 },
  section: { padding: 16, gap: 12 },
  sectionHead: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  form: { gap: 12 },
  strength: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  strengthLabel: { minWidth: 64, textAlign: 'right' },
  warning: { flexDirection: 'row', gap: 10, padding: 12, borderRadius: 14, alignItems: 'center' },
  preview: { padding: 16, borderRadius: 16, gap: 4 },
});
