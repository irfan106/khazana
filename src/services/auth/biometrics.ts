import * as LocalAuthentication from 'expo-local-authentication';

import { canUseBiometricSecureStore } from './secureKeys';

export type BiometricKind = 'face' | 'fingerprint' | 'iris' | 'none';

export interface BiometricCapability {
  /** Hardware present, enrolled, and usable for key storage. */
  available: boolean;
  enrolled: boolean;
  kind: BiometricKind;
}

export async function getBiometricCapability(): Promise<BiometricCapability> {
  const [hasHardware, enrolled, types] = await Promise.all([
    LocalAuthentication.hasHardwareAsync(),
    LocalAuthentication.isEnrolledAsync(),
    LocalAuthentication.supportedAuthenticationTypesAsync(),
  ]);

  const { AuthenticationType } = LocalAuthentication;
  const kind: BiometricKind = types.includes(AuthenticationType.FACIAL_RECOGNITION)
    ? 'face'
    : types.includes(AuthenticationType.FINGERPRINT)
      ? 'fingerprint'
      : types.includes(AuthenticationType.IRIS)
        ? 'iris'
        : 'none';

  return {
    available: hasHardware && enrolled && canUseBiometricSecureStore(),
    enrolled,
    kind,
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
