import { useCallback, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { Button, Sheet, Text, useTheme } from '@/design-system';
import { usePinEntry } from '@/hooks/usePinEntry';
import { useStepUpPrompt } from '@/hooks/useStepUp';
import { useWipeAfterFailures } from '@/hooks/useWipeAfterFailures';

import { PinDots } from './PinDots';
import { PinPad } from './PinPad';

/**
 * The vault PIN prompt behind `useStepUp`. Mounted once in the app layout; opens over
 * whatever screen or sheet asked for it.
 */
export function StepUpHost() {
  const { colors, haptics } = useTheme();
  const { request, error, checking, submit, cancel, canRecover, recover, pinLength } =
    useStepUpPrompt();
  const { triesLeft, wipeIfDue } = useWipeAfterFailures();
  const [errorKey, setErrorKey] = useState(0);

  const handleComplete = useCallback(
    async (pin: string) => {
      const result = await submit(pin);
      if (result.ok) {
        haptics.notify('success');
        return;
      }
      // Guesses here count toward "Erase after N wrong PINs" just like on the lock screen.
      if (result.failed != null && triesLeft(result.failed) === 0) {
        cancel();
        await wipeIfDue(result.failed);
        return;
      }
      haptics.notify('error');
      setErrorKey((key) => key + 1);
    },
    [cancel, haptics, submit, triesLeft, wipeIfDue],
  );

  const { pin, append, remove, clear } = usePinEntry(pinLength, handleComplete);

  return (
    <Sheet visible={request != null} onClose={cancel} title="Enter your vault PIN">
      <View style={styles.body}>
        <Text color="inkMuted" align="center">
          {request?.reason ?? ''}
        </Text>
        <View style={styles.dots}>
          {checking ? (
            <ActivityIndicator color={colors.primary} />
          ) : (
            <PinDots
              length={pinLength}
              filled={pin.length}
              errorKey={errorKey}
              tone={error ? 'error' : 'default'}
            />
          )}
        </View>
        <View style={styles.message}>
          {error && (
            <Text variant="label" color="danger" align="center">
              {error}
            </Text>
          )}
        </View>
        <PinPad onDigit={append} onDelete={remove} onClear={clear} disabled={checking} />
        {canRecover && (
          <Button
            label={
              request?.action === 'vault.erase'
                ? 'Forgot your PIN? Use fingerprint or screen lock'
                : 'PIN not working? Use fingerprint'
            }
            variant="ghost"
            size="sm"
            disabled={checking}
            onPress={async () => {
              if (await recover()) haptics.notify('success');
            }}
          />
        )}
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  body: { gap: 12, paddingBottom: 8 },
  dots: { alignItems: 'center', justifyContent: 'center', height: 32, marginTop: 8 },
  message: { minHeight: 36, paddingHorizontal: 16 },
});
