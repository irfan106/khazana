import * as LocalAuthentication from 'expo-local-authentication';

import { canUseBiometricSecureStore } from './secureKeys';

export type BiometricKind = 'face' | 'fingerprint' | 'iris' | 'none';

export interface BiometricCapability {
  /** Hardware present, enrolled, and usable for key storage. */
  available: boolean;
  enrolled: boolean;
  kind: BiometricKind;
  /** Platform-correct noun: "Face ID"/"Touch ID" on iOS, "fingerprint"/"face" on Android. */
  label: string;
}

// Inlined by babel-preset-expo; keeps this service free of react-native imports.
const IS_IOS = process.env.EXPO_OS === 'ios';

function labelFor(kind: BiometricKind): string {
  if (IS_IOS) return kind === 'face' ? 'Face ID' : 'Touch ID';
  if (kind === 'face') return 'face';
  if (kind === 'iris') return 'iris';
  return 'fingerprint';
}

export async function getBiometricCapability(): Promise<BiometricCapability> {
  const [hasHardware, enrolled, types] = await Promise.all([
    LocalAuthentication.hasHardwareAsync(),
    LocalAuthentication.isEnrolledAsync(),
    LocalAuthentication.supportedAuthenticationTypesAsync(),
  ]);

  const { AuthenticationType } = LocalAuthentication;
  const has = (type: LocalAuthentication.AuthenticationType) => types.includes(type);

  // Android keystore keys need *strong* biometrics — on most phones that's the fingerprint
  // sensor (many face-unlock implementations are weak), so prefer it there.
  const kind: BiometricKind = IS_IOS
    ? has(AuthenticationType.FACIAL_RECOGNITION)
      ? 'face'
      : has(AuthenticationType.FINGERPRINT)
        ? 'fingerprint'
        : 'none'
    : has(AuthenticationType.FINGERPRINT)
      ? 'fingerprint'
      : has(AuthenticationType.FACIAL_RECOGNITION)
        ? 'face'
        : has(AuthenticationType.IRIS)
          ? 'iris'
          : 'none';

  return {
    available: hasHardware && enrolled && canUseBiometricSecureStore(),
    enrolled,
    kind,
    label: labelFor(kind),
  };
}

/** One-off confirmation (e.g. before revealing a card number). Does not touch keys. */
export async function confirmWithBiometrics(prompt: string): Promise<boolean> {
  const result = await LocalAuthentication.authenticateAsync({
    promptMessage: prompt,
    disableDeviceFallback: false,
    cancelLabel: 'Cancel',
  });
  return result.success;
}

/**
 * Stricter gate for PINs: always asks, whatever the reveal setting, falling back to
 * the phone's screen lock. Passes without a prompt only when the phone has no lock.
 */
export async function confirmEveryTime(prompt: string): Promise<boolean> {
  const level = await LocalAuthentication.getEnrolledLevelAsync();
  if (level === LocalAuthentication.SecurityLevel.NONE) return true;
  return confirmWithBiometrics(prompt);
}
