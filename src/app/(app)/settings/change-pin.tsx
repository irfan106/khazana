import { router } from 'expo-router';
import { ChevronLeft } from 'lucide-react-native';
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { PinDots, PinPad } from '@/components/security';
import {
  fadeIn,
  fadeOut,
  IconButton,
  riseIn,
  Screen,
  Text,
  useTheme,
  useToast,
} from '@/design-system';
import { usePinEntry } from '@/hooks/usePinEntry';
import { useVault } from '@/hooks/useVault';
import { useWipeAfterFailures } from '@/hooks/useWipeAfterFailures';
import { PIN_LENGTH, type UnlockResult } from '@/services/auth';
import { isTrivialPin } from '@/utils/pin';

type Step = 'current' | 'next' | 'confirm' | 'saving';

const COPY: Record<Exclude<Step, 'saving'>, { title: string; subtitle: string }> = {
  current: { title: 'Current PIN', subtitle: 'Enter the PIN you use now.' },
  next: { title: 'New PIN', subtitle: 'Choose six new digits.' },
  confirm: { title: 'Confirm new PIN', subtitle: 'Enter the new PIN again.' },
};

/**
 * Change PIN: the vault key is re-sealed under the new PIN; no data is re-encrypted.
 * The current PIN is checked by `changePin` itself (same back-off as the lock screen).
 */
export default function ChangePinScreen() {
  const { colors, haptics } = useTheme();
  const toast = useToast();
  const vault = useVault();
  const { triesLeft, wipeIfDue } = useWipeAfterFailures();
  const [step, setStep] = useState<Step>('current');
  const [error, setError] = useState<string | null>(null);
  const [errorKey, setErrorKey] = useState(0);
  const currentPin = useRef<string | null>(null);
  const nextPin = useRef<string | null>(null);

  const fail = useCallback(
    (message: string, back: Step) => {
      haptics.notify('error');
      setErrorKey((key) => key + 1);
      setError(message);
      setStep(back);
    },
    [haptics],
  );

  const handleComplete = useCallback(
    async (pin: string) => {
      setError(null);
      if (step === 'current') {
        currentPin.current = pin;
        setStep('next');
        return;
      }
      if (step === 'next') {
        if (isTrivialPin(pin)) {
          fail('That PIN is easy to guess. Avoid repeats and runs like 123456.', 'next');
          return;
        }
        if (pin === currentPin.current) {
          fail('Pick a PIN different from the current one.', 'next');
          return;
        }
        nextPin.current = pin;
        setStep('confirm');
        return;
      }
      if (pin !== nextPin.current) {
        nextPin.current = null;
        fail("PINs didn't match. Choose the new PIN again.", 'next');
        return;
      }

      setStep('saving');
      let result: UnlockResult;
      try {
        result = await vault.changePin(currentPin.current ?? '', pin);
      } catch {
        // The keychain write failed; the old PIN record is untouched and still works.
        currentPin.current = null;
        nextPin.current = null;
        fail("Couldn't save the new PIN. Your current PIN still works.", 'current');
        return;
      }
      currentPin.current = null;
      nextPin.current = null;
      if (result.ok) {
        haptics.notify('success');
        toast.show({ message: 'PIN changed', tone: 'success' });
        router.back();
        return;
      }
      const untilWipe = result.reason === 'wrong-pin' ? triesLeft(result.failed) : null;
      // A wrong current PIN counts toward "Erase after N wrong PINs" too.
      if (untilWipe === 0 && result.reason === 'wrong-pin') {
        await wipeIfDue(result.failed);
        return;
      }
      if (untilWipe != null && untilWipe <= 3) {
        fail(`Current PIN was wrong · ${untilWipe} more and Vaultlet erases everything`, 'current');
      } else if (
        result.reason === 'locked-out' ||
        (result.reason === 'wrong-pin' && result.lockedForMs > 0)
      ) {
        const minutes = Math.ceil(result.lockedForMs / 60_000);
        fail(`Too many wrong PINs. Try again in ${minutes} min.`, 'current');
      } else if (result.reason === 'wrong-pin') {
        fail(
          `Current PIN was wrong. ${result.attemptsLeft} attempt${result.attemptsLeft === 1 ? '' : 's'} left before a pause.`,
          'current',
        );
      } else {
        fail("Couldn't change the PIN. Try again.", 'current');
      }
    },
    [fail, haptics, step, toast, triesLeft, vault, wipeIfDue],
  );

  const { pin, append, remove, clear } = usePinEntry(PIN_LENGTH, handleComplete);
  const copy = COPY[step === 'saving' ? 'confirm' : step];

  return (
    <Screen contentStyle={styles.content}>
      <View style={styles.top}>
        <IconButton icon={ChevronLeft} accessibilityLabel="Back" onPress={() => router.back()} />
      </View>
      <View style={styles.header}>
        <Animated.View
          key={step}
          entering={riseIn(0, { distance: 8 })}
          exiting={fadeOut({ duration: 120 })}
        >
          <Text variant="title" align="center">
            {copy.title}
          </Text>
          <Text color="inkMuted" align="center" style={styles.subtitle}>
            {copy.subtitle}
          </Text>
        </Animated.View>
      </View>

      <View style={styles.dots}>
        {step === 'saving' ? (
          <Animated.View entering={fadeIn()} style={styles.saving}>
            <ActivityIndicator color={colors.primary} />
            <Text variant="label" color="inkMuted">
              Re-sealing your vault…
            </Text>
          </Animated.View>
        ) : (
          <PinDots
            length={PIN_LENGTH}
            filled={pin.length}
            errorKey={errorKey}
            tone={error ? 'error' : 'default'}
          />
        )}
        <View style={styles.message}>
          {error && (
            <Animated.View entering={fadeIn()}>
              <Text variant="label" color="danger" align="center">
                {error}
              </Text>
            </Animated.View>
          )}
        </View>
      </View>

      <PinPad
        onDigit={(digit) => {
          if (error) setError(null);
          append(digit);
        }}
        onDelete={remove}
        onClear={clear}
        disabled={step === 'saving'}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { justifyContent: 'space-between', paddingVertical: 16 },
  top: { alignItems: 'flex-start' },
  header: { minHeight: 80, justifyContent: 'center' },
  subtitle: { marginTop: 8 },
  dots: { alignItems: 'center', gap: 14 },
  saving: { flexDirection: 'row', alignItems: 'center', gap: 10, height: 16 },
  message: { minHeight: 40, paddingHorizontal: 16 },
});
