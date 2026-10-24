import { ShieldCheck } from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { type BiometricKeyKind, PinDots, PinPad } from '@/components/security';
import { Button, fadeIn, riseIn, Screen, Sheet, Text, useTheme } from '@/design-system';
import { usePinEntry } from '@/hooks/usePinEntry';
import { useVault } from '@/hooks/useVault';
import { useWipeAfterFailures } from '@/hooks/useWipeAfterFailures';
import { PIN_LENGTH, type UnlockResult } from '@/services/auth';

function greeting(date = new Date()): string {
  const hour = date.getHours();
  if (hour < 5) return 'Good night';
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

function formatWait(ms: number): string {
  const total = Math.ceil(ms / 1000);
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return minutes > 0 ? `${minutes}:${String(seconds).padStart(2, '0')}` : `${seconds}s`;
}

export default function LockScreen() {
  const { colors, haptics } = useTheme();
  const vault = useVault();
  const [biometric, setBiometric] = useState<BiometricKeyKind | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [errorKey, setErrorKey] = useState(0);
  const [tone, setTone] = useState<'default' | 'error' | 'success'>('default');
  const [lockedUntil, setLockedUntil] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const [title] = useState(() => greeting());
  const [checking, setChecking] = useState(false);
  const [forgotOpen, setForgotOpen] = useState(false);
  const [confirmWipe, setConfirmWipe] = useState(false);
  const { triesLeft, wipeIfDue } = useWipeAfterFailures();

  const applyFailure = useCallback(
    (result: Exclude<UnlockResult, { ok: true }>) => {
      switch (result.reason) {
        case 'wrong-pin': {
          const untilWipe = triesLeft(result.failed);
          if (untilWipe === 0) {
            // User-chosen self-destruct: erase keys, database and files.
            void wipeIfDue(result.failed);
            return;
          }
          haptics.notify('error');
          setTone('error');
          setErrorKey((key) => key + 1);
          if (result.lockedForMs > 0) setLockedUntil(Date.now() + result.lockedForMs);
          setMessage(
            untilWipe != null && untilWipe <= 3
              ? `Wrong PIN · ${untilWipe} more and Vaultlet erases everything`
              : result.lockedForMs > 0
                ? 'Too many attempts.'
                : result.attemptsLeft <= 2
                  ? `Wrong PIN · ${result.attemptsLeft} ${result.attemptsLeft === 1 ? 'try' : 'tries'} before a pause`
                  : 'Wrong PIN. Try again.',
          );
          break;
        }
        case 'locked-out':
          setLockedUntil(Date.now() + result.lockedForMs);
          setMessage('Too many attempts.');
          break;
        case 'hardware-key-unavailable':
          // Not counted as a wrong PIN: without the phone's key we can't tell.
          setTone('error');
          setMessage(
            "This phone's secure key for your PIN isn't available. Unlock with your fingerprint, or restore a backup.",
          );
          break;
        case 'biometric-invalidated':
          setBiometric(null);
          setMessage('Biometrics changed on this phone. Use your PIN, then re-enable in Settings.');
          break;
        default:
          break;
      }
    },
    [haptics, triesLeft, wipeIfDue],
  );

  const tryBiometrics = useCallback(async () => {
    const result = await vault.unlockWithBiometrics('Unlock Vaultlet');
    if (result.ok) haptics.notify('success');
    else applyFailure(result);
  }, [vault, haptics, applyFailure]);

  // Detect biometrics, resume any lockout, and auto-prompt once on arrival.
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const [enabled, capability, remaining] = await Promise.all([
        vault.isBiometricEnabled(),
        vault.getBiometricCapability(),
        vault.getLockoutRemainingMs(),
      ]);
      if (cancelled) return;
      if (remaining > 0) {
        setLockedUntil(Date.now() + remaining);
        setMessage('Too many attempts.');
      }
      if (enabled && capability.available) {
        setBiometric(capability.kind === 'face' ? 'face' : 'fingerprint');
        if (remaining === 0) void tryBiometrics();
      }
    })();
    return () => {
      cancelled = true;
    };
    // Run once on mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Lockout countdown: tick once a second until the deadline passes.
  useEffect(() => {
    if (lockedUntil <= Date.now()) return;
    const interval = setInterval(() => {
      const current = Date.now();
      setNow(current);
      if (current >= lockedUntil) {
        clearInterval(interval);
        setMessage(null);
        setTone('default');
      }
    }, 1000);
    return () => clearInterval(interval);
  }, [lockedUntil]);

  const handleComplete = useCallback(
    async (pin: string) => {
      setChecking(true);
      try {
        const result = await vault.unlockWithPin(pin);
        if (result.ok) {
          setTone('success');
          haptics.notify('success');
        } else {
          applyFailure(result);
        }
      } finally {
        setChecking(false);
      }
    },
    [vault, haptics, applyFailure],
  );

  const { pin, append, remove, clear } = usePinEntry(PIN_LENGTH, handleComplete);
  const lockedForMs = Math.max(lockedUntil - now, 0);
  const lockedOut = lockedForMs > 0;

  return (
    <Screen contentStyle={styles.content}>
      <Animated.View entering={riseIn(0)} style={styles.header}>
        <View
          style={[
            styles.logo,
            { backgroundColor: colors.primarySoft, borderColor: colors.glassBorder },
          ]}
        >
          <ShieldCheck size={30} color={colors.primary} strokeWidth={1.6} />
        </View>
        <Text variant="title" align="center">
          {title}
        </Text>
        <Text color="inkMuted" align="center">
          Enter your PIN to open Vaultlet
        </Text>
      </Animated.View>

      <View style={styles.dots}>
        <PinDots length={PIN_LENGTH} filled={pin.length} errorKey={errorKey} tone={tone} />
        <View style={styles.message}>
          {message && (
            <Animated.View key={message} entering={fadeIn()}>
              <Text
                variant="label"
                color={tone === 'error' || lockedOut ? 'danger' : 'inkMuted'}
                align="center"
              >
                {message}
                {lockedOut ? ` Try again in ${formatWait(lockedForMs)}.` : ''}
              </Text>
            </Animated.View>
          )}
        </View>
      </View>

      <Animated.View entering={riseIn(1, { stagger: 100 })}>
        <PinPad
          onDigit={(digit) => {
            if (tone === 'error') {
              setTone('default');
              setMessage(null);
            }
            append(digit);
          }}
          onDelete={remove}
          onClear={clear}
          biometric={biometric}
          onBiometric={tryBiometrics}
          disabled={lockedOut || checking}
        />
      </Animated.View>

      <Button label="Forgot PIN?" variant="ghost" size="sm" onPress={() => setForgotOpen(true)} />

      <Sheet
        visible={forgotOpen}
        onClose={() => {
          setForgotOpen(false);
          setConfirmWipe(false);
        }}
        title="Forgot your PIN?"
      >
        <View style={styles.sheetBody}>
          <Text color="inkMuted" align="center">
            Vaultlet can&apos;t recover it — your PIN is the key to your encrypted data. You can
            erase everything on this phone and start fresh.
          </Text>
          <Button
            label={confirmWipe ? 'Tap again to erase everything' : 'Erase and start over'}
            variant="danger"
            fullWidth
            onPress={async () => {
              if (!confirmWipe) {
                haptics.notify('warning');
                setConfirmWipe(true);
                return;
              }
              setForgotOpen(false);
              await vault.wipe();
            }}
          />
          <Button
            label="Keep trying"
            variant="ghost"
            fullWidth
            onPress={() => {
              setForgotOpen(false);
              setConfirmWipe(false);
            }}
          />
        </View>
      </Sheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { justifyContent: 'space-between', paddingVertical: 20 },
  header: { alignItems: 'center', gap: 8, marginTop: 28 },
  logo: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth * 2,
    marginBottom: 10,
  },
  dots: { alignItems: 'center', gap: 14 },
  message: { minHeight: 40, paddingHorizontal: 12 },
  sheetBody: { gap: 12 },
});
