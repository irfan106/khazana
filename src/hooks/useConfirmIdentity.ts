import { useRevealGate } from './useStepUp';

/**
 * Gate for showing sensitive values (Aadhaar number…), while "Confirm before
 * revealing" is on. Never passes silently: with no fingerprint, face or screen lock on
 * the phone it asks for the vault PIN.
 */
export function useConfirmIdentity() {
  return useRevealGate();
}
