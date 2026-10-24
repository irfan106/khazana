import { renderHook, waitFor } from '@testing-library/react-native';
import { router } from 'expo-router';

import type { DocumentRecord } from '@/interfaces';
import { useScanRevealStore } from '@/stores/scanRevealStore';

import { useDocumentScreenGate } from '../useDocumentScreenGate';
import { useShareCopy } from '../useDocumentSharing';
import { useWipeAfterFailures } from '../useWipeAfterFailures';

const mockGate = jest.fn<Promise<boolean>, [string]>();
const mockShare = jest.fn(async () => ({ skipped: 0 }));
const mockWipe = jest.fn(async () => {});
const mockSettings = { wipeAfterFailures: true };

jest.mock('../useStepUp', () => ({ useRevealGate: () => mockGate }));
jest.mock('expo-router', () => ({ router: { back: jest.fn() } }));
jest.mock('../useVault', () => ({ useVault: () => ({ wipe: mockWipe }) }));
jest.mock('@/services/documents', () => ({
  shareDocumentsCopy: (...args: unknown[]) => mockShare(...(args as [])),
  suggestMasks: jest.fn(),
}));
jest.mock('@/services/repositories', () => ({ repositories: jest.fn() }));
jest.mock('@/stores/settingsStore', () => ({
  WIPE_AFTER_FAILURES: 10,
  useSettingsStore: (select: (state: typeof mockSettings) => unknown) => select(mockSettings),
}));

beforeEach(() => {
  jest.clearAllMocks();
  mockSettings.wipeAfterFailures = true;
  useScanRevealStore.setState({ until: {} });
});

const options = { title: 'Aadhaar', label: '', asImage: true };

describe('useShareCopy (VLT-02b)', () => {
  it('shares nothing when the identity check is cancelled', async () => {
    mockGate.mockResolvedValue(false);
    const { result } = await renderHook(() => useShareCopy());
    expect(await result.current([], options)).toBeNull();
    expect(mockGate).toHaveBeenCalledWith('Share a copy of Aadhaar');
    expect(mockShare).not.toHaveBeenCalled();
  });

  it("doesn't ask twice when the screen already passed the check", async () => {
    const { result } = await renderHook(() => useShareCopy());
    expect(await result.current([], options, { confirmed: true })).toEqual({ skipped: 0 });
    expect(mockGate).not.toHaveBeenCalled();
  });

  it('shares once the check passes', async () => {
    mockGate.mockResolvedValue(true);
    const { result } = await renderHook(() => useShareCopy());
    expect(await result.current([], options)).toEqual({ skipped: 0 });
    expect(mockShare).toHaveBeenCalledTimes(1);
  });
});

describe('useWipeAfterFailures (VLT-02c)', () => {
  it('erases at the limit, not before', async () => {
    const { result } = await renderHook(() => useWipeAfterFailures());
    expect(result.current.triesLeft(7)).toBe(3);
    expect(await result.current.wipeIfDue(9)).toBe(false);
    expect(mockWipe).not.toHaveBeenCalled();
    expect(await result.current.wipeIfDue(10)).toBe(true);
    expect(mockWipe).toHaveBeenCalledTimes(1);
  });

  it('never erases while the setting is off', async () => {
    mockSettings.wipeAfterFailures = false;
    const { result } = await renderHook(() => useWipeAfterFailures());
    expect(result.current.triesLeft(25)).toBeNull();
    expect(await result.current.wipeIfDue(25)).toBe(false);
    expect(mockWipe).not.toHaveBeenCalled();
  });
});

const doc = (type: DocumentRecord['type']) => ({ id: 'doc-1', type }) as DocumentRecord;

describe('useDocumentScreenGate (edit / share a copy)', () => {
  it('asks before showing an Aadhaar, then allows it', async () => {
    mockGate.mockResolvedValue(true);
    const { result } = await renderHook(() =>
      useDocumentScreenGate('doc-1', doc('aadhaar'), 'Edit'),
    );
    await waitFor(() => expect(result.current).toEqual({ allowed: true, checked: true }));
    expect(mockGate).toHaveBeenCalledWith('Edit your Aadhaar');
  });

  it('goes back and shows nothing when the check is cancelled', async () => {
    mockGate.mockResolvedValue(false);
    const { result } = await renderHook(() =>
      useDocumentScreenGate('doc-1', doc('passport'), 'Share'),
    );
    await waitFor(() => expect(router.back).toHaveBeenCalled());
    expect(result.current.allowed).toBe(false);
  });

  it("doesn't ask for types whose scans aren't hidden", async () => {
    const { result } = await renderHook(() =>
      useDocumentScreenGate('doc-1', doc('driving_licence'), 'Edit'),
    );
    expect(result.current).toEqual({ allowed: true, checked: false });
    expect(mockGate).not.toHaveBeenCalled();
  });

  it("doesn't ask again right after a reveal on the detail screen", async () => {
    useScanRevealStore.getState().reveal('doc-1', 20_000);
    const { result } = await renderHook(() => useDocumentScreenGate('doc-1', doc('pan'), 'Edit'));
    expect(result.current).toEqual({ allowed: true, checked: true });
    expect(mockGate).not.toHaveBeenCalled();
  });
});
