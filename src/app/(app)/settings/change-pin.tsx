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
import { PIN_LENGTH } from '@/services/auth';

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
      const result = await vault.changePin(currentPin.current ?? '', pin);
      currentPin.current = null;
      nextPin.current = null;
      if (result.ok) {
        haptics.notify('success');
        toast.show({ message: 'PIN changed', tone: 'success' });
        router.back();
        return;
      }
      if (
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
    [fail, haptics, step, toast, vault],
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
