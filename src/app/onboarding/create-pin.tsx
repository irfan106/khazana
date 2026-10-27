import { router } from 'expo-router';
import { ShieldAlert } from 'lucide-react-native';
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { PinDots, PinPad } from '@/components/security';
import { fadeIn, fadeOut, riseIn, Screen, Text, useTheme } from '@/design-system';
import { usePinEntry } from '@/hooks/usePinEntry';
import { useVault } from '@/hooks/useVault';
import { PIN_LENGTH } from '@/services/auth';
import { isTrivialPin } from '@/utils/pin';

type Step = 'create' | 'confirm' | 'saving';

export default function CreatePinScreen() {
  const { colors, haptics } = useTheme();
  const { setup } = useVault();
  const [step, setStep] = useState<Step>('create');
  const [error, setError] = useState<string | null>(null);
  const [errorKey, setErrorKey] = useState(0);
  const firstPin = useRef<string | null>(null);

  // usePinEntry resets the row after each complete entry.
  const handleComplete = useCallback(
    async (pin: string) => {
      if (step === 'create') {
        if (isTrivialPin(pin)) {
          haptics.notify('error');
          setErrorKey((key) => key + 1);
          setError('That PIN is easy to guess. Avoid repeats and runs like 123456.');
          return;
        }
        firstPin.current = pin;
        setError(null);
        setStep('confirm');
        return;
      }

      if (pin !== firstPin.current) {
        firstPin.current = null;
        haptics.notify('error');
        setErrorKey((key) => key + 1);
        setError("PINs didn't match. Try again.");
        setStep('create');
        return;
      }

      setStep('saving');
      try {
        await setup(pin);
        firstPin.current = null;
        haptics.notify('success');
        router.replace('/onboarding/biometrics');
      } catch {
        setError("Couldn't create your vault. Try again.");
        setStep('create');
      }
    },
    [haptics, setup, step],
  );

  const { pin, append, remove, clear } = usePinEntry(PIN_LENGTH, handleComplete);

  const title = step === 'confirm' ? 'Confirm your PIN' : 'Create your PIN';
  const subtitle =
    step === 'confirm' ? 'Enter the same 6 digits again.' : 'Six digits to unlock Vaultlet.';

  return (
    <Screen contentStyle={styles.content}>
      <View style={styles.header}>
        <Animated.View
          key={title}
          entering={riseIn(0, { distance: 8 })}
          exiting={fadeOut({ duration: 120 })}
        >
          <Text variant="title" align="center">
            {title}
          </Text>
          <Text color="inkMuted" align="center" style={styles.subtitle}>
            {subtitle}
          </Text>
        </Animated.View>
      </View>

      <View style={styles.dots}>
        {step === 'saving' ? (
          <Animated.View entering={fadeIn()} style={styles.saving}>
            <ActivityIndicator color={colors.primary} />
            <Text variant="label" color="inkMuted">
              Securing your vault…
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

      <View style={[styles.warning, { backgroundColor: colors.warningSoft }]}>
        <ShieldAlert size={18} color={colors.warning} strokeWidth={1.8} />
        <Text variant="caption" color="inkMuted" style={styles.warningText}>
          Your PIN can&apos;t be recovered — it&apos;s the key to your encrypted data. If you forget
          it, the only way back is to erase the vault and restore a backup, so make one soon.
        </Text>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { justifyContent: 'space-between', paddingVertical: 24 },
  header: { minHeight: 80, justifyContent: 'center', marginTop: 32 },
  subtitle: { marginTop: 8 },
  dots: { alignItems: 'center', gap: 14 },
  saving: { flexDirection: 'row', alignItems: 'center', gap: 10, height: 16 },
  message: { minHeight: 20 },
  warning: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: 14,
  },
  warningText: { flex: 1 },
});
