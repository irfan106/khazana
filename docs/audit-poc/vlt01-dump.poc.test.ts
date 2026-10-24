/**
 * @jest-environment node
 *
 * VLT-01 step 1: create a vault with the REAL production PIN KDF params and dump exactly
 * what the app writes to (non-biometric) SecureStore — the material an attacker who can
 * use the app's Keystore/Keychain entries gets. Step 2 (vlt01-crack.js) attacks it offline.
 */
// @ts-nocheck — audit reproduction; targets cbdc898 and/or the working tree, run per docs/audit-poc/README.md
/* eslint-disable */
import fs from 'fs';
import path from 'path';

import { bytesToHex } from '@/services/crypto';
import { PIN_KDF_PARAMS } from '@/services/crypto/kdf';

const mockStore = new Map<string, string>();
jest.mock('expo-secure-store', () => ({
  WHEN_UNLOCKED_THIS_DEVICE_ONLY: 'WHEN_UNLOCKED_THIS_DEVICE_ONLY',
  canUseBiometricAuthentication: () => true,
  getItemAsync: async (key: string) => mockStore.get(key) ?? null,
  setItemAsync: async (key: string, value: string) => void mockStore.set(key, value),
  deleteItemAsync: async (key: string) => void mockStore.delete(key),
}));

// eslint-disable-next-line import/first
import * as vault from '@/services/auth/vault';
// eslint-disable-next-line import/first
import * as crypto from '@/services/crypto';

it('dumps the PIN-wrapped DEK record written with production params', async () => {
  const pin = process.env.POC_PIN!;
  await vault.createVault(pin);
  const anyCrypto = crypto as unknown as Record<string, any>;
  const dek: string = anyCrypto.withSessionKey
    ? anyCrypto.withSessionKey(bytesToHex)
    : bytesToHex(anyCrypto.requireSessionKey());
  const out = {
    params: PIN_KDF_PARAMS,
    store: Object.fromEntries(mockStore),
    // Ground truth, only for checking the crack — an attacker doesn't have these.
    truth: { pin, dek },
  };
  fs.writeFileSync(path.join(__dirname, process.env.POC_OUT!), JSON.stringify(out, null, 2));
  expect(PIN_KDF_PARAMS.N).toBe(2 ** 15);
});
