/** PINs people pick most that no simple pattern below catches. */
const COMMON_PINS = new Set([
  '112233',
  '111222',
  '332211',
  '147258',
  '258369',
  '369258',
  '159753',
  '147852',
  '789456',
  '456123',
  '102030',
  '010203',
  '696969',
]);

/**
 * Too easy to guess for a vault PIN: one digit repeated, a straight run up or down
 * (123456, 987654), a short block repeated (121212, 123123), or a well-known pattern.
 */
export function isTrivialPin(pin: string): boolean {
  if (!/^\d+$/.test(pin)) return false;
  const digits = [...pin].map(Number);
  const steps = digits.slice(1).map((digit, i) => (digit - digits[i]! + 10) % 10);
  if (steps.every((step) => step === steps[0] && (step === 0 || step === 1 || step === 9))) {
    return true;
  }
  for (const period of [2, 3]) {
    if (pin.length % period === 0 && pin === pin.slice(0, period).repeat(pin.length / period)) {
      return true;
    }
  }
  return COMMON_PINS.has(pin);
}

/**
 * Wrong PINs left before the opt-in "erase after N wrong PINs" wipe, or null when the
 * setting is off. Every PIN prompt (lock screen, vault PIN prompt, change PIN) shares
 * one failure counter, so they all apply this the same way.
 */
export function triesBeforeWipe(failed: number, enabled: boolean, limit: number): number | null {
  return enabled ? Math.max(limit - failed, 0) : null;
}
