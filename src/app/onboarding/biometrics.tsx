import { CircleCheck, Fingerprint, ScanFace } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { Button, riseIn, Screen, Text, useTheme, useToast } from '@/design-system';
import { useVault } from '@/hooks/useVault';
import type { BiometricCapability } from '@/services/auth';

export default function BiometricsScreen() {
  const { colors } = useTheme();
  const toast = useToast();
  const { getBiometricCapability, enableBiometrics, finishOnboarding } = useVault();
  const [capability, setCapability] = useState<BiometricCapability | null>(null);
  const [busy, setBusy] = useState(false);
  const reducedMotion = useReducedMotion();
  const pulse = useSharedValue(0);

  useEffect(() => {
    void getBiometricCapability().then(setCapability);
  }, [getBiometricCapability]);

  useEffect(() => {
    if (reducedMotion) return;
    pulse.set(withRepeat(withTiming(1, { duration: 1800, easing: Easing.out(Easing.quad) }), -1));
  }, [pulse, reducedMotion]);

  const ringStyle = useAnimatedStyle(() => ({
    opacity: 0.5 * (1 - pulse.get()),
    transform: [{ scale: 1 + pulse.get() * 0.45 }],
  }));

  const isFace = capability?.kind === 'face';
  const Icon = capability?.available ? (isFace ? ScanFace : Fingerprint) : CircleCheck;
  const method = capability?.label ?? 'fingerprint';
  const Method = method.charAt(0).toUpperCase() + method.slice(1);

  const enable = async () => {
    setBusy(true);
    try {
      const enabled = await enableBiometrics(`Enable ${method} unlock`);
      if (enabled) {
        toast.show({
          message: `${Method} unlock is on`,
          tone: 'success',
        });
        finishOnboarding();
      } else {
        toast.show({ message: "Biometrics aren't available on this device.", tone: 'error' });
      }
    } catch {
      // Prompt dismissed — let them try again or skip.
      toast.show({ message: 'Not enabled. You can turn it on later in Settings.', tone: 'info' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen contentStyle={styles.content}>
      <View style={styles.center}>
        <View style={styles.iconStage}>
          <Animated.View style={[styles.ring, { borderColor: colors.primary }, ringStyle]} />
          <View
            style={[
              styles.iconCircle,
              { backgroundColor: colors.primarySoft, borderColor: colors.glassBorder },
            ]}
          >
            <Icon size={52} color={colors.primary} strokeWidth={1.4} />
          </View>
        </View>

        {capability && (
          <Animated.View entering={riseIn(0)} style={styles.text}>
            <Text variant="title" align="center">
              {capability.available ? `Unlock with ${method}` : "You're all set"}
            </Text>
            <Text color="inkMuted" align="center">
              {capability.available
                ? `Open Vaultlet with a glance or a touch. Your PIN still works anytime.`
                : capability.enrolled
                  ? 'Biometric unlock isn’t supported here. Use your PIN to open Vaultlet.'
                  : 'Add a fingerprint or face in your phone settings to unlock faster later.'}
            </Text>
          </Animated.View>
        )}
      </View>

      {capability && (
        <Animated.View entering={riseIn(1, { stagger: 120 })} style={styles.actions}>
          {capability.available ? (
            <>
              <Button label={`Enable ${method}`} fullWidth loading={busy} onPress={enable} />
              <Button label="Not now" variant="ghost" fullWidth onPress={finishOnboarding} />
            </>
          ) : (
            <Button label="Continue" fullWidth onPress={finishOnboarding} />
          )}
        </Animated.View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { justifyContent: 'space-between', paddingVertical: 24 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 36 },
  iconStage: { width: 140, height: 140, alignItems: 'center', justifyContent: 'center' },
  ring: { position: 'absolute', width: 120, height: 120, borderRadius: 60, borderWidth: 2 },
  iconCircle: {
    width: 120,
    height: 120,
    borderRadius: 60,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth * 2,
  },
  text: { gap: 10, paddingHorizontal: 8 },
  actions: { gap: 6 },
});
