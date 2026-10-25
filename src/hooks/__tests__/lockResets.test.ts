import { renderHook } from '@testing-library/react-native';

import { lockVault } from '@/services/auth';
import { useCardScanStore } from '@/stores/cardScanStore';
import { useScanRevealStore } from '@/stores/scanRevealStore';
import { useStepUpStore } from '@/stores/stepUpStore';

import { useLockResets } from '../useLockResets';

jest.mock('react-native-mmkv', () => ({
  createMMKV: () => ({
    getBoolean: () => false,
    getString: () => undefined,
    set() {},
    remove() {},
  }),
}));
jest.mock('expo-secure-store', () => ({
  WHEN_UNLOCKED_THIS_DEVICE_ONLY: 'WHEN_UNLOCKED_THIS_DEVICE_ONLY',
  canUseBiometricAuthentication: () => true,
  getItemAsync: async () => null,
  setItemAsync: async () => {},
  deleteItemAsync: async () => {},
}));

describe('useLockResets (RR-01, RR-05)', () => {
  it('a vault-PIN prompt open at lock is cancelled, not carried to the next unlock', async () => {
    await renderHook(() => useLockResets());
    const resolve = jest.fn();
    useStepUpStore
      .getState()
      .open({ action: 'vault.erase', reason: 'Erase everything in Vaultlet', resolve });

    lockVault();

    expect(useStepUpStore.getState().request).toBeNull();
    expect(resolve).toHaveBeenCalledWith(null);
  });

  it('a pending card scan and scan reveals are dropped on lock', async () => {
    await renderHook(() => useLockResets());
    useCardScanStore.getState().setPending({ pan: '4111111111111111' } as never);
    useScanRevealStore.getState().reveal('doc-1', 20_000);

    lockVault();

    expect(useCardScanStore.getState().pending).toBeNull();
    expect(useScanRevealStore.getState().until).toEqual({});
  });

  it('stops listening once unmounted', async () => {
    const { unmount } = await renderHook(() => useLockResets());
    await unmount();
    const resolve = jest.fn();
    useStepUpStore.getState().open({ action: 'export.backup', reason: 'x', resolve });
    lockVault();
    expect(resolve).not.toHaveBeenCalled();
    useStepUpStore.getState().finish(null);
  });
});
